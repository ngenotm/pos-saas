/**
 * Diagnostic Script: Analyze Product Stock
 * 
 * This script helps diagnose stock issues for a specific product
 * by showing:
 * - Current stock in database
 * - All inventory transactions
 * - Calculated stock from transactions
 * - Any discrepancies
 * 
 * Usage: node scripts/diagnose-product-stock.js <userId> <tenantId> <productId>
 */

import { getTenantClient } from '../lib/tenant-context'
import { calculateStockFromTransactions } from '../lib/inventory-helpers'

async function diagnoseProductStock(userId: string, tenantId: string, productId: string) {
  console.log(`\n🔍 Diagnosing stock for product: ${productId}\n`)

  const tenantDb = await getTenantClient(userId, tenantId)

  // Get product details
  const product = await tenantDb.product.findUnique({
    where: { id: productId },
    include: {
      variantCombinations: {
        select: {
          id: true,
          sku: true,
          stock: true
        }
      }
    }
  })

  if (!product) {
    console.error('❌ Product not found')
    return
  }

  console.log(`📦 Product: ${product.name}`)
  console.log(`   SKU: ${product.sku}`)
  console.log(`   Track Inventory: ${product.trackInventory}`)
  console.log(`   Current Stock (DB): ${product.stock}`)
  console.log(`   Has Variants: ${product.variantCombinations.length > 0 ? 'Yes' : 'No'}`)

  if (product.variantCombinations.length > 0) {
    console.log(`\n   Variants:`)
    product.variantCombinations.forEach(v => {
      console.log(`   - ${v.sku}: ${v.stock} units`)
    })
  }

  // Get all inventory transactions for this product (no variant)
  console.log(`\n📊 Inventory Transactions (Product Level):`)
  
  const productTransactions = await tenantDb.inventoryTransaction.findMany({
    where: {
      productId: productId,
      variantCombinationId: null
    },
    orderBy: {
      createdAt: 'asc'
    },
    include: {
      purchaseOrderItem: {
        include: {
          purchaseOrder: {
            select: {
              poNumber: true
            }
          }
        }
      },
      salesOrderItem: {
        include: {
          salesOrder: {
            select: {
              soNumber: true
            }
          }
        }
      }
    }
  })

  if (productTransactions.length === 0) {
    console.log(`   ⚠️  No inventory transactions found for this product!`)
    console.log(`   This explains why stock is ${product.stock}`)
  } else {
    console.log(`   Found ${productTransactions.length} transactions:\n`)
    
    productTransactions.forEach((t, index) => {
      const ref = t.purchaseOrderItem?.purchaseOrder?.poNumber 
        || t.salesOrderItem?.salesOrder?.soNumber 
        || t.referenceNumber 
        || 'N/A'
      
      console.log(`   ${index + 1}. ${t.type} - ${t.quantity} units`)
      console.log(`      Date: ${t.createdAt.toISOString()}`)
      console.log(`      Reason: ${t.reason}`)
      console.log(`      Reference: ${ref}`)
      console.log(`      Previous: ${t.previousStock} → New: ${t.newStock}`)
      console.log()
    })
  }

  // Calculate stock from transactions
  const calculatedStock = await calculateStockFromTransactions(tenantDb, productId, null)
  
  console.log(`📈 Stock Calculation:`)
  console.log(`   Database Stock: ${product.stock}`)
  console.log(`   Calculated from Transactions: ${calculatedStock}`)
  console.log(`   Difference: ${calculatedStock - product.stock}`)

  if (calculatedStock !== product.stock) {
    console.log(`\n   ⚠️  DISCREPANCY DETECTED!`)
    console.log(`   Run reconciliation to fix:`)
    console.log(`   POST /api/tenant/inventory/reconcile`)
  } else {
    console.log(`\n   ✅ Stock is accurate`)
  }

  // Check for received purchase orders without transactions
  console.log(`\n🔍 Checking Purchase Orders:`)
  
  const poItems = await tenantDb.purchaseOrderItem.findMany({
    where: {
      productId: productId,
      variantCombinationId: null,
      receivedQty: { gt: 0 }
    },
    include: {
      purchaseOrder: {
        select: {
          poNumber: true,
          status: true
        }
      },
      inventoryTransactions: true
    }
  })

  if (poItems.length === 0) {
    console.log(`   No purchase order items found for this product`)
  } else {
    console.log(`   Found ${poItems.length} PO items:\n`)
    
    poItems.forEach((item, index) => {
      const receivedQty = Number(item.receivedQty)
      const transactedQty = item.inventoryTransactions.reduce(
        (sum, t) => sum + (t.type === 'IN' ? t.quantity : 0),
        0
      )
      const missing = receivedQty - transactedQty

      console.log(`   ${index + 1}. PO: ${item.purchaseOrder.poNumber}`)
      console.log(`      Status: ${item.purchaseOrder.status}`)
      console.log(`      Received Qty: ${receivedQty}`)
      console.log(`      Transactions: ${item.inventoryTransactions.length}`)
      console.log(`      Transacted Qty: ${transactedQty}`)
      
      if (missing > 0) {
        console.log(`      ⚠️  MISSING ${missing} units in transactions!`)
      } else {
        console.log(`      ✅ All received qty has transactions`)
      }
      console.log()
    })
  }

  // Check for delivered sales orders without transactions
  console.log(`🔍 Checking Sales Orders:`)
  
  const soItems = await tenantDb.salesOrderItem.findMany({
    where: {
      productId: productId,
      variantCombinationId: null,
      deliveredQty: { gt: 0 }
    },
    include: {
      salesOrder: {
        select: {
          soNumber: true,
          status: true
        }
      },
      inventoryTransactions: true
    }
  })

  if (soItems.length === 0) {
    console.log(`   No sales order items found for this product`)
  } else {
    console.log(`   Found ${soItems.length} SO items:\n`)
    
    soItems.forEach((item, index) => {
      const deliveredQty = Number(item.deliveredQty)
      const transactedQty = item.inventoryTransactions.reduce(
        (sum, t) => sum + (t.type === 'OUT' ? t.quantity : 0),
        0
      )
      const missing = deliveredQty - transactedQty

      console.log(`   ${index + 1}. SO: ${item.salesOrder.soNumber}`)
      console.log(`      Status: ${item.salesOrder.status}`)
      console.log(`      Delivered Qty: ${deliveredQty}`)
      console.log(`      Transactions: ${item.inventoryTransactions.length}`)
      console.log(`      Transacted Qty: ${transactedQty}`)
      
      if (missing > 0) {
        console.log(`      ⚠️  MISSING ${missing} units in transactions!`)
      } else {
        console.log(`      ✅ All delivered qty has transactions`)
      }
      console.log()
    })
  }

  // Recommendations
  console.log(`\n💡 Recommendations:`)
  
  if (productTransactions.length === 0 && poItems.length > 0) {
    console.log(`   1. Run migration script to create missing transactions:`)
    console.log(`      node scripts/create-missing-transactions.js ${userId} ${tenantId}`)
  }
  
  if (calculatedStock !== product.stock) {
    console.log(`   2. Run stock reconciliation:`)
    console.log(`      POST /api/tenant/inventory/reconcile`)
    console.log(`      or: node scripts/reconcile-stock.js ${userId} ${tenantId}`)
  }

  if (productTransactions.length === 0 && poItems.length === 0) {
    console.log(`   1. This product has never received stock via purchase orders`)
    console.log(`   2. You may need to:`)
    console.log(`      - Create a purchase order and receive it`)
    console.log(`      - Perform a stock adjustment`)
    console.log(`      - Create an initial inventory transaction`)
  }

  console.log()
}

// Run if called directly
if (require.main === module) {
  const args = process.argv.slice(2)
  
  if (args.length < 3) {
    console.error('Usage: node scripts/diagnose-product-stock.js <userId> <tenantId> <productId>')
    process.exit(1)
  }

  const [userId, tenantId, productId] = args

  diagnoseProductStock(userId, tenantId, productId)
    .then(() => {
      console.log('✅ Diagnosis complete!')
      process.exit(0)
    })
    .catch((error) => {
      console.error('❌ Diagnosis failed:', error)
      process.exit(1)
    })
}

export { diagnoseProductStock }
