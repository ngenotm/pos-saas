/**
 * Debug script to check tenant database table structure
 */
import { config } from 'dotenv'
import { resolve } from 'path'

// Load environment
config({ path: resolve(process.cwd(), '.env.local') })
config({ path: resolve(process.cwd(), '.env') })

async function checkTenantDatabase() {
  try {
    // Import after env loaded
    const { getTenantClient } = await import('../lib/tenant-context')

    console.log('🔍 Checking tenant database structure...\n')

    // Use a known tenant ID (you can replace this)
    const userId = 'test' // This might not matter for structure check
    const tenantId = 'cmii6tubt0003i4uuewct09yd'

    const tenantDb = await getTenantClient(userId, tenantId)

    // Try to get table structure by querying information_schema
    console.log('📊 Checking orders table structure...')
    
    try {
      // First, let's try a simple query to see what columns exist
      const result = await tenantDb.$queryRaw`
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns
        WHERE table_name = 'orders'
        ORDER BY ordinal_position;
      `
      
      console.log('Orders table columns:')
      console.table(result)
    } catch (error) {
      console.error('Error querying table structure:', error)
    }

    // Try to get payments table structure too
    try {
      console.log('\n📊 Checking payments table structure...')
      const paymentsResult = await tenantDb.$queryRaw`
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns
        WHERE table_name = 'payments'
        ORDER BY ordinal_position;
      `
      
      console.log('Payments table columns:')
      console.table(paymentsResult)
    } catch (error) {
      console.error('Error querying payments table:', error)
    }

    await tenantDb.$disconnect()
  } catch (error) {
    console.error('❌ Error:', error)
  }
}

checkTenantDatabase()