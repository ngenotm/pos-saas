/**
 * Seed Default Store for Tenants
 * Creates a default store in each tenant database
 * Run: npx tsx scripts/seed-tenant-stores.ts
 */

import { config } from 'dotenv'
import { resolve } from 'path'

config({ path: resolve(process.cwd(), '.env.local') })
config({ path: resolve(process.cwd(), '.env') })

async function main() {
  try {
    const mainPrisma = (await import('../lib/prisma-main')).default
    const { buildDatabaseUrl } = await import('../lib/database-servers')
    const { TenantDatabaseManager } = await import('../lib/tenant-database-manager')

    console.log('🏪 Creating default stores for tenants...\n')

    const tenants = await mainPrisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        databaseName: true,
        databaseServerId: true,
      }
    })

    console.log(`📦 Found ${tenants.length} tenant(s)\n`)

    for (const tenant of tenants) {
      console.log(`\n🏪 ${tenant.name} (${tenant.slug})`)

      if (!tenant.databaseServerId) {
        console.log('   ⚠️  No database server - skipping')
        continue
      }

      try {
        const dbUrl = await buildDatabaseUrl(tenant.databaseName, tenant.databaseServerId)
        const tenantDb = TenantDatabaseManager.getTenantClient(dbUrl, tenant.id)

        // Check if store already exists
        const existingStore = await tenantDb.store.findFirst()

        if (existingStore) {
          console.log(`   ✓ Store already exists: ${existingStore.name}`)
          continue
        }

        // Create default store
        const store = await tenantDb.store.create({
          data: {
            name: `${tenant.name} - Main Store`,
            address: '123 Main Street',
            city: 'Jakarta',
            state: 'DKI Jakarta',
            zipCode: '12345',
            country: 'Indonesia',
            phone: '+62 21 1234 5678',
            email: `store@${tenant.slug}.com`,
            taxRate: 11.0, // 11% PPN Indonesia
            isActive: true,
          }
        })

        console.log(`   ✅ Created store: ${store.name}`)

      } catch (error: any) {
        console.error(`   ❌ Error: ${error.message}`)
      }
    }

    console.log('\n✨ Store seeding complete!\n')
    await mainPrisma.$disconnect()
    process.exit(0)

  } catch (error) {
    console.error('❌ Fatal error:', error)
    process.exit(1)
  }
}

main()
