import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET - Get single order details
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

    const { id } = await params
    const tenantDb = await getTenantClient(session.user.id, tenantId)

    const order = await tenantDb.order.findUnique({
      where: { id },
      include: {
        customer: true,
        employee: true,
        store: true,
        posDevice: true,
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
                price: true,
              },
            },
            variantCombination: {
              select: {
                id: true,
                sku: true,
                barcode: true,
                options: {
                  include: {
                    option: {
                      include: {
                        template: {
                          select: {
                            name: true,
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        payments: {
          include: {
            paymentMethod: true
          },
          orderBy: {
            createdAt: 'desc',
          },
        },
      },
    })

    if (!order) {
      return NextResponse.json(
        { error: "Order not found" },
        { status: 404 }
      )
    }

    return NextResponse.json(order)
  } catch (error: any) {
    console.error("Error fetching order:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch order" },
      { status: 500 }
    )
  }
}

// PUT - Update order (status, payment, etc.)
export async function PUT(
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

    const body = await req.json()
    const {
      tenantId,
      status,
      paymentStatus,
      fulfillmentStatus,
      paymentMethod,
      notes,
    } = body

    if (!tenantId) {
      return NextResponse.json(
        { error: "Tenant ID is required" },
        { status: 400 }
      )
    }

    const { id } = await params
    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check if order exists
    const existingOrder = await tenantDb.order.findUnique({
      where: { id },
    })

    if (!existingOrder) {
      return NextResponse.json(
        { error: "Order not found" },
        { status: 404 }
      )
    }

    // Update order
    const order = await tenantDb.order.update({
      where: { id },
      data: {
        ...(status && { status }),
        ...(paymentStatus && { paymentStatus }),
        ...(fulfillmentStatus && { fulfillmentStatus }),
        ...(paymentMethod && { paymentMethod }),
        ...(notes !== undefined && { notes }),
      },
      include: {
        customer: true,
        items: {
          include: {
            product: true,
          },
        },
        // TODO: Re-enable after tenant database migration
        // payments: true,
      },
    })

    return NextResponse.json(order)
  } catch (error: any) {
    console.error("Error updating order:", error)
    return NextResponse.json(
      { error: error.message || "Failed to update order" },
      { status: 500 }
    )
  }
}

// DELETE - Cancel/delete order
export async function DELETE(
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

    const { id } = await params
    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check if order exists
    const existingOrder = await tenantDb.order.findUnique({
      where: { id },
    })

    if (!existingOrder) {
      return NextResponse.json(
        { error: "Order not found" },
        { status: 404 }
      )
    }

    // Delete order (cascade will delete items and payments)
    await tenantDb.order.delete({
      where: { id },
    })

    return NextResponse.json({ message: "Order deleted successfully" })
  } catch (error: any) {
    console.error("Error deleting order:", error)
    return NextResponse.json(
      { error: error.message || "Failed to delete order" },
      { status: 500 }
    )
  }
}
