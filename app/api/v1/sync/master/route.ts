import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"
import { validateToken, hasScope, TOKEN_SCOPES } from "@/lib/api-token"

export async function GET(request: NextRequest) {
  try {
    let tenantId: string | null = null
    let userId: string | null = null
    let authMethod: 'token' | 'session' = 'session'

    // First, check for API token in Authorization header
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
    } else {
      // Fall back to session authentication
      const session = await getServerSession(authOptions)
          
      if (!session?.user?.id) {
        return NextResponse.json(
          { error: 'Unauthorized. Provide a valid Bearer token or authenticate with a session.' },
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
    }
    
    // Get tenant database client
    const tenantDb = await getTenantClient(userId!, tenantId!)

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
