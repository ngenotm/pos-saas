import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET /api/tenant/coupons/[id] - Get single coupon
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get("tenantId") || session.user.tenantId

    if (!tenantId) {
      return NextResponse.json(
        { error: "No tenant selected" },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    const coupon = await tenantDb.coupon.findUnique({
      where: { id: (await params).id },
      include: {
        usages: {
          orderBy: { usedAt: "desc" },
          include: {
            customer: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
        },
        _count: {
          select: {
            usages: true,
          },
        },
      },
    })

    if (!coupon) {
      return NextResponse.json({ error: "Coupon not found" }, { status: 404 })
    }

    return NextResponse.json(coupon)
  } catch (error) {
    console.error("Error fetching coupon:", error)
    return NextResponse.json(
      { error: "Failed to fetch coupon" },
      { status: 500 }
    )
  }
}

// PUT /api/tenant/coupons/[id] - Update coupon
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const body = await req.json()
    const { tenantId: bodyTenantId, ...data } = body

    // Use tenantId from body or fallback to session
    const tenantId = bodyTenantId || session.user.tenantId

    if (!tenantId) {
      return NextResponse.json(
        { error: "No tenant selected" },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check if coupon exists
    const existingCoupon = await tenantDb.coupon.findUnique({
      where: { id },
    })

    if (!existingCoupon) {
      return NextResponse.json(
        { error: "Coupon not found" },
        { status: 404 }
      )
    }

    // Validate dates if they're being updated
    if (data.startDate && data.endDate) {
      if (new Date(data.startDate) >= new Date(data.endDate)) {
        return NextResponse.json(
          { error: "End date must be after start date" },
          { status: 400 }
        )
      }
    }

    // Check if code is being changed and if it's already in use
    if (data.code && data.code !== existingCoupon.code) {
      const codeExists = await tenantDb.coupon.findUnique({
        where: { code: data.code },
      })

      if (codeExists) {
        return NextResponse.json(
          { error: "A coupon with this code already exists" },
          { status: 400 }
        )
      }
    }
    
    const coupon = await tenantDb.coupon.update({
      where: { id },
      data,
    })

    return NextResponse.json(coupon)
  } catch (error: any) {
    console.error("Error updating coupon:", error)
    return NextResponse.json(
      { error: error.message || "Failed to update coupon" },
      { status: 500 }
    )
  }
}

// DELETE /api/tenant/coupons/[id] - Delete coupon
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
    const tenantId = searchParams.get("tenantId") || session.user.tenantId

    if (!tenantId) {
      return NextResponse.json(
        { error: "No tenant selected" },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check if coupon exists
    const existingCoupon = await tenantDb.coupon.findUnique({
      where: { id },
      include: {
        usages: true,
      },
    })

    if (!existingCoupon) {
      return NextResponse.json(
        { error: "Coupon not found" },
        { status: 404 }
      )
    }

    // Optional: Prevent deletion if coupon has been used
    if (existingCoupon.usages && existingCoupon.usages.length > 0) {
      return NextResponse.json(
        { error: "Cannot delete coupon that has been used. Consider deactivating it instead." },
        { status: 400 }
      )
    }
    
    await tenantDb.coupon.delete({
      where: { id },
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Error deleting coupon:", error)
    return NextResponse.json(
      { error: error.message || "Failed to delete coupon" },
      { status: 500 }
    )
  }
}
