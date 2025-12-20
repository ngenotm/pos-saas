/**
 * Migration Script: Add Cash Drawer Session to Orders
 * 
 * This script adds the cashDrawerSessionId field to the orders table
 * in existing tenant databases.
 * 
 * Changes:
 * 1. Add cashDrawerSessionId column to orders table
 * 2. Create index on cashDrawerSessionId
 * 3. Add foreign key constraint to cash_drawer_sessions
 * 
 * Usage:
 *   npx tsx scripts/add-cash-drawer-session-to-orders.ts
 */

// Load environment variables FIRST
import './load-env'

import mainPrisma from '../lib/prisma-main'
import { Pool } from 'pg'

interface Tenant {
  id: string
  name: string
  slug: string
  databaseUrl: string
}

async function migrateTenantDatabase(tenant: Tenant): Promise<void> {
  const pool = new Pool({ connectionString: tenant.databaseUrl })
  
  try {
    console.log(`\n📦 Migrating tenant: ${tenant.name} (${tenant.slug})`)
    
    // Step 1: Add cashDrawerSessionId column to orders table
    console.log('  ➜ Adding cashDrawerSessionId column...')
    await pool.query(`
      DO $$ 
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'orders' 
          AND column_name = 'cashDrawerSessionId'
        ) THEN
          ALTER TABLE orders 
          ADD COLUMN "cashDrawerSessionId" TEXT;
          
          RAISE NOTICE 'Column cashDrawerSessionId added successfully';
        ELSE
          RAISE NOTICE 'Column cashDrawerSessionId already exists';
        END IF;
      END $$;
    `)
    console.log('  ✓ Column added/verified')
    
    // Step 2: Create index on cashDrawerSessionId
    console.log('  ➜ Creating index on cashDrawerSessionId...')
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "orders_cashDrawerSessionId_idx" 
      ON orders("cashDrawerSessionId")
    `)
    console.log('  ✓ Index created/verified')
    
    // Step 3: Add foreign key constraint
    console.log('  ➜ Adding foreign key constraint...')
    await pool.query(`
      DO $$ 
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint 
          WHERE conname = 'orders_cashDrawerSessionId_fkey'
        ) THEN
          ALTER TABLE orders 
          ADD CONSTRAINT "orders_cashDrawerSessionId_fkey" 
          FOREIGN KEY ("cashDrawerSessionId") 
          REFERENCES cash_drawer_sessions(id) 
          ON DELETE SET NULL;
          
          RAISE NOTICE 'Foreign key constraint added successfully';
        ELSE
          RAISE NOTICE 'Foreign key constraint already exists';
        END IF;
      END $$;
    `)
    console.log('  ✓ Foreign key constraint added/verified')
    
    // Verify the changes
    console.log('  ➜ Verifying migration...')
    const columnCheck = await pool.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_name = 'orders' 
      AND column_name = 'cashDrawerSessionId'
    `)
    
    const indexCheck = await pool.query(`
      SELECT indexname
      FROM pg_indexes
      WHERE tablename = 'orders' 
      AND indexname = 'orders_cashDrawerSessionId_idx'
    `)
    
    const fkCheck = await pool.query(`
      SELECT conname
      FROM pg_constraint
      WHERE conname = 'orders_cashDrawerSessionId_fkey'
    `)
    
    if (columnCheck.rows.length > 0 && indexCheck.rows.length > 0 && fkCheck.rows.length > 0) {
      console.log('  ✅ Migration completed successfully!')
      console.log(`     - Column: ${columnCheck.rows[0].column_name} (${columnCheck.rows[0].data_type})`)
      console.log(`     - Index: ${indexCheck.rows[0].indexname}`)
      console.log(`     - Foreign Key: ${fkCheck.rows[0].conname}`)
    } else {
      console.log('  ⚠️  Migration incomplete - some objects missing')
    }
    
  } catch (error) {
    console.error(`  ❌ Error migrating tenant ${tenant.name}:`, error)
    throw error
  } finally {
    await pool.end()
  }
}

async function main() {
  console.log('🚀 Starting Cash Drawer Session Migration for Tenant Databases\n')
  console.log('=' .repeat(70))
  
  try {
    // Get all tenants from main database
    const tenants = await mainPrisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        databaseUrl: true,
      },
    })
    
    if (tenants.length === 0) {
      console.log('⚠️  No tenants found in the database')
      return
    }
    
    console.log(`\n📋 Found ${tenants.length} tenant(s) to migrate:\n`)
    tenants.forEach((tenant: Tenant, index: number) => {
      console.log(`   ${index + 1}. ${tenant.name} (${tenant.slug})`)
    })
    
    console.log('\n' + '='.repeat(70))
    
    // Migrate each tenant database
    let successCount = 0
    let failureCount = 0
    const errors: Array<{ tenant: Tenant; error: any }> = []
    
    for (const tenant of tenants) {
      try {
        await migrateTenantDatabase(tenant)
        successCount++
      } catch (error) {
        failureCount++
        errors.push({ tenant, error })
      }
    }
    
    // Summary
    console.log('\n' + '='.repeat(70))
    console.log('\n📊 Migration Summary:')
    console.log(`   ✅ Successful: ${successCount}`)
    console.log(`   ❌ Failed: ${failureCount}`)
    console.log(`   📦 Total: ${tenants.length}`)
    
    if (errors.length > 0) {
      console.log('\n❌ Errors encountered:')
      errors.forEach(({ tenant, error }) => {
        console.log(`\n   Tenant: ${tenant.name} (${tenant.slug})`)
        console.log(`   Error: ${error.message}`)
      })
    }
    
    console.log('\n' + '='.repeat(70))
    console.log('\n✨ Migration process completed!\n')
    
  } catch (error) {
    console.error('\n❌ Fatal error:', error)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

// Run the migration
main()
  .then(() => {
    process.exit(0)
  })
  .catch((error) => {
    console.error('Unhandled error:', error)
    process.exit(1)
  })
