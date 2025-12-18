import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET - Get specific purchase order
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get("tenantId") || (session.user as any).tenantId

    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    const purchaseOrder = await tenantDb.purchaseOrder.findUnique({
      where: { id: (await params).id },
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            address: true,
            city: true,
            state: true,
            zipCode: true,
            country: true,
          }
        },
        store: {
          select: {
            id: true,
            name: true,
          }
        },
        items: {
          include: {
            taxes: {
              include: {
                tax: {
                  select: {
                    id: true,
                    name: true,
                    amount: true,
                    type: true,
                  }
                }
              }
            },
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
              }
            }
          }
        }
      }
    })

    if (!purchaseOrder) {
      return NextResponse.json({ error: "Purchase order not found" }, { status: 404 })
    }

    return NextResponse.json({ purchaseOrder })

  } catch (error) {
    console.error("Error fetching purchase order:", error)
    return NextResponse.json(
      { error: "Failed to fetch purchase order" },
      { status: 500 }
    )
  }
}

// PATCH - Update purchase order
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await req.json()
    const tenantId = body.tenantId || (session.user as any).tenantId

    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check if purchase order exists
    const existingPO = await tenantDb.purchaseOrder.findUnique({
      where: { id: (await params).id },
      include: { items: true }
    })

    if (!existingPO) {
      return NextResponse.json({ error: "Purchase order not found" }, { status: 404 })
    }

    // Prevent editing if PO is RECEIVED, CANCELLED, or CLOSED
    if (['RECEIVED', 'CANCELLED', 'CLOSED'].includes(existingPO.status)) {
      return NextResponse.json(
        { error: `Cannot edit ${existingPO.status.toLowerCase()} purchase order` },
        { status: 400 }
      )
    }

    // If supplier is being changed, verify it exists
    if (body.supplierId && body.supplierId !== existingPO.supplierId) {
      const supplier = await tenantDb.supplier.findUnique({
        where: { id: body.supplierId }
      })

      if (!supplier) {
        return NextResponse.json(
          { error: "Supplier not found" },
          { status: 404 }
        )
      }
    }

    // Update PO data
    const updateData: any = {}

    // Copy fields if provided
    if (body.supplierId) updateData.supplierId = body.supplierId
    if (body.orderDate) updateData.orderDate = new Date(body.orderDate)
    if (body.expectedDate !== undefined) updateData.expectedDate = body.expectedDate ? new Date(body.expectedDate) : null
    if (body.reference !== undefined) updateData.reference = body.reference
    if (body.subtotal !== undefined) updateData.subtotal = body.subtotal
    if (body.taxAmount !== undefined) updateData.taxAmount = body.taxAmount
    if (body.total !== undefined) updateData.total = body.total
    if (body.status) updateData.status = body.status
    if (body.notes !== undefined) updateData.notes = body.notes

    // If items are provided, update them
    if (body.items) {
      // Delete existing items
      await tenantDb.purchaseOrderItem.deleteMany({
        where: { purchaseOrderId: (await params).id }
      })

      // Create new items
      updateData.items = {
        create: body.items.map((item: any) => ({
          productId: item.productId || null,
          variantCombinationId: item.variantCombinationId || null,
          description: item.description,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          receivedQty: item.receivedQty || 0,
          subtotal: item.subtotal,
          taxAmount: item.taxAmount,
          total: item.total,
          taxes: {
            create: item.taxes.map((tax: any) => ({
              taxId: tax.taxId,
              taxName: tax.taxName,
              taxRate: tax.taxRate,
              taxType: tax.taxType,
              taxAmount: tax.taxAmount,
            }))
          }
        }))
      }
    }

    // Update the purchase order
    const updatedPO = await tenantDb.purchaseOrder.update({
      where: { id: (await params).id },
      data: updateData,
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          }
        },
        store: {
          select: {
            id: true,
            name: true,
          }
        },
        items: {
          include: {
            taxes: true,
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
              }
            }
          }
        }
      }
    })

    return NextResponse.json({ purchaseOrder: updatedPO })

  } catch (error) {
    console.error("Error updating purchase order:", error)
    return NextResponse.json(
      { error: "Failed to update purchase order" },
      { status: 500 }
    )
  }
}

// DELETE - Delete purchase order
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get("tenantId") || (session.user as any).tenantId

    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check if purchase order exists
    const existingPO = await tenantDb.purchaseOrder.findUnique({
      where: { id: (await params).id }
    })

    if (!existingPO) {
      return NextResponse.json({ error: "Purchase order not found" }, { status: 404 })
    }

    // Prevent deletion if PO is not DRAFT
    if (existingPO.status !== 'DRAFT') {
      return NextResponse.json(
        { error: "Can only delete DRAFT purchase orders. Please cancel instead." },
        { status: 400 }
      )
    }

    // Delete the purchase order (cascades to items and taxes)
    await tenantDb.purchaseOrder.delete({
      where: { id: (await params).id }
    })

    return NextResponse.json(
      { message: "Purchase order deleted successfully" },
      { status: 200 }
    )

  } catch (error) {
    console.error("Error deleting purchase order:", error)
    return NextResponse.json(
      { error: "Failed to delete purchase order" },
      { status: 500 }
    )
  }
}
