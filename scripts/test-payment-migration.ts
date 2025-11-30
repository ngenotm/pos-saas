/**
 * Test payment system migration on one tenant first
 */
import { config } from 'dotenv'
import { resolve } from 'path'
import { migrateTenantPaymentSystem } from './migrate-payment-system'

// Load environment
config({ path: resolve(process.cwd(), '.env.local') })
config({ path: resolve(process.cwd(), '.env') })

async function testMigrationOnOneTenant() {
  try {
    // Use the first tenant database we found earlier
    const tenantName = 'Store 23'
    const tenantDbName = 'tenant_store-23_1764123476522'
    const baseUrl = process.env.MAIN_DATABASE_URL
    const tenantDbUrl = baseUrl?.replace(/\/[^\/]*$/, `/${tenantDbName}`)
    
    if (!tenantDbUrl) {
      throw new Error('Could not build tenant database URL')
    }
    
    console.log(`🧪 Testing migration on: ${tenantName}`)
    console.log(`Database: ${tenantDbUrl?.replace(/:[^:]*@/, ':***@')}`)
    
    const success = await migrateTenantPaymentSystem(tenantDbUrl, tenantName)
    
    if (success) {
      console.log(`\n✅ Test migration successful!`)
      console.log(`You can now run the full migration with: npx tsx scripts/migrate-payment-system.ts`)
    } else {
      console.log(`\n❌ Test migration failed`)
      process.exit(1)
    }

  } catch (error) {
    console.error('❌ Test migration error:', error)
    process.exit(1)
  }
}

testMigrationOnOneTenant()