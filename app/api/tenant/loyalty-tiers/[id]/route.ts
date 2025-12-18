import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import { getTenantDb } from "@/lib/tenant-db"

// GET /api/tenant/loyalty-tiers/[id]
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const { searchParams } = new URL(request.url)
    const tenantId = searchParams.get("tenantId")

    if (!tenantId) {
      return NextResponse.json({ error: "Tenant ID is required" }, { status: 400 })
    }

    const tenantDb = await getTenantDb(tenantId)
    const tier = await tenantDb.loyaltyTier.findUnique({ where: { id } })

    if (!tier) {
      return NextResponse.json({ error: "Loyalty tier not found" }, { status: 404 })
    }

    return NextResponse.json(tier)
  } catch (error) {
    console.error("Error fetching loyalty tier:", error)
    return NextResponse.json({ error: "Failed to fetch loyalty tier" }, { status: 500 })
  }
}

// PUT /api/tenant/loyalty-tiers/[id]
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const { tenantId, ...data } = body

    if (!tenantId) {
      return NextResponse.json({ error: "Tenant ID is required" }, { status: 400 })
    }

    const tenantDb = await getTenantDb(tenantId)
    const tier = await tenantDb.loyaltyTier.update({ where: { id }, data })

    return NextResponse.json(tier)
  } catch (error: any) {
    console.error("Error updating loyalty tier:", error)
    return NextResponse.json({ error: error.message || "Failed to update loyalty tier" }, { status: 500 })
  }
}

// DELETE /api/tenant/loyalty-tiers/[id]
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const { searchParams } = new URL(request.url)
    const tenantId = searchParams.get("tenantId")

    if (!tenantId) {
      return NextResponse.json({ error: "Tenant ID is required" }, { status: 400 })
    }

    const tenantDb = await getTenantDb(tenantId)
    await tenantDb.loyaltyTier.delete({ where: { id } })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Error deleting loyalty tier:", error)
    return NextResponse.json({ error: error.message || "Failed to delete loyalty tier" }, { status: 500 })
  }
}
