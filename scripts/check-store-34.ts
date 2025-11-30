import { Pool } from 'pg'
import './load-env'
import mainPrisma from '../lib/prisma-main'

async function checkStore34() {
  // Get Store 34's database URL
  const tenant = await mainPrisma.tenant.findFirst({
    where: {
      name: 'Store 34'
    },
    select: {
      name: true,
      databaseUrl: true,
    },
  })

  if (!tenant) {
    console.log('❌ Store 34 not found')
    return
  }

  console.log(`🔍 Checking Store 34 database structure...`)
  const pool = new Pool({ connectionString: tenant.databaseUrl })

  try {
    // Check what tables exist
    const tablesResult = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public'
      ORDER BY table_name
    `)

    console.log('📊 Existing tables:')
    if (tablesResult.rows.length === 0) {
      console.log('  No tables found - this is a fresh database')
    } else {
      tablesResult.rows.forEach(row => {
        console.log(`  - ${row.table_name}`)
      })
    }

    // If payments table exists, check its structure
    const paymentsCheck = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'payments'
      ORDER BY ordinal_position
    `)

    if (paymentsCheck.rows.length > 0) {
      console.log('\n💳 payments table structure:')
      paymentsCheck.rows.forEach(row => {
        console.log(`  - ${row.column_name}: ${row.data_type}`)
      })
    } else {
      console.log('\n❌ payments table does not exist')
    }

  } catch (error) {
    console.error('❌ Error:', error)
  } finally {
    await pool.end()
    await mainPrisma.$disconnect()
  }
}

checkStore34().catch(console.error)