/**
 * Seed Categories Script
 * Creates sample categories in the tenant database
 * Run: npx tsx scripts/seed-categories.ts
 */

// Load environment variables FIRST before any other imports
import { config as dotenvConfig } from 'dotenv'
import * as path from 'path'

dotenvConfig({ path: path.resolve(process.cwd(), '.env.local') })
dotenvConfig({ path: path.resolve(process.cwd(), '.env') })

// Now import after env is loaded
import('../lib/prisma-main').then(({ default: mainPrisma }) => {
  return import('../lib/database-servers').then(({ buildDatabaseUrl }) => {
    return import('../lib/tenant-database-manager').then(({ TenantDatabaseManager }) => {
      return seedCategories(mainPrisma, buildDatabaseUrl, TenantDatabaseManager)
    })
  })
}).catch((error) => {
  console.error('Fatal error:', error)
  process.exit(1)
})

async function seedCategories(
  mainPrisma: any,
  buildDatabaseUrl: any,
  TenantDatabaseManager: any
) {
  try {
    console.log('🌱 Starting category seeding...\n')

    // Get the first tenant to seed categories for
    const tenant = await mainPrisma.tenant.findFirst({
      select: {
        id: true,
        name: true,
        slug: true,
        databaseName: true,
        databaseServerId: true,
      }
    })

    if (!tenant) {
      console.log('❌ No tenants found. Please create a tenant first.')
      console.log('   Run: npm run dev and signup at http://localhost:3001/signup')
      return
    }

    console.log(`📦 Found tenant: ${tenant.name} (${tenant.slug})`)
    console.log(`   Database: ${tenant.databaseName}`)
    console.log(`   Database Server ID: ${tenant.databaseServerId || 'NOT SET'}\n`)

    // Get tenant database URL
    if (!tenant.databaseServerId) {
      console.log('❌ No database server assigned to tenant')
      console.log('\n💡 This tenant was created without a database server.')
      console.log('   Please check your database and ensure database servers are seeded.')
      console.log('   Run: npx tsx scripts/seed-database-servers.ts')
      return
    }

    const tenantDbUrl = await buildDatabaseUrl(tenant.databaseName, tenant.databaseServerId)
    
    // Get tenant database client
    const tenantDb = TenantDatabaseManager.getTenantClient(tenantDbUrl, tenant.id)

    // Sample categories
    const categories = [
      { name: 'Electronics', description: 'Electronic devices and accessories', sortOrder: 1 },
      { name: 'Clothing', description: 'Apparel and fashion items', sortOrder: 2 },
      { name: 'Food & Beverage', description: 'Food and drink products', sortOrder: 3 },
      { name: 'Books', description: 'Books and publications', sortOrder: 4 },
      { name: 'Home & Garden', description: 'Home decor and gardening supplies', sortOrder: 5 },
      { name: 'Sports & Fitness', description: 'Sports equipment and fitness gear', sortOrder: 6 },
      { name: 'Beauty & Health', description: 'Beauty products and health items', sortOrder: 7 },
      { name: 'Toys & Games', description: 'Toys, games, and entertainment', sortOrder: 8 },
    ]

    console.log('📁 Creating categories...\n')

    for (const category of categories) {
      // Check if category already exists
      const existing = await tenantDb.category.findFirst({
        where: { name: category.name }
      })

      if (existing) {
        console.log(`  ⏭️  ${category.name} - already exists`)
        continue
      }

      await tenantDb.category.create({
        data: {
          ...category,
          isActive: true,
        }
      })

      console.log(`  ✅ ${category.name} - created`)
    }

    console.log('\n🎉 Category seeding completed!')
    console.log('\n📊 Summary:')
    const total = await tenantDb.category.count()
    console.log(`   Total categories: ${total}`)

    await mainPrisma.$disconnect()

  } catch (error) {
    console.error('❌ Error seeding categories:', error)
    throw error
  }
}
