/**
 * Migration Script: Create Missing Inventory Transactions
 * 
 * This script creates inventory transactions for:
 * 1. Purchase order items that have been received but have no transactions
 * 2. Sales order items that have been delivered but have no transactions
 * 
 * Run this if you have existing POs/SOs that were processed before 
 * the inventory transaction system was implemented.
 */

import { getTenantClient } from '../lib/tenant-context'

async function createMissingTransactions(userId: string, tenantId: string) {
  console.log(`\n🔄 Creating missing inventory transactions for tenant: ${tenantId}\n`)

  const tenantDb = await getTenantClient(userId, tenantId)

  let createdCount = 0

  // 1. Handle received purchase order items without transactions
  console.log('📦 Checking purchase order items...')
  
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

  console.log(`   Found ${receivedPOItems.length} received PO items`)

  for (const poItem of receivedPOItems) {
    // Calculate how much was received but not recorded in transactions
    const receivedQty = Number(poItem.receivedQty)
    const transactedQty = poItem.inventoryTransactions.reduce(
      (sum, t) => sum + (t.type === 'IN' ? t.quantity : 0),
      0
    )
    const missingQty = receivedQty - transactedQty

    if (missingQty > 0 && poItem.productId) {
      console.log(`   Creating transaction for PO item: ${poItem.purchaseOrder.poNumber} - ${missingQty} units`)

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
      await tenantDb.inventoryTransaction.create({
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

      createdCount++
    }
  }

  // 2. Handle delivered sales order items without transactions
  console.log('\n🚚 Checking sales order items...')
  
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

  console.log(`   Found ${deliveredSOItems.length} delivered SO items`)

  for (const soItem of deliveredSOItems) {
    // Calculate how much was delivered but not recorded in transactions
    const deliveredQty = Number(soItem.deliveredQty)
    const transactedQty = soItem.inventoryTransactions.reduce(
      (sum, t) => sum + (t.type === 'OUT' ? t.quantity : 0),
      0
    )
    const missingQty = deliveredQty - transactedQty

    if (missingQty > 0 && soItem.productId) {
      console.log(`   Creating transaction for SO item: ${soItem.salesOrder.soNumber} - ${missingQty} units`)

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
      await tenantDb.inventoryTransaction.create({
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

      createdCount++
    }
  }

  console.log(`\n✅ Created ${createdCount} missing inventory transactions\n`)

  return createdCount
}

// Export for use in other scripts
export { createMissingTransactions }

// Run if called directly
if (require.main === module) {
  const args = process.argv.slice(2)
  
  if (args.length < 2) {
    console.error('Usage: node scripts/create-missing-transactions.js <userId> <tenantId>')
    process.exit(1)
  }

  const [userId, tenantId] = args

  createMissingTransactions(userId, tenantId)
    .then((count) => {
      console.log(`✅ Migration complete! Created ${count} transactions.`)
      console.log('\n💡 Next step: Run stock reconciliation to verify:')
      console.log(`   node scripts/reconcile-stock.js ${userId} ${tenantId}`)
      process.exit(0)
    })
    .catch((error) => {
      console.error('❌ Migration failed:', error)
      process.exit(1)
    })
}
