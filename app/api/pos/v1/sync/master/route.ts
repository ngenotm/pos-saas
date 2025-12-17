import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient, getTenantClientForPOS } from "@/lib/tenant-context"
import { validateToken, hasScope, TOKEN_SCOPES } from "@/lib/api-token"
import { authenticatePosDevice } from "@/lib/pos-api-auth"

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
          { status: 400 }
        )
      }

      const auth = await authenticatePosDevice(request, queryTenantId)
      
      if (!auth.success) {
        return NextResponse.json(
          { error: auth.error || 'POS authentication failed' },
          { status: auth.statusCode || 401 }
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
            { status: 401 }
          )
        }

        // Check if token has required scope
        if (!hasScope(tokenData.scope, TOKEN_SCOPES.SYNC_READ)) {
          return NextResponse.json(
            { error: 'Insufficient permissions. Token requires sync:read scope.' },
            { status: 403 }
          )
        }

        // Check if tenant is active
        if (tokenData.tenant.status !== 'ACTIVE' && tokenData.tenant.status !== 'TRIAL') {
          return NextResponse.json(
            { error: 'Tenant account is not active' },
            { status: 403 }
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
            { status: 401 }
          )
        }

        tenantId = session.user.tenantId || null
        userId = session.user.id
        
        if (!tenantId) {
          return NextResponse.json(
            { error: 'No tenant selected' },
            { status: 400 }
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
        variantCombinations: true,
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

  const employees = await tenantDb.employee.findMany({
      where: { updatedAt: { gt: dateFilter } },
    }); 

    console.log("Sync master data fetched successfully");
    console.log("Categories:", categories);
    console.log("Products:", products);
    console.log("Variant Templates:", variantTemplates);
    console.log("Customers:", customers);
    console.log("Inventory Records:", inventory);
    console.log("Employees:", employees);
    

    return NextResponse.json({
      categories,
      products,
      variantTemplates,
      customers,
      inventory,
      employees,
      lastSync: new Date().toISOString(),
      authMethod, // Include for debugging purposes
    });
  } catch (err) {
    console.error("Sync master error", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
