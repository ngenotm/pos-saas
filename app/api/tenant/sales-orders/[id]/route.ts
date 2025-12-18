import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"
import { createSalesOrderEntry } from "@/lib/journal-entry-helpers"

// GET - Get specific sales order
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

    const salesOrder = await tenantDb.salesOrder.findUnique({
      where: { id: (await params).id },
      include: {
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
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
        invoice: {
          select: {
            id: true,
            invoiceNumber: true,
            status: true,
            total: true,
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
                stock: true,
              }
            },
            variantCombination: {
              select: {
                id: true,
                sku: true,
                stock: true,
                options: {
                  include: {
                    option: {
                      include: {
                        template: true
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    })

    if (!salesOrder) {
      return NextResponse.json({ error: "Sales order not found" }, { status: 404 })
    }

    return NextResponse.json({ salesOrder })

  } catch (error) {
    console.error("Error fetching sales order:", error)
    return NextResponse.json(
      { error: "Failed to fetch sales order" },
      { status: 500 }
    )
  }
}

// PATCH - Update sales order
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

    // Check if sales order exists
    const existingSO = await tenantDb.salesOrder.findUnique({
      where: { id: (await params).id },
      include: { items: true }
    })

    if (!existingSO) {
      return NextResponse.json({ error: "Sales order not found" }, { status: 404 })
    }

    // Prevent editing if SO is INVOICED, CANCELLED, or CLOSED
    if (['INVOICED', 'CANCELLED', 'CLOSED'].includes(existingSO.status)) {
      return NextResponse.json(
        { error: `Cannot edit ${existingSO.status.toLowerCase()} sales order` },
        { status: 400 }
      )
    }

    // If customer is being changed, verify it exists
    if (body.customerId && body.customerId !== existingSO.customerId) {
      const customer = await tenantDb.customer.findUnique({
        where: { id: body.customerId }
      })

      if (!customer) {
        return NextResponse.json(
          { error: "Customer not found" },
          { status: 404 }
        )
      }
    }

    // Update SO data
    const updateData: any = {}

    // Copy fields if provided
    if (body.customerId) updateData.customerId = body.customerId
    if (body.orderDate) updateData.orderDate = new Date(body.orderDate)
    if (body.expectedDeliveryDate !== undefined) updateData.expectedDeliveryDate = body.expectedDeliveryDate ? new Date(body.expectedDeliveryDate) : null
    if (body.reference !== undefined) updateData.reference = body.reference
    if (body.subtotal !== undefined) updateData.subtotal = body.subtotal
    if (body.taxAmount !== undefined) updateData.taxAmount = body.taxAmount
    if (body.total !== undefined) updateData.total = body.total
    if (body.status) updateData.status = body.status
    if (body.notes !== undefined) updateData.notes = body.notes

    // If items are provided, update them
    if (body.items) {
      // Delete existing items
      await tenantDb.salesOrderItem.deleteMany({
        where: { salesOrderId: (await params).id }
      })

      // Create new items
      updateData.items = {
        create: body.items.map((item: any) => ({
          productId: item.productId || null,
          variantCombinationId: item.variantCombinationId || null,
          description: item.description,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          deliveredQty: item.deliveredQty || 0,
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

    // Update the sales order
    const updatedSO = await tenantDb.salesOrder.update({
      where: { id: (await params).id },
      data: updateData,
      include: {
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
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

    // Create journal entry if status changed to CONFIRMED
    let journalEntryInfo = null
    if (body.status === 'CONFIRMED' && existingSO.status !== 'CONFIRMED') {
      try {
        // Get employee ID from session
        const employee = await tenantDb.employee.findFirst({
          where: { userId: session.user.id }
        })

        if (employee) {
          const journalResult = await createSalesOrderEntry(
            tenantDb,
            tenantId,
            (await params).id,
            employee.id
          )

          if (journalResult.success) {
            journalEntryInfo = {
              success: true,
              entryId: journalResult.entryId,
              message: 'Journal entry created successfully'
            }
            console.log(`✅ Created journal entry for SO ${updatedSO.soNumber}`)
          } else {
            // Log warning but don't fail the update
            console.warn(`⚠️ Journal entry creation skipped for SO ${updatedSO.soNumber}: ${journalResult.error}`)
            journalEntryInfo = {
              success: false,
              message: journalResult.error || 'Account mappings not configured'
            }
          }
        }
      } catch (error) {
        // Log error but don't fail the entire update operation
        console.error('Error creating journal entry:', error)
        journalEntryInfo = {
          success: false,
          message: error instanceof Error ? error.message : 'Unknown error creating journal entry'
        }
      }
    }

    return NextResponse.json({ 
      salesOrder: updatedSO,
      journalEntry: journalEntryInfo 
    })

  } catch (error) {
    console.error("Error updating sales order:", error)
    return NextResponse.json(
      { error: "Failed to update sales order" },
      { status: 500 }
    )
  }
}

// DELETE - Delete sales order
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

    // Check if sales order exists
    const salesOrder = await tenantDb.salesOrder.findUnique({
      where: { id: (await params).id }
    })

    if (!salesOrder) {
      return NextResponse.json({ error: "Sales order not found" }, { status: 404 })
    }

    // Only allow deletion of DRAFT or CANCELLED orders
    if (!['DRAFT', 'CANCELLED'].includes(salesOrder.status)) {
      return NextResponse.json(
        { error: "Only draft or cancelled sales orders can be deleted" },
        { status: 400 }
      )
    }

    // Delete the sales order (will cascade delete items and taxes)
    await tenantDb.salesOrder.delete({
      where: { id: (await params).id }
    })

    return NextResponse.json({ message: "Sales order deleted successfully" })

  } catch (error) {
    console.error("Error deleting sales order:", error)
    return NextResponse.json(
      { error: "Failed to delete sales order" },
      { status: 500 }
    )
  }
}
