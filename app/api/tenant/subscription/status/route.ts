import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { validateTenantSubscription } from "@/lib/subscription-validator"

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get("tenantId")

    if (!tenantId) {
      return NextResponse.json(
        { error: "Tenant ID is required" },
        { status: 400 }
      )
    }

    const validation = await validateTenantSubscription(tenantId)

    return NextResponse.json(validation)
  } catch (error: any) {
    console.error("Error checking subscription status:", error)
    return NextResponse.json(
      { error: "Failed to check subscription status", details: error.message },
      { status: 500 }
    )
  }
}
