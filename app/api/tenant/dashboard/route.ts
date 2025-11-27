import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient, getUserTenants } from "@/lib/tenant-context"

// GET - Get user's current/first tenant
export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const tenantId = session.user.tenantId
        
    if (!tenantId) {
        return NextResponse.json(
        { error: "No tenant selected" },
        { status: 400 }
        )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)
    const totalOrders = await tenantDb.order.count()
    
    return NextResponse.json({ tenant: { id: tenantId, totalOrders } })

    
  } catch (error) {
    console.error("Error fetching current tenant:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  } 
    
}