import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"
import { createGoodsReceiptEntry } from "@/lib/journal-entry-helpers"
import { updateStockWithTransaction } from "@/lib/inventory-helpers"

// POST - Mark items as received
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

    // Check if purchase order exists
    const purchaseOrder = await tenantDb.purchaseOrder.findUnique({
      where: { id: (await params).id },
      include: {
        items: true
      }
    })

    if (!purchaseOrder) {
      return NextResponse.json({ error: "Purchase order not found" }, { status: 404 })
    }

    // Check if PO is in a valid state for receiving
    if (!['SUBMITTED', 'CONFIRMED', 'PARTIALLY_RECEIVED'].includes(purchaseOrder.status)) {
      return NextResponse.json(
        { error: `Cannot receive items for ${purchaseOrder.status.toLowerCase()} purchase order` },
        { status: 400 }
      )
    }

    // Validate each item
    for (const item of body.items) {
      const poItem = purchaseOrder.items.find((i: any) => i.id === item.itemId)
      
      if (!poItem) {
        return NextResponse.json(
          { error: `Item ${item.itemId} not found in purchase order` },
          { status: 404 }
        )
      }

      // Support both receiveQty and receivedQty field names
      const receiveQty = item.receiveQty || item.receivedQty || 0
      const currentReceived = Number(poItem.receivedQty)
      const ordered = Number(poItem.quantity)
      const newReceived = currentReceived + receiveQty

      if (newReceived > ordered) {
        return NextResponse.json(
          { error: `Cannot receive more than ordered quantity for item: ${poItem.description}. Ordered: ${ordered}, Already received: ${currentReceived}, Trying to receive: ${receiveQty}` },
          { status: 400 }
        )
      }
    }

    // Update received quantities for each item and create inventory transactions
    const updatePromises = body.items.map(async (item: any) => {
      const poItem = purchaseOrder.items.find((i: any) => i.id === item.itemId)!
      // Support both receiveQty and receivedQty field names
      const receiveQty = item.receiveQty || item.receivedQty || 0
      const newReceivedQty = Number(poItem.receivedQty) + receiveQty

      // Update purchase order item
      await tenantDb.purchaseOrderItem.update({
        where: { id: item.itemId },
        data: {
          receivedQty: newReceivedQty
        }
      })

      // Create inventory transaction for this receipt
      if (receiveQty > 0 && poItem.productId) {
        await updateStockWithTransaction(tenantDb, {
          productId: poItem.productId,
          variantCombinationId: poItem.variantCombinationId || null,
          purchaseOrderItemId: poItem.id,
          storeId: purchaseOrder.storeId,
          type: 'IN',
          quantity: receiveQty,
          reason: 'Purchase order received',
          referenceNumber: purchaseOrder.poNumber || purchaseOrder.id,
          notes: body.notes || `Received from PO: ${purchaseOrder.poNumber || purchaseOrder.id}`
        })
      }
    })

    await Promise.all(updatePromises)

    // Get updated items to check overall status
    const updatedItems = await tenantDb.purchaseOrderItem.findMany({
      where: { purchaseOrderId: (await params).id }
    })

    // Determine new PO status
    let newStatus = purchaseOrder.status
    const allFullyReceived = updatedItems.every(
      item => Number(item.receivedQty) >= Number(item.quantity)
    )
    const anyPartiallyReceived = updatedItems.some(
      item => Number(item.receivedQty) > 0 && Number(item.receivedQty) < Number(item.quantity)
    )
    const anyReceived = updatedItems.some(
      item => Number(item.receivedQty) > 0
    )

    if (allFullyReceived) {
      newStatus = 'RECEIVED'
    } else if (anyPartiallyReceived || anyReceived) {
      newStatus = 'PARTIALLY_RECEIVED'
    }

    // Update purchase order status and received date
    const updateData: any = {
      status: newStatus,
      notes: body.notes ? 
        `${purchaseOrder.notes || ''}\n[${new Date().toISOString()}] ${body.notes}`.trim() 
        : purchaseOrder.notes,
    }

    if (newStatus === 'RECEIVED' && !purchaseOrder.receivedDate) {
      updateData.receivedDate = body.receivedDate ? new Date(body.receivedDate) : new Date()
    }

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

    // Create journal entry for goods receipt if PO is now fully received
    let journalEntryInfo = null
    if (newStatus === 'RECEIVED') {
      try {
        // Get employee ID from session
        const employee = await tenantDb.employee.findFirst({
          where: { userId: session.user.id }
        })

        if (employee) {
          const journalResult = await createGoodsReceiptEntry(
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
            console.log(`✅ Created journal entry for PO ${updatedPO.poNumber}`)
          } else {
            // Log warning but don't fail the receipt
            console.warn(`⚠️ Journal entry creation skipped for PO ${updatedPO.poNumber}: ${journalResult.error}`)
            journalEntryInfo = {
              success: false,
              message: journalResult.error || 'Account mappings not configured'
            }
          }
        }
      } catch (error) {
        // Log error but don't fail the entire receipt operation
        console.error('Error creating journal entry:', error)
        journalEntryInfo = {
          success: false,
          message: error instanceof Error ? error.message : 'Unknown error creating journal entry'
        }
      }
    }

    return NextResponse.json({
      purchaseOrder: updatedPO,
      message: `Items received successfully. Status: ${newStatus}`,
      journalEntry: journalEntryInfo
    }, { status: 200 })

  } catch (error) {
    console.error("Error receiving items:", error)
    console.error("Error details:", {
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
      poId: (await params).id
    })
    return NextResponse.json(
      { 
        error: "Failed to receive items",
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
