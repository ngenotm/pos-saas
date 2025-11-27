// Script to migrate existing tenant databases that don't have tables
import './load-env'
import mainPrisma from '../lib/prisma-main'
import { TenantDatabaseManager } from '../lib/tenant-database-manager'

async function migrateExistingTenants() {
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

    console.log(`📦 Found ${tenants.length} tenant(s)`)

    for (const tenant of tenants) {
      console.log(`\n🔄 Migrating tenant: ${tenant.name} (${tenant.slug})`)
      
      try {
        await TenantDatabaseManager.migrateTenantDatabase(tenant.databaseUrl)
        console.log(`✅ Successfully migrated: ${tenant.name}`)
      } catch (error: any) {
        console.error(`❌ Failed to migrate ${tenant.name}:`, error.message)
      }
    }

    console.log('\n🎉 Migration complete!')
  } catch (error) {
    console.error('❌ Migration failed:', error)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

migrateExistingTenants()
