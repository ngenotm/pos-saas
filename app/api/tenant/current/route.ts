import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getUserTenants } from "@/lib/tenant-context"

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

    const tenants = await getUserTenants(session.user.id)

    if (tenants.length === 0) {
      return NextResponse.json(
        { error: "No tenants found for user" },
        { status: 404 }
      )
    }

    // Return the first active tenant
    return NextResponse.json(tenants[0])
  } catch (error: any) {
    console.error("Error fetching current tenant:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch tenant" },
      { status: 500 }
    )
  }
}
