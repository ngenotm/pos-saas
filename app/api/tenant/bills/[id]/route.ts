import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET - Get specific bill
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

    const bill = await tenantDb.bill.findUnique({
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
        },
        payments: {
          include: {
            paymentMethodRef: {
              select: {
                id: true,
                name: true,
              }
            }
          },
          orderBy: { paymentDate: 'desc' }
        }
      }
    })

    if (!bill) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 })
    }

    // Transform to match UI expectations
    const transformedBill = {
      ...bill,
      amountPaid: bill.paidAmount,
      amountDue: bill.balanceDue,
    }

    return NextResponse.json({ bill: transformedBill })

  } catch (error) {
    console.error("Error fetching bill:", error)
    return NextResponse.json(
      { error: "Failed to fetch bill" },
      { status: 500 }
    )
  }
}

// PATCH - Update bill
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

    // Check if bill exists
    const existingBill = await tenantDb.bill.findUnique({
      where: { id: (await params).id },
      include: { items: true }
    })

    if (!existingBill) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 })
    }

    // Prevent editing if bill is PAID or VOID
    if (existingBill.status === 'PAID' || existingBill.status === 'VOID') {
      return NextResponse.json(
        { error: `Cannot edit ${existingBill.status.toLowerCase()} bill` },
        { status: 400 }
      )
    }

    // If supplier is being changed, verify it exists
    if (body.supplierId && body.supplierId !== existingBill.supplierId) {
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

    // Calculate balance due if total or paidAmount changed
    const newTotal = body.total ? parseFloat(body.total) : existingBill.total
    const balanceDue = Number(newTotal) - Number(existingBill.paidAmount)

    // Build update data
    const updateData: any = {
      balanceDue,
    }

    if (body.supplierId) updateData.supplierId = body.supplierId
    if (body.billDate) updateData.billDate = new Date(body.billDate)
    if (body.dueDate !== undefined) updateData.dueDate = body.dueDate ? new Date(body.dueDate) : null
    if (body.reference !== undefined) updateData.reference = body.reference
    if (body.subtotal !== undefined) updateData.subtotal = parseFloat(body.subtotal)
    if (body.taxAmount !== undefined) updateData.taxAmount = parseFloat(body.taxAmount)
    if (body.total !== undefined) updateData.total = parseFloat(body.total)
    if (body.status) updateData.status = body.status
    if (body.notes !== undefined) updateData.notes = body.notes

    // If items are provided, update them
    if (body.items && Array.isArray(body.items)) {
      // Delete existing items
      await tenantDb.billItem.deleteMany({
        where: { billId: (await params).id }
      })

      // Create new items
      updateData.items = {
        create: body.items.map((item: any) => ({
          productId: item.productId || null,
          description: item.description,
          quantity: parseFloat(item.quantity) || 0,
          unitPrice: parseFloat(item.unitPrice) || 0,
          subtotal: parseFloat(item.subtotal) || 0,
          taxAmount: parseFloat(item.taxAmount) || 0,
          total: parseFloat(item.total) || 0,
          taxes: {
            create: (item.taxes || []).map((tax: any) => ({
              taxId: tax.taxId,
              taxName: tax.taxName,
              taxRate: parseFloat(tax.taxRate) || 0,
              taxType: tax.taxType || 'EXCLUDE',
              taxAmount: parseFloat(tax.taxAmount) || 0,
            }))
          }
        }))
      }
    }

    // Update the bill
    const updatedBill = await tenantDb.bill.update({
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

    // Transform to match UI expectations
    const transformedBill = {
      ...updatedBill,
      amountPaid: updatedBill.paidAmount,
      amountDue: updatedBill.balanceDue,
    }

    return NextResponse.json({ bill: transformedBill })

  } catch (error) {
    console.error("Error updating bill:", error)
    return NextResponse.json(
      { error: "Failed to update bill" },
      { status: 500 }
    )
  }
}

// DELETE - Delete bill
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

    // Check if bill exists
    const existingBill = await tenantDb.bill.findUnique({
      where: { id: (await params).id },
      include: {
        payments: true
      }
    })

    if (!existingBill) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 })
    }

    // Prevent deletion if bill has payments
    if (existingBill.payments.length > 0) {
      return NextResponse.json(
        { error: "Cannot delete bill with payments. Please void it instead." },
        { status: 400 }
      )
    }

    // Prevent deletion if bill is not DRAFT
    if (existingBill.status !== 'DRAFT') {
      return NextResponse.json(
        { error: "Can only delete DRAFT bills. Please void instead." },
        { status: 400 }
      )
    }

    // Delete the bill (cascades to items and taxes)
    await tenantDb.bill.delete({
      where: { id: (await params).id }
    })

    return NextResponse.json(
      { message: "Bill deleted successfully" },
      { status: 200 }
    )

  } catch (error) {
    console.error("Error deleting bill:", error)
    return NextResponse.json(
      { error: "Failed to delete bill" },
      { status: 500 }
    )
  }
}
