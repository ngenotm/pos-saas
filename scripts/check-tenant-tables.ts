// Script to check tables in a tenant database
import './load-env'
import mainPrisma from '../lib/prisma-main'
import { Pool } from 'pg'

async function checkTenantTables() {
  try {
    console.log('🔍 Finding tenants...')
    
    const tenants = await mainPrisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        databaseUrl: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    })

    console.log(`\n📦 Found ${tenants.length} tenant(s)\n`)

    for (const tenant of tenants) {
      console.log(`\n${'='.repeat(60)}`)
      console.log(`📊 Tenant: ${tenant.name} (${tenant.slug})`)
      console.log(`${'='.repeat(60)}`)
      
      const pool = new Pool({ connectionString: tenant.databaseUrl })
      
      try {
        // Get list of tables
        const result = await pool.query(`
          SELECT table_name 
          FROM information_schema.tables 
          WHERE table_schema = 'public' 
          ORDER BY table_name;
        `)

        if (result.rows.length === 0) {
          console.log('❌ No tables found in this database!')
        } else {
          console.log(`\n✅ Found ${result.rows.length} table(s):`)
          result.rows.forEach((row, index) => {
            console.log(`   ${index + 1}. ${row.table_name}`)
          })
          
          // Get row counts for each table
          console.log(`\n📈 Row counts:`)
          for (const row of result.rows) {
            const countResult = await pool.query(`SELECT COUNT(*) FROM ${row.table_name}`)
            const count = countResult.rows[0].count
            console.log(`   ${row.table_name}: ${count} rows`)
          }
        }
      } catch (error: any) {
        console.error(`❌ Error checking tenant database:`, error.message)
      } finally {
        await pool.end()
      }
    }

    console.log(`\n${'='.repeat(60)}`)
    console.log('✅ Check complete!')
    console.log(`${'='.repeat(60)}\n`)
  } catch (error) {
    console.error('❌ Error:', error)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

checkTenantTables()
