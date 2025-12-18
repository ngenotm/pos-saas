import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// POST - Create missing inventory transactions for historical data
export async function POST(req: Request) {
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

    const results: any[] = []
    let createdCount = 0

    // 1. Handle received purchase order items without transactions
    const receivedPOItems = await tenantDb.purchaseOrderItem.findMany({
      where: {
        receivedQty: { gt: 0 },
        productId: { not: null }
      },
      include: {
        purchaseOrder: {
          select: {
            id: true,
            poNumber: true,
            storeId: true,
            receivedDate: true
          }
        },
        inventoryTransactions: true
      }
    })

    for (const poItem of receivedPOItems) {
      // Calculate how much was received but not recorded in transactions
      const receivedQty = Number(poItem.receivedQty)
      const transactedQty = poItem.inventoryTransactions.reduce(
        (sum, t) => sum + (t.type === 'IN' ? t.quantity : 0),
        0
      )
      const missingQty = receivedQty - transactedQty

      if (missingQty > 0 && poItem.productId) {
        // Get current stock
        let currentStock = 0
        if (poItem.variantCombinationId) {
          const variant = await tenantDb.productVariantCombination.findUnique({
            where: { id: poItem.variantCombinationId },
            select: { stock: true }
          })
          currentStock = variant?.stock || 0
        } else {
          const product = await tenantDb.product.findUnique({
            where: { id: poItem.productId },
            select: { stock: true }
          })
          currentStock = product?.stock || 0
        }

        // Create the missing transaction
        const transaction = await tenantDb.inventoryTransaction.create({
          data: {
            productId: poItem.productId,
            variantCombinationId: poItem.variantCombinationId || null,
            purchaseOrderItemId: poItem.id,
            storeId: poItem.purchaseOrder.storeId,
            type: 'IN',
            quantity: missingQty,
            previousStock: currentStock - missingQty,
            newStock: currentStock,
            reason: 'Purchase order received (migration)',
            referenceNumber: poItem.purchaseOrder.poNumber || poItem.purchaseOrder.id,
            notes: `Migration: Created transaction for historical PO receipt`,
            createdAt: poItem.purchaseOrder.receivedDate || new Date()
          }
        })

        results.push({
          type: 'purchase_order',
          reference: poItem.purchaseOrder.poNumber,
          quantity: missingQty,
          transactionId: transaction.id
        })

        createdCount++
      }
    }

    // 2. Handle delivered sales order items without transactions
    const deliveredSOItems = await tenantDb.salesOrderItem.findMany({
      where: {
        deliveredQty: { gt: 0 },
        productId: { not: null }
      },
      include: {
        salesOrder: {
          select: {
            id: true,
            soNumber: true,
            storeId: true,
            deliveryDate: true
          }
        },
        inventoryTransactions: true
      }
    })

    for (const soItem of deliveredSOItems) {
      // Calculate how much was delivered but not recorded in transactions
      const deliveredQty = Number(soItem.deliveredQty)
      const transactedQty = soItem.inventoryTransactions.reduce(
        (sum, t) => sum + (t.type === 'OUT' ? t.quantity : 0),
        0
      )
      const missingQty = deliveredQty - transactedQty

      if (missingQty > 0 && soItem.productId) {
        // Get current stock
        let currentStock = 0
        if (soItem.variantCombinationId) {
          const variant = await tenantDb.productVariantCombination.findUnique({
            where: { id: soItem.variantCombinationId },
            select: { stock: true }
          })
          currentStock = variant?.stock || 0
        } else {
          const product = await tenantDb.product.findUnique({
            where: { id: soItem.productId },
            select: { stock: true }
          })
          currentStock = product?.stock || 0
        }

        // Create the missing transaction
        const transaction = await tenantDb.inventoryTransaction.create({
          data: {
            productId: soItem.productId,
            variantCombinationId: soItem.variantCombinationId || null,
            salesOrderItemId: soItem.id,
            storeId: soItem.salesOrder.storeId,
            type: 'OUT',
            quantity: missingQty,
            previousStock: currentStock + missingQty,
            newStock: currentStock,
            reason: 'Sales order delivered (migration)',
            referenceNumber: soItem.salesOrder.soNumber || soItem.salesOrder.id,
            notes: `Migration: Created transaction for historical SO delivery`,
            createdAt: soItem.salesOrder.deliveryDate || new Date()
          }
        })

        results.push({
          type: 'sales_order',
          reference: soItem.salesOrder.soNumber,
          quantity: missingQty,
          transactionId: transaction.id
        })

        createdCount++
      }
    }

    return NextResponse.json({
      message: createdCount > 0 
        ? `Successfully created ${createdCount} missing inventory transactions`
        : 'No missing transactions found',
      created: createdCount,
      results,
      nextStep: createdCount > 0 
        ? 'Run stock reconciliation to verify: POST /api/tenant/inventory/reconcile'
        : null
    })

  } catch (error: any) {
    console.error("Error creating missing transactions:", error)
    return NextResponse.json(
      { error: error.message || "Failed to create missing transactions" },
      { status: 500 }
    )
  }
}
