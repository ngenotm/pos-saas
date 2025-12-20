import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient, getTenantClientForPOS } from "@/lib/tenant-context"
import { validateToken, hasScope, TOKEN_SCOPES } from "@/lib/api-token"
import { authenticatePosDevice } from "@/lib/pos-api-auth"

// CORS headers for POS API
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-Key, X-Tenant-ID',
}

/**
 * OPTIONS handler for CORS preflight
 */
export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders })
}

export async function GET(request: NextRequest) {
  try {
    let tenantId: string | null = null
    let userId: string | null = null
    let authMethod: 'token' | 'session' | 'pos-api-key' = 'session'
    let tenantDb: any = null

    // Extract tenantId from query parameter (required for POS API key auth)
    const queryTenantId = request.nextUrl.searchParams.get('tenantId')

    // First, check for POS API key (X-API-Key header)
    const apiKey = request.headers.get('x-api-key')
    
    if (apiKey && apiKey.startsWith('pos_')) {
      // POS Device Authentication
      if (!queryTenantId) {
        return NextResponse.json(
          { error: 'tenantId query parameter is required for POS API key authentication' },
          { status: 400, headers: corsHeaders }
        )
      }

      const auth = await authenticatePosDevice(request, queryTenantId)
      
      if (!auth.success) {
        return NextResponse.json(
          { error: auth.error || 'POS authentication failed' },
          { status: auth.statusCode || 401, headers: corsHeaders }
        )
      }

      tenantId = queryTenantId
      authMethod = 'pos-api-key'
      tenantDb = await getTenantClientForPOS(tenantId)
    } else {
      // Check for API token in Authorization header
      const authHeader = request.headers.get('authorization')
      
      if (authHeader?.startsWith('Bearer ')) {
        const token = authHeader.substring(7) // Remove 'Bearer ' prefix
        
        // Validate the token
        const tokenData = await validateToken(token)
        
        if (!tokenData) {
          return NextResponse.json(
            { error: 'Invalid or expired API token' },
            { status: 401, headers: corsHeaders }
          )
        }

        // Check if token has required scope
        if (!hasScope(tokenData.scope, TOKEN_SCOPES.SYNC_READ)) {
          return NextResponse.json(
            { error: 'Insufficient permissions. Token requires sync:read scope.' },
            { status: 403, headers: corsHeaders }
          )
        }

        // Check if tenant is active
        if (tokenData.tenant.status !== 'ACTIVE' && tokenData.tenant.status !== 'TRIAL') {
          return NextResponse.json(
            { error: 'Tenant account is not active' },
            { status: 403, headers: corsHeaders }
          )
        }

        tenantId = tokenData.tenantId
        userId = tokenData.userId
        authMethod = 'token'
        tenantDb = await getTenantClient(userId!, tenantId!)
      } else {
        // Fall back to session authentication
        const session = await getServerSession(authOptions)
            
        if (!session?.user?.id) {
          return NextResponse.json(
            { error: 'Unauthorized. Provide X-API-Key header (POS), Bearer token, or authenticate with a session.' },
            { status: 401, headers: corsHeaders }
          )
        }

        tenantId = session.user.tenantId || null
        userId = session.user.id
        
        if (!tenantId) {
          return NextResponse.json(
            { error: 'No tenant selected' },
            { status: 400, headers: corsHeaders }
          )
        }

        authMethod = 'session'
        tenantDb = await getTenantClient(userId!, tenantId!)
      }
    }

    const lastSync = request.nextUrl.searchParams.get("lastSync");
    const dateFilter = lastSync ? new Date(lastSync) : new Date(0);

    // MASTER DATA MODELS
    const categories = await tenantDb.category.findMany({
      where: { updatedAt: { gt: dateFilter } },
    });

    const products = await tenantDb.product.findMany({
      where: { updatedAt: { gt: dateFilter } },
      include: {
        variants: true,
        variantDimensions: true,
        variantCombinations: {
          include: {
            options: {
              include: {
                option: true, // Include the actual VariantOption details
              },
            },
          },
        },
        comboItems: {
          include: {
            componentProduct: {
              select: {
                id: true,
                sku: true,
                name: true,
                price: true,
                stock: true,
                trackInventory: true,
                image: true,
              }
            }
          },
          orderBy: {
            sortOrder: 'asc'
          }
        },
      },
    });

    const variantTemplates = await tenantDb.variantTemplate.findMany({
      where: { updatedAt: { gt: dateFilter } },
      include: { options: true },
    });

    const customers = await tenantDb.customer.findMany({
      where: { updatedAt: { gt: dateFilter } },
    });

    const inventory = await tenantDb.inventory.findMany({
      where: { updatedAt: { gt: dateFilter } },
    });

    const paymentMethods = await tenantDb.paymentMethod.findMany({
      where: { 
        updatedAt: { gt: dateFilter },
        isActive: true, // Only active payment methods
      },
    });

    // Only sync employees with "Cashier" role
    // Note: Using OR condition to include employees with roleRef.name = "Cashier" OR role = "Cashier" (old field)
    const employees = await tenantDb.employee.findMany({
      where: { 
        updatedAt: { gt: dateFilter },
        isActive: true, // Only active employees
        OR: [
          {
            roleRef: {
              name: "Cashier"
            }
          },
          {
            // Fallback: employees without roleRef but with old role field
            roleId: null,
            role: "Cashier"
          }
        ]
      },
      include: {
        roleRef: {
          select: {
            id: true,
            name: true,
            description: true
          }
        }
      }
    }); 

    console.log("Sync master data fetched successfully");
    console.log("Date filter:", dateFilter);
    console.log("Categories:", categories.length);
    console.log("Products:", products.length);
    console.log("Combo Products:", products.filter((p: any) => p.productType === 'COMBO').length);
    console.log("Variant Templates:", variantTemplates.length);
    console.log("Customers:", customers.length);
    console.log("Inventory Records:", inventory.length);
    console.log("Payment Methods:", paymentMethods.length);
    console.log("Employees (Cashiers):", employees.length);
    console.log("Employee details:", employees.map((e: any) => ({
      id: e.id,
      name: `${e.firstName} ${e.lastName}`,
      role: e.role,
      roleRef: e.roleRef?.name,
      isActive: e.isActive,
      updatedAt: e.updatedAt
    })));
    

    return NextResponse.json({
      categories,
      products,
      variantTemplates,
      customers,
      inventory,
      paymentMethods,
      employees,
      lastSync: new Date().toISOString(),
      authMethod, // Include for debugging purposes
    }, { headers: corsHeaders });
  } catch (err) {
    console.error("Sync master error", err);
    return NextResponse.json({ error: "Server error" }, { status: 500, headers: corsHeaders });
  }
}
