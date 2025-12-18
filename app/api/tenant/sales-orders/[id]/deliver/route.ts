import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"
import { updateStockWithTransaction, validateStockAvailability } from "@/lib/inventory-helpers"
import { createSalesOrderDeliveryEntry } from "@/lib/journal-entry-helpers"

// POST - Mark items as delivered and create inventory transactions
export async function POST(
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

    // Basic validation
    if (!body.items || body.items.length === 0) {
      return NextResponse.json({ error: "At least one item is required" }, { status: 400 })
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check if sales order exists
    const salesOrder = await tenantDb.salesOrder.findUnique({
      where: { id: (await params).id },
      include: {
        items: true
      }
    })

    if (!salesOrder) {
      return NextResponse.json({ error: "Sales order not found" }, { status: 404 })
    }

    // Check if SO is in a valid state for delivery
    if (!['CONFIRMED', 'PROCESSING', 'PARTIALLY_DELIVERED'].includes(salesOrder.status)) {
      return NextResponse.json(
        { error: `Cannot deliver items for ${salesOrder.status.toLowerCase()} sales order` },
        { status: 400 }
      )
    }

    // Validate each item
    for (const item of body.items) {
      const soItem = salesOrder.items.find((i: any) => i.id === item.itemId)
      
      if (!soItem) {
        return NextResponse.json(
          { error: `Item ${item.itemId} not found in sales order` },
          { status: 404 }
        )
      }

      // Support both deliverQty and deliveredQty field names
      const deliverQty = item.deliverQty || item.deliveredQty || 0
      const currentDelivered = Number(soItem.deliveredQty)
      const ordered = Number(soItem.quantity)
      const newDelivered = currentDelivered + deliverQty

      if (newDelivered > ordered) {
        return NextResponse.json(
          { error: `Cannot deliver more than ordered quantity for item: ${soItem.description}. Ordered: ${ordered}, Already delivered: ${currentDelivered}, Trying to deliver: ${deliverQty}` },
          { status: 400 }
        )
      }

      // Check stock availability
      if (deliverQty > 0 && soItem.productId) {
        const stockCheck = await validateStockAvailability(
          tenantDb,
          soItem.productId,
          soItem.variantCombinationId,
          deliverQty
        )

        if (!stockCheck.available) {
          return NextResponse.json(
            { 
              error: `Insufficient stock for item: ${soItem.description}. Available: ${stockCheck.currentStock}, Requested: ${deliverQty}` 
            },
            { status: 400 }
          )
        }
      }
    }

    // Update delivered quantities for each item and create inventory transactions
    const updatePromises = body.items.map(async (item: any) => {
      const soItem = salesOrder.items.find((i: any) => i.id === item.itemId)!
      // Support both deliverQty and deliveredQty field names
      const deliverQty = item.deliverQty || item.deliveredQty || 0
      const newDeliveredQty = Number(soItem.deliveredQty) + deliverQty

      // Update sales order item
      await tenantDb.salesOrderItem.update({
        where: { id: item.itemId },
        data: {
          deliveredQty: newDeliveredQty
        }
      })

      // Create inventory transaction for this delivery (stock OUT)
      if (deliverQty > 0 && soItem.productId) {
        await updateStockWithTransaction(tenantDb, {
          productId: soItem.productId,
          variantCombinationId: soItem.variantCombinationId || null,
          salesOrderItemId: soItem.id,
          storeId: salesOrder.storeId,
          type: 'OUT',
          quantity: deliverQty,
          reason: 'Sales order delivered',
          referenceNumber: salesOrder.soNumber || salesOrder.id,
          notes: body.notes || `Delivered for SO: ${salesOrder.soNumber || salesOrder.id}`
        })
      }
    })

    await Promise.all(updatePromises)

    // Get updated items to check overall status
    const updatedItems = await tenantDb.salesOrderItem.findMany({
      where: { salesOrderId: (await params).id }
    })

    // Determine new SO status
    let newStatus = salesOrder.status
    const allFullyDelivered = updatedItems.every(
      item => Number(item.deliveredQty) >= Number(item.quantity)
    )
    const anyPartiallyDelivered = updatedItems.some(
      item => Number(item.deliveredQty) > 0 && Number(item.deliveredQty) < Number(item.quantity)
    )
    const anyDelivered = updatedItems.some(
      item => Number(item.deliveredQty) > 0
    )

    if (allFullyDelivered) {
      newStatus = 'DELIVERED'
    } else if (anyPartiallyDelivered || (anyDelivered && salesOrder.status === 'CONFIRMED')) {
      newStatus = 'PARTIALLY_DELIVERED'
    } else if (salesOrder.status === 'CONFIRMED') {
      newStatus = 'PROCESSING'
    }

    // Update sales order status and delivery date
    const updateData: any = {
      status: newStatus,
      notes: body.notes ? 
        `${salesOrder.notes || ''}\n[${new Date().toISOString()}] ${body.notes}`.trim() 
        : salesOrder.notes,
    }

    if (newStatus === 'DELIVERED' && !salesOrder.deliveryDate) {
      updateData.deliveryDate = body.deliveryDate ? new Date(body.deliveryDate) : new Date()
    }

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
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
              }
            },
            variantCombination: {
              select: {
                id: true,
                sku: true,
              }
            }
          }
        }
      }
    })

    // Create journal entry for delivery (COGS recognition)
    let journalEntryInfo = null
    if (newStatus === 'DELIVERED' || newStatus === 'PARTIALLY_DELIVERED') {
      try {
        // Get employee ID from session
        const employee = await tenantDb.employee.findFirst({
          where: { userId: session.user.id }
        })

        if (employee) {
          const journalResult = await createSalesOrderDeliveryEntry(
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
            console.log(`✅ Created journal entry for SO ${updatedSO.soNumber} delivery`)
          } else {
            // Log warning but don't fail the delivery
            console.warn(`⚠️ Journal entry creation skipped for SO ${updatedSO.soNumber}: ${journalResult.error}`)
            journalEntryInfo = {
              success: false,
              message: journalResult.error || 'Account mappings not configured'
            }
          }
        }
      } catch (error) {
        // Log error but don't fail the entire delivery operation
        console.error('Error creating journal entry:', error)
        journalEntryInfo = {
          success: false,
          message: error instanceof Error ? error.message : 'Unknown error creating journal entry'
        }
      }
    }

    return NextResponse.json({
      message: "Items delivered successfully",
      salesOrder: updatedSO,
      journalEntry: journalEntryInfo
    })

  } catch (error: any) {
    console.error("Error delivering items:", error)
    return NextResponse.json(
      { error: error.message || "Failed to deliver items" },
      { status: 500 }
    )
  }
}
