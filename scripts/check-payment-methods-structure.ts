import { Pool } from 'pg'
import './load-env'
import mainPrisma from '../lib/prisma-main'

async function checkPaymentMethodsStructure() {
  // Get the first tenant's database URL
  const tenant = await mainPrisma.tenant.findFirst({
    select: {
      name: true,
      databaseUrl: true,
    },
  })

  if (!tenant) {
    console.log('❌ No tenants found')
    return
  }

  console.log(`🔍 Checking payment_methods table structure for tenant: ${tenant.name}`)
  const pool = new Pool({ connectionString: tenant.databaseUrl })

  try {
    console.log('🔍 Checking payment_methods table structure...')
    
    // Check if payment_methods table exists and get its structure
    const result = await pool.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_name = 'payment_methods'
      ORDER BY ordinal_position
    `)

    if (result.rows.length === 0) {
      console.log('❌ payment_methods table does not exist')
      return
    }

    console.log('✅ payment_methods table structure:')
    result.rows.forEach(row => {
      console.log(`  - ${row.column_name}: ${row.data_type} ${row.is_nullable === 'NO' ? 'NOT NULL' : 'NULL'} ${row.column_default ? `DEFAULT ${row.column_default}` : ''}`)
    })

    // Check existing data
    const dataResult = await pool.query('SELECT * FROM payment_methods LIMIT 3')
    console.log('\n📊 Existing payment methods data:')
    dataResult.rows.forEach(row => {
      console.log('  ', JSON.stringify(row, null, 2))
    })

  } catch (error) {
    console.error('❌ Error:', error)
  } finally {
    await pool.end()
    await mainPrisma.$disconnect()
  }
}

checkPaymentMethodsStructure().catch(console.error)