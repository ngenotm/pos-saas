/**
 * Direct database connection to check tenant database structure
 */
import { config } from 'dotenv'
import { resolve } from 'path'
import { Pool } from 'pg'

// Load environment
config({ path: resolve(process.cwd(), '.env.local') })
config({ path: resolve(process.cwd(), '.env') })

async function checkDatabaseStructure() {
  let mainPool: Pool | null = null
  let tenantPool: Pool | null = null

  try {
    console.log('🔍 Checking database structure...\n')

    // Connect to main database
    const databaseUrl = process.env.MAIN_DATABASE_URL || process.env.DATABASE_URL
    console.log(`Database URL: ${databaseUrl?.replace(/:[^:]*@/, ':***@')}`)
    
    mainPool = new Pool({
      connectionString: databaseUrl
    })

    console.log('📋 Checking available tenants...')
    const tenantsResult = await mainPool.query(`
      SELECT id, name, "databaseName", "databaseServerId"
      FROM tenants 
      WHERE "databaseName" IS NOT NULL 
      LIMIT 10
    `)

    console.log('Available tenants:')
    console.table(tenantsResult.rows)

    if (tenantsResult.rows.length === 0) {
      console.log('❌ No tenants with database_name found')
      return
    }

    // Use the first tenant's database
    const tenant = tenantsResult.rows[0]
    console.log(`\n🎯 Checking tenant database: ${tenant.name}`)
    console.log(`Database name: ${tenant.databaseName}`)

    // Connect to tenant database
    const baseUrl = process.env.MAIN_DATABASE_URL || process.env.DATABASE_URL
    const tenantDbUrl = baseUrl?.replace(/\/[^\/]*$/, `/${tenant.databaseName}`)
    console.log(`Tenant connection URL: ${tenantDbUrl?.replace(/:[^:]*@/, ':***@')}`)

    tenantPool = new Pool({
      connectionString: tenantDbUrl
    })

    // Test connection
    await tenantPool.query('SELECT 1')
    console.log('✅ Successfully connected to tenant database')

    // Check orders table structure
    console.log('\n📊 Orders table structure:')
    const ordersColumns = await tenantPool.query(`
      SELECT 
        column_name, 
        data_type, 
        is_nullable,
        column_default
      FROM information_schema.columns
      WHERE table_name = 'orders'
      AND table_schema = 'public'
      ORDER BY ordinal_position;
    `)

    if (ordersColumns.rows.length > 0) {
      console.table(ordersColumns.rows)
    } else {
      console.log('❌ Orders table not found')
    }

    // Check payments table structure
    console.log('\n📊 Payments table structure:')
    const paymentsColumns = await tenantPool.query(`
      SELECT 
        column_name, 
        data_type, 
        is_nullable,
        column_default
      FROM information_schema.columns
      WHERE table_name = 'payments'
      AND table_schema = 'public'
      ORDER BY ordinal_position;
    `)

    if (paymentsColumns.rows.length > 0) {
      console.table(paymentsColumns.rows)
    } else {
      console.log('❌ Payments table not found')
    }

    // Check PaymentMethod table structure
    console.log('\n📊 PaymentMethod table structure:')
    const paymentMethodColumns = await tenantPool.query(`
      SELECT 
        column_name, 
        data_type, 
        is_nullable,
        column_default
      FROM information_schema.columns
      WHERE table_name = 'payment_methods'
      AND table_schema = 'public'
      ORDER BY ordinal_position;
    `)

    if (paymentMethodColumns.rows.length > 0) {
      console.table(paymentMethodColumns.rows)
    } else {
      console.log('❌ PaymentMethod table not found')
    }

    // List all tables in tenant database
    console.log('\n📋 All tables in tenant database:')
    const allTables = await tenantPool.query(`
      SELECT table_name, table_type
      FROM information_schema.tables
      WHERE table_schema = 'public'
      ORDER BY table_name;
    `)

    if (allTables.rows.length > 0) {
      console.table(allTables.rows)
    } else {
      console.log('❌ No tables found')
    }

  } catch (error) {
    console.error('❌ Error:', error)
  } finally {
    if (mainPool) {
      await mainPool.end()
    }
    if (tenantPool) {
      await tenantPool.end()
    }
  }
}

checkDatabaseStructure().then(() => {
  console.log('\n✅ Database structure check complete')
  process.exit(0)
}).catch((error) => {
  console.error('❌ Fatal error:', error)
  process.exit(1)
})