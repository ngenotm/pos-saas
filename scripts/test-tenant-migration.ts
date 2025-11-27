/**
 * Test Tenant Migration
 * 
 * This script tests the tenant database migration functionality.
 * It creates a test database, runs migrations, and verifies the result.
 * 
 * Usage:
 *   npx tsx scripts/test-tenant-migration.ts
 */

import { TenantDatabaseManager } from '../lib/tenant-database-manager'

async function main() {
  const testDatabaseName = `tenant_test_${Date.now()}`
  const masterDatabaseUrl = process.env.MASTER_DATABASE_URL || process.env.DATABASE_URL
  
  if (!masterDatabaseUrl) {
    console.error('❌ MASTER_DATABASE_URL or DATABASE_URL environment variable is not set')
    process.exit(1)
  }

  console.log('🧪 Starting tenant migration test...\n')
  console.log(`📦 Test database: ${testDatabaseName}`)
  console.log()

  let tenantDatabaseUrl: string

  try {
    // Step 1: Create test database
    console.log('1️⃣  Creating test database...')
    const result = await TenantDatabaseManager.createTenantDatabase(
      masterDatabaseUrl,
      testDatabaseName
    )
    tenantDatabaseUrl = result.databaseUrl
    console.log(`✅ Database created: ${testDatabaseName}`)
    console.log(`   URL: ${tenantDatabaseUrl.replace(/:[^:@]+@/, ':****@')}`)
    console.log()

    // Step 2: Run migrations
    console.log('2️⃣  Running schema migrations...')
    await TenantDatabaseManager.migrateTenantDatabase(tenantDatabaseUrl)
    console.log('✅ Migrations completed successfully')
    console.log()

    // Step 3: Verify tables exist
    console.log('3️⃣  Verifying database schema...')
    const client = TenantDatabaseManager.getTenantClient(
      tenantDatabaseUrl,
      'test-tenant'
    )

    // Try to query each table
    const tables = [
      'stores',
      'categories',
      'products',
      'customers',
      'orders',
      'order_items',
      'payments',
      'inventory',
      'employees'
    ]

    for (const table of tables) {
      try {
        await client.$queryRawUnsafe(`SELECT 1 FROM ${table} LIMIT 1`)
        console.log(`   ✅ Table exists: ${table}`)
      } catch (error) {
        console.log(`   ❌ Table missing: ${table}`)
        throw error
      }
    }
    console.log()

    // Step 4: Test data insertion
    console.log('4️⃣  Testing data insertion...')
    
    const store = await client.$queryRaw`
      INSERT INTO stores (id, name, "isActive", "createdAt", "updatedAt")
      VALUES (
        'test-store-' || NOW()::text,
        'Test Store',
        true,
        NOW(),
        NOW()
      )
      RETURNING id, name
    `
    console.log('   ✅ Store created:', store)

    const category = await client.$queryRaw`
      INSERT INTO categories (id, name, "isActive", "sortOrder", "createdAt", "updatedAt")
      VALUES (
        'test-cat-' || NOW()::text,
        'Test Category',
        true,
        0,
        NOW(),
        NOW()
      )
      RETURNING id, name
    `
    console.log('   ✅ Category created:', category)
    console.log()

    console.log('🎉 All tests passed!')
    console.log()
    console.log('✅ Test Summary:')
    console.log('   - Database created successfully')
    console.log('   - Schema migrated correctly')
    console.log(`   - All ${tables.length} tables verified`)
    console.log('   - Data insertion works')
    console.log()

  } catch (error) {
    console.error()
    console.error('❌ Test failed:', error)
    console.error()
    process.exit(1)
  } finally {
    // Cleanup: Delete test database
    console.log('🧹 Cleaning up...')
    try {
      await TenantDatabaseManager.disconnectAll()
      await TenantDatabaseManager.deleteTenantDatabase(
        masterDatabaseUrl!,
        testDatabaseName
      )
      console.log(`✅ Test database deleted: ${testDatabaseName}`)
    } catch (cleanupError) {
      console.warn('⚠️  Failed to cleanup test database:', cleanupError)
      console.warn(`   Please manually delete database: ${testDatabaseName}`)
    }
  }
}

main()
  .catch((error) => {
    console.error('💥 Fatal error:', error)
    process.exit(1)
  })
