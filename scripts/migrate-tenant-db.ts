// Script to migrate tenant databases with new purchaseOrderItemId column
// Run with: npx ts-node scripts/migrate-tenant-db.ts
import './load-env'
import mainPrisma from '../lib/prisma-main'
import { TenantDatabaseManager } from '../lib/tenant-database-manager'

async function migrateExistingTenants() {
  console.log('========================================')
  console.log('Tenant Database Migration Script')
  console.log('========================================\n')

  try {
    console.log('� Finding all tenants...')
    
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
      console.log(`\n🔄 Migrating tenant: ${tenant.name} (${tenant.slug})`)
      
      try {
        await TenantDatabaseManager.migrateTenantDatabase(tenant.databaseUrl)
        console.log(`✅ Successfully migrated: ${tenant.name}`)
        successCount++
      } catch (error: any) {
        console.error(`❌ Failed to migrate ${tenant.name}:`, error.message)
        errorCount++
      }
    }

    console.log('\n========================================')
    console.log('Migration Summary:')
    console.log(`  Total tenants: ${tenants.length}`)
    console.log(`  ✅ Successful: ${successCount}`)
    console.log(`  ❌ Failed: ${errorCount}`)
    console.log('========================================\n')

    if (errorCount === 0) {
      console.log('🎉 All tenant databases migrated successfully!')
    } else {
      console.log('⚠️  Some migrations failed. Please check the errors above.')
    }
  } catch (error) {
    console.error('❌ Migration failed:', error)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

migrateExistingTenants()
