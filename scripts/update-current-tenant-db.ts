// Script to update current tenant database with variantCombinationId column
// Run with: npx tsx scripts/update-current-tenant-db.ts
import './load-env'
import mainPrisma from '../lib/prisma-main'
import { TenantDatabaseManager } from '../lib/tenant-database-manager'

async function updateCurrentTenantDatabase() {
  console.log('========================================')
  console.log('Current Tenant Database Update Script')
  console.log('========================================\n')

  try {
    console.log('🔍 Finding all tenants...')
    
    const tenants = await mainPrisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        databaseUrl: true,
      },
    })

    if (tenants.length === 0) {
      console.log('⚠️  No tenant databases found.\n')
      return
    }

    console.log(`📦 Found ${tenants.length} tenant(s)\n`)

    let successCount = 0
    let errorCount = 0

    for (const tenant of tenants) {
      console.log(`\n🔄 Updating tenant: ${tenant.name} (${tenant.slug})`)
      
      try {
        await TenantDatabaseManager.migrateTenantDatabase(tenant.databaseUrl)
        console.log(`✅ Successfully updated: ${tenant.name}`)
        successCount++
      } catch (error: any) {
        console.error(`❌ Failed to update ${tenant.name}:`, error.message)
        errorCount++
      }
    }

    console.log('\n========================================')
    console.log('Update Summary:')
    console.log(`  Total tenants: ${tenants.length}`)
    console.log(`  ✅ Successful: ${successCount}`)
    console.log(`  ❌ Failed: ${errorCount}`)
    console.log('========================================\n')

    if (errorCount === 0) {
      console.log('🎉 All tenant databases updated successfully!')
      console.log('\nChanges Applied:')
      console.log('  ✓ Added variantCombinationId to purchase_order_items table')
      console.log('  ✓ Added foreign key constraint to product_variant_combinations')
      console.log('  ✓ Added index on variantCombinationId for performance')
      console.log('  ✓ Added purchaseOrderItemId to inventory_transactions (if not exists)')
      console.log('  ✓ All other pending migrations applied')
    } else {
      console.log('⚠️  Some updates failed. Please check the errors above.')
    }
  } catch (error) {
    console.error('❌ Update failed:', error)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

updateCurrentTenantDatabase()
