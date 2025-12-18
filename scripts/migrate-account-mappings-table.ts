// Script to add account_mappings table to existing tenant databases
import './load-env'
import mainPrisma from '../lib/prisma-main'
import { Pool } from 'pg'

async function addAccountMappingsTable() {
  try {
    console.log('🔍 Finding all tenants...')
    
    const tenants = await mainPrisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        databaseUrl: true,
      },
    })

    console.log(`📦 Found ${tenants.length} tenant(s)\n`)

    let successCount = 0
    let errorCount = 0

    for (const tenant of tenants) {
      console.log(`🔄 Processing: ${tenant.name} (${tenant.slug})`)
      
      const pool = new Pool({ connectionString: tenant.databaseUrl })

      try {
        // Check if table already exists
        const tableCheck = await pool.query(`
          SELECT EXISTS (
            SELECT FROM information_schema.tables 
            WHERE table_name = 'account_mappings'
          );
        `)

        if (tableCheck.rows[0].exists) {
          console.log(`   ⏭️  Table already exists, skipping...`)
          successCount++
          continue
        }

        // Create account_mappings table
        await pool.query(`
          CREATE TABLE IF NOT EXISTS account_mappings (
            id TEXT PRIMARY KEY,
            "tenantId" TEXT UNIQUE NOT NULL,
            "purchaseOrderMappings" JSONB,
            "billMappings" JSONB,
            "paymentMappings" JSONB,
            "salesMappings" JSONB,
            "inventoryMappings" JSONB,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          )
        `)

        await pool.query(`
          CREATE INDEX IF NOT EXISTS "account_mappings_tenantId_idx" ON account_mappings("tenantId")
        `)

        console.log(`   ✅ Successfully added account_mappings table`)
        successCount++
      } catch (error: any) {
        console.error(`   ❌ Failed:`, error.message)
        errorCount++
      } finally {
        await pool.end()
      }
    }

    console.log('\n' + '='.repeat(50))
    console.log('📊 Summary:')
    console.log(`   ✅ Successfully processed: ${successCount}`)
    console.log(`   ❌ Errors: ${errorCount}`)
    console.log('\n🎉 Migration complete!')
  } catch (error) {
    console.error('❌ Migration failed:', error)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

addAccountMappingsTable()
