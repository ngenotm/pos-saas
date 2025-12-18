// Load environment variables FIRST
import './load-env'

import mainPrisma from '../lib/prisma-main'
import { Pool } from 'pg'

async function checkJournalColumns() {
  console.log('🔍 Checking journal_entries table structure...\n')
  
  try {
    // Get first tenant
    const tenant = await mainPrisma.tenant.findFirst({
      select: {
        name: true,
        slug: true,
        databaseUrl: true,
      },
    })

    if (!tenant) {
      console.log('❌ No tenants found')
      return
    }

    console.log(`📊 Checking tenant: ${tenant.name} (${tenant.slug})`)
    console.log(`🔗 Database URL: ${tenant.databaseUrl.split('@')[1]}`)
    
    const pool = new Pool({ connectionString: tenant.databaseUrl })
    
    // Check journal_entries columns
    const jeColumns = await pool.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_name = 'journal_entries'
      ORDER BY ordinal_position
    `)
    
    console.log('\n📋 journal_entries columns:')
    jeColumns.rows.forEach((row) => {
      const nullable = row.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'
      console.log(`  - ${row.column_name}: ${row.data_type} (${nullable})`)
    })
    
    // Check journal_entry_lines columns
    const jelColumns = await pool.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_name = 'journal_entry_lines'
      ORDER BY ordinal_position
    `)
    
    console.log('\n📋 journal_entry_lines columns:')
    jelColumns.rows.forEach((row) => {
      const nullable = row.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'
      console.log(`  - ${row.column_name}: ${row.data_type} (${nullable})`)
    })
    
    await pool.end()
    await mainPrisma.$disconnect()
    
    console.log('\n✅ Check complete!')
    
  } catch (error) {
    console.error('❌ Error:', error)
    process.exit(1)
  }
}

checkJournalColumns()
