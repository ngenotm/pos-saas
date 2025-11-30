/**
 * Test the updated tenant database manager
 */
import { config } from 'dotenv'
import { resolve } from 'path'

// Load environment
config({ path: resolve(process.cwd(), '.env.local') })
config({ path: resolve(process.cwd(), '.env') })

async function testTenantDatabaseManager() {
  try {
    // Import after env loaded
    const { TenantDatabaseManager } = await import('../lib/tenant-database-manager')

    console.log('🧪 Testing TenantDatabaseManager with updated schema...')
    
    // Test with a test database URL
    const testDbName = 'test_tenant_db_' + Date.now()
    const baseUrl = process.env.MAIN_DATABASE_URL
    const testDbUrl = baseUrl?.replace(/\/[^\/]*$/, `/${testDbName}`)
    
    if (!testDbUrl) {
      throw new Error('Could not build test database URL')
    }
    
    console.log(`Creating test database: ${testDbName}`)
    console.log(`Test DB URL: ${testDbUrl?.replace(/:[^:]*@/, ':***@')}`)
    
    // Test the migration
    await TenantDatabaseManager.migrateTenantDatabase(testDbUrl)
    
    console.log('✅ TenantDatabaseManager test completed successfully!')
    console.log('The updated schema has been applied correctly.')

  } catch (error) {
    console.error('❌ TenantDatabaseManager test failed:', error)
    process.exit(1)
  }
}

testTenantDatabaseManager()