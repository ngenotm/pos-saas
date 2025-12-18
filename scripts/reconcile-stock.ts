/**
 * Stock Reconciliation Script
 * 
 * This script recalculates stock levels from inventory transactions
 * and updates the product/variant tables accordingly.
 * 
 * Run this script if you suspect stock discrepancies.
 * 
 * Usage: node scripts/reconcile-stock.js [tenantId]
 */

import { getTenantClient } from '../lib/tenant-context'
import { syncStockFromTransactions } from '../lib/inventory-helpers'

async function reconcileStock(userId: string, tenantId: string) {
  console.log(`\n🔄 Starting stock reconciliation for tenant: ${tenantId}\n`)

  const tenantDb = await getTenantClient(userId, tenantId)

  // Get all products with stock tracking
  const products = await tenantDb.product.findMany({
    where: {
      trackInventory: true
    },
    select: {
      id: true,
      name: true,
      sku: true,
      stock: true
    }
  })

  console.log(`📦 Found ${products.length} products with stock tracking\n`)

  const results: any[] = []
  let totalDiscrepancies = 0
  let totalAdjusted = 0

  // Reconcile each product
  for (const product of products) {
    try {
      const result = await syncStockFromTransactions(tenantDb, product.id, null)
      
      results.push({
        type: 'Product',
        id: product.id,
        name: product.name,
        sku: product.sku,
        ...result
      })

      if (result.difference !== 0) {
        totalDiscrepancies++
        totalAdjusted += Math.abs(result.difference)
        console.log(`⚠️  ${product.name} (${product.sku}):`)
        console.log(`   Database: ${result.previousStock} → Calculated: ${result.newStock} (Diff: ${result.difference})`)
      }
    } catch (error) {
      console.error(`❌ Error reconciling product ${product.name}:`, error)
    }
  }

  // Get all variant combinations with stock
  const variants = await tenantDb.productVariantCombination.findMany({
    select: {
      id: true,
      sku: true,
      stock: true,
      productId: true,
      product: {
        select: {
          name: true
        }
      }
    }
  })

  console.log(`\n📦 Found ${variants.length} product variants\n`)

  // Reconcile each variant
  for (const variant of variants) {
    try {
      const result = await syncStockFromTransactions(tenantDb, variant.productId, variant.id)
      
      results.push({
        type: 'Variant',
        id: variant.id,
        name: `${variant.product.name} - ${variant.sku}`,
        sku: variant.sku,
        ...result
      })

      if (result.difference !== 0) {
        totalDiscrepancies++
        totalAdjusted += Math.abs(result.difference)
        console.log(`⚠️  ${variant.product.name} - ${variant.sku}:`)
        console.log(`   Database: ${result.previousStock} → Calculated: ${result.newStock} (Diff: ${result.difference})`)
      }
    } catch (error) {
      console.error(`❌ Error reconciling variant ${variant.sku}:`, error)
    }
  }

  // Summary
  console.log(`\n📊 Reconciliation Summary:`)
  console.log(`   Total items checked: ${results.length}`)
  console.log(`   Discrepancies found: ${totalDiscrepancies}`)
  console.log(`   Total adjustments: ${totalAdjusted} units`)
  console.log(`   Items with correct stock: ${results.length - totalDiscrepancies}`)

  if (totalDiscrepancies === 0) {
    console.log(`\n✅ All stock levels are accurate!\n`)
  } else {
    console.log(`\n✅ Stock levels have been reconciled!\n`)
    
    // Show top discrepancies
    const topDiscrepancies = results
      .filter(r => r.difference !== 0)
      .sort((a, b) => Math.abs(b.difference) - Math.abs(a.difference))
      .slice(0, 10)

    if (topDiscrepancies.length > 0) {
      console.log(`🔝 Top 10 Discrepancies:`)
      topDiscrepancies.forEach((item, index) => {
        console.log(`   ${index + 1}. ${item.name} (${item.sku}): ${item.difference > 0 ? '+' : ''}${item.difference}`)
      })
    }
  }

  return results
}

// Export for use in other scripts
export { reconcileStock }

// Run if called directly
if (require.main === module) {
  const args = process.argv.slice(2)
  
  if (args.length < 2) {
    console.error('Usage: node scripts/reconcile-stock.js <userId> <tenantId>')
    process.exit(1)
  }

  const [userId, tenantId] = args

  reconcileStock(userId, tenantId)
    .then(() => {
      console.log('✅ Reconciliation complete!')
      process.exit(0)
    })
    .catch((error) => {
      console.error('❌ Reconciliation failed:', error)
      process.exit(1)
    })
}
