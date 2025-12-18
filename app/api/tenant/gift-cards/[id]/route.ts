import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import { getTenantDb } from "@/lib/tenant-db"

// GET /api/tenant/gift-cards/[id] - Get single gift card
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
      return NextResponse.json(
        { error: "Tenant ID is required" },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantDb(tenantId)
    const giftCard = await tenantDb.giftCard.findUnique({
      where: { id },
      include: {
        customer: true,
        transactions: {
          orderBy: { createdAt: "desc" },
        },
      },
    })

    if (!giftCard) {
      return NextResponse.json({ error: "Gift card not found" }, { status: 404 })
    }

    return NextResponse.json(giftCard)
  } catch (error) {
    console.error("Error fetching gift card:", error)
    return NextResponse.json(
      { error: "Failed to fetch gift card" },
      { status: 500 }
    )
  }
}

// PUT /api/tenant/gift-cards/[id] - Update gift card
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
      return NextResponse.json(
        { error: "Tenant ID is required" },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantDb(tenantId)
    const giftCard = await tenantDb.giftCard.update({
      where: { id },
      data,
      include: {
        customer: true,
      },
    })

    return NextResponse.json(giftCard)
  } catch (error: any) {
    console.error("Error updating gift card:", error)
    return NextResponse.json(
      { error: error.message || "Failed to update gift card" },
      { status: 500 }
    )
  }
}

// DELETE /api/tenant/gift-cards/[id] - Delete gift card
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
      return NextResponse.json(
        { error: "Tenant ID is required" },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantDb(tenantId)
    await tenantDb.giftCard.delete({
      where: { id },
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Error deleting gift card:", error)
    return NextResponse.json(
      { error: error.message || "Failed to delete gift card" },
      { status: 500 }
    )
  }
}
