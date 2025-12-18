import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"

// GET - Get tenant info from session
export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const tenantId = (session.user as any).tenantId

    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    return NextResponse.json({ tenantId })

  } catch (error) {
    console.error("Error fetching tenant info:", error)
    return NextResponse.json(
      { error: "Failed to fetch tenant info" },
      { status: 500 }
    )
  }
}