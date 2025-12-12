/**
 * Migration Script: Add storeId to JournalEntry and JournalEntryLine
 * 
 * This script adds storeId field to journal_entries and journal_entry_lines tables.
 * It's safe to run multiple times (uses conditional checks).
 * 
 * Usage:
 *   npx tsx scripts/migrate-journal-entries-store-id.ts
 * 
 * What it does:
 * 1. Connects to main database
 * 2. Gets all tenants with their database URLs
 * 3. For each tenant:
 *    - Adds store_id column to journal_entries
 *    - Adds store_id column to journal_entry_lines
 *    - Sets default store if exists
 *    - Adds foreign key constraints
 *    - Creates indexes
 * 4. Reports success/failure for each tenant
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
  console.log(`\n📦 Migrating tenant: ${tenant.name} (${tenant.slug})`)
  
  const pool = new Pool({ connectionString: tenant.databaseUrl })
  
  try {
    // ====================================
    // STEP 0: CHECK IF TABLES EXIST AND CREATE IF NEEDED
    // ====================================
    
    // Check if journal_entries table exists
    const jeTableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT 1 
        FROM information_schema.tables 
        WHERE table_name = 'journal_entries'
      ) as exists
    `)
    
    if (!jeTableCheck.rows[0].exists) {
      console.log('  🔄 Creating journal_entries table...')
      
      // Create enum types first
      await pool.query(`
        DO $$ BEGIN
          CREATE TYPE "JournalEntryStatus" AS ENUM ('DRAFT', 'POSTED', 'VOID');
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$;
      `)
      
      await pool.query(`
        DO $$ BEGIN
          CREATE TYPE "AccountType" AS ENUM ('ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE');
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$;
      `)
      
      await pool.query(`
        DO $$ BEGIN
          CREATE TYPE "AccountCategory" AS ENUM (
            'CURRENT_ASSET', 'NON_CURRENT_ASSET', 'CURRENT_LIABILITY', 
            'NON_CURRENT_LIABILITY', 'EQUITY', 'OPERATING_REVENUE', 
            'NON_OPERATING_REVENUE', 'OPERATING_EXPENSE', 
            'NON_OPERATING_EXPENSE', 'COST_OF_GOODS_SOLD'
          );
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$;
      `)
      
      // Create accounts table first (if it doesn't exist)
      await pool.query(`
        CREATE TABLE IF NOT EXISTS accounts (
          id TEXT PRIMARY KEY,
          code TEXT UNIQUE NOT NULL,
          name TEXT NOT NULL,
          type "AccountType" NOT NULL,
          category "AccountCategory" NOT NULL,
          description TEXT,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          balance DECIMAL(12, 2) NOT NULL DEFAULT 0,
          "parentId" TEXT,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "accounts_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES accounts(id) ON DELETE SET NULL
        )
      `)
      
      await pool.query(`
        CREATE INDEX IF NOT EXISTS accounts_code_idx ON accounts(code)
      `)
      
      await pool.query(`
        CREATE INDEX IF NOT EXISTS accounts_type_idx ON accounts(type)
      `)
      
      await pool.query(`
        CREATE INDEX IF NOT EXISTS accounts_category_idx ON accounts(category)
      `)
      
      await pool.query(`
        CREATE INDEX IF NOT EXISTS accounts_isActive_idx ON accounts("isActive")
      `)
      
      await pool.query(`
        CREATE INDEX IF NOT EXISTS accounts_parentId_idx ON accounts("parentId")
      `)
      
      // Create journal_entries table with storeId
      await pool.query(`
        CREATE TABLE IF NOT EXISTS journal_entries (
          id TEXT PRIMARY KEY,
          "storeId" TEXT NOT NULL,
          "entryNumber" TEXT UNIQUE NOT NULL,
          date TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          description TEXT NOT NULL,
          reference TEXT,
          status "JournalEntryStatus" NOT NULL DEFAULT 'DRAFT',
          "createdById" TEXT NOT NULL,
          "approvedById" TEXT,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "approvedAt" TIMESTAMP(3),
          CONSTRAINT "journal_entries_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE,
          CONSTRAINT "journal_entries_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES employees(id) ON DELETE RESTRICT,
          CONSTRAINT "journal_entries_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES employees(id) ON DELETE RESTRICT
        )
      `)
      
      await pool.query(`
        CREATE INDEX IF NOT EXISTS journal_entries_storeId_idx ON journal_entries("storeId")
      `)
      
      await pool.query(`
        CREATE INDEX IF NOT EXISTS journal_entries_date_idx ON journal_entries(date)
      `)
      
      await pool.query(`
        CREATE INDEX IF NOT EXISTS journal_entries_status_idx ON journal_entries(status)
      `)
      
      await pool.query(`
        CREATE INDEX IF NOT EXISTS journal_entries_createdById_idx ON journal_entries("createdById")
      `)
      
      await pool.query(`
        CREATE INDEX IF NOT EXISTS journal_entries_approvedById_idx ON journal_entries("approvedById")
      `)
      
      // Create journal_entry_lines table with storeId
      await pool.query(`
        CREATE TABLE IF NOT EXISTS journal_entry_lines (
          id TEXT PRIMARY KEY,
          "journalEntryId" TEXT NOT NULL,
          "storeId" TEXT NOT NULL,
          "accountId" TEXT NOT NULL,
          description TEXT,
          debit DECIMAL(12, 2) NOT NULL DEFAULT 0,
          credit DECIMAL(12, 2) NOT NULL DEFAULT 0,
          "lineNumber" INTEGER NOT NULL,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "journal_entry_lines_journalEntryId_fkey" FOREIGN KEY ("journalEntryId") REFERENCES journal_entries(id) ON DELETE CASCADE,
          CONSTRAINT "journal_entry_lines_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE,
          CONSTRAINT "journal_entry_lines_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES accounts(id) ON DELETE RESTRICT
        )
      `)
      
      await pool.query(`
        CREATE INDEX IF NOT EXISTS journal_entry_lines_journalEntryId_idx ON journal_entry_lines("journalEntryId")
      `)
      
      await pool.query(`
        CREATE INDEX IF NOT EXISTS journal_entry_lines_storeId_idx ON journal_entry_lines("storeId")
      `)
      
      await pool.query(`
        CREATE INDEX IF NOT EXISTS journal_entry_lines_accountId_idx ON journal_entry_lines("accountId")
      `)
      
      console.log('  ✅ Created journal_entries and journal_entry_lines tables with storeId')
      console.log(`\n✅ Successfully migrated tenant: ${tenant.name}`)
      return // Exit early since tables are newly created with storeId
    }
    
    // ====================================
    // STEP 1: ADD STORE_ID TO JOURNAL_ENTRIES (IF TABLE EXISTS)
    // ====================================
    
    console.log('  🔄 Adding store_id to journal_entries...')
    
    // Check if column exists
    const jeColCheck = await pool.query(`
      SELECT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'journal_entries' 
        AND column_name = 'store_id'
      ) as exists
    `)
    
    if (!jeColCheck.rows[0].exists) {
      // Add column (nullable first)
      await pool.query(`
        ALTER TABLE journal_entries 
        ADD COLUMN store_id TEXT
      `)
      console.log('  ✅ Added store_id column to journal_entries')
      
      // Get first store ID if exists
      const storeResult = await pool.query(`
        SELECT id FROM stores LIMIT 1
      `)
      
      if (storeResult.rows.length > 0) {
        const defaultStoreId = storeResult.rows[0].id
        
        // Update existing records with default store
        await pool.query(`
          UPDATE journal_entries 
          SET store_id = $1 
          WHERE store_id IS NULL
        `, [defaultStoreId])
        console.log(`  ✅ Set default store_id for existing journal_entries`)
      }
      
      // Set NOT NULL constraint
      await pool.query(`
        ALTER TABLE journal_entries 
        ALTER COLUMN store_id SET NOT NULL
      `)
      console.log('  ✅ Set store_id as NOT NULL in journal_entries')
      
      // Add foreign key constraint
      await pool.query(`
        ALTER TABLE journal_entries 
        ADD CONSTRAINT journal_entries_store_id_fkey 
        FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE CASCADE
      `)
      console.log('  ✅ Added foreign key constraint to journal_entries')
      
      // Add index
      await pool.query(`
        CREATE INDEX IF NOT EXISTS journal_entries_store_id_idx 
        ON journal_entries(store_id)
      `)
      console.log('  ✅ Created index on journal_entries.store_id')
    } else {
      console.log('  ℹ️  store_id column already exists in journal_entries')
    }

    // ====================================
    // STEP 2: ADD STORE_ID TO JOURNAL_ENTRY_LINES
    // ====================================
    
    console.log('  🔄 Adding store_id to journal_entry_lines...')
    
    // Check if column exists
    const jelColCheck = await pool.query(`
      SELECT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'journal_entry_lines' 
        AND column_name = 'store_id'
      ) as exists
    `)
    
    if (!jelColCheck.rows[0].exists) {
      // Add column (nullable first)
      await pool.query(`
        ALTER TABLE journal_entry_lines 
        ADD COLUMN store_id TEXT
      `)
      console.log('  ✅ Added store_id column to journal_entry_lines')
      
      // Update from parent journal_entries
      await pool.query(`
        UPDATE journal_entry_lines jel
        SET store_id = je.store_id
        FROM journal_entries je
        WHERE jel.journal_entry_id = je.id
      `)
      console.log('  ✅ Copied store_id from journal_entries to journal_entry_lines')
      
      // Set NOT NULL constraint
      await pool.query(`
        ALTER TABLE journal_entry_lines 
        ALTER COLUMN store_id SET NOT NULL
      `)
      console.log('  ✅ Set store_id as NOT NULL in journal_entry_lines')
      
      // Add foreign key constraint
      await pool.query(`
        ALTER TABLE journal_entry_lines 
        ADD CONSTRAINT journal_entry_lines_store_id_fkey 
        FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE CASCADE
      `)
      console.log('  ✅ Added foreign key constraint to journal_entry_lines')
      
      // Add index
      await pool.query(`
        CREATE INDEX IF NOT EXISTS journal_entry_lines_store_id_idx 
        ON journal_entry_lines(store_id)
      `)
      console.log('  ✅ Created index on journal_entry_lines.store_id')
    } else {
      console.log('  ℹ️  store_id column already exists in journal_entry_lines')
    }

    console.log(`\n✅ Successfully migrated tenant: ${tenant.name}`)
    
  } catch (error) {
    console.error(`\n❌ Error migrating tenant ${tenant.name}:`, error)
    throw error
  } finally {
    await pool.end()
  }
}

async function main() {
  console.log('\n🚀 Starting Journal Entries Store ID Migration for All Tenants...')
  console.log('='.repeat(60))
  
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

    console.log(`\n📊 Found ${tenants.length} tenant(s) to migrate\n`)

    if (tenants.length === 0) {
      console.log('⚠️  No tenants found. Exiting.')
      return
    }

    // Migrate each tenant
    let successCount = 0
    let failCount = 0
    const failedTenants: string[] = []

    for (const tenant of tenants) {
      try {
        await migrateTenantDatabase(tenant)
        successCount++
      } catch (error) {
        failCount++
        failedTenants.push(tenant.name)
        console.error(`Failed to migrate ${tenant.name}:`, error)
        // Continue with next tenant instead of stopping
      }
    }

    // Print summary
    console.log('\n' + '='.repeat(60))
    console.log('\n📋 MIGRATION SUMMARY')
    console.log('='.repeat(60))
    console.log(`✅ Successful: ${successCount}`)
    console.log(`❌ Failed: ${failCount}`)
    
    if (failedTenants.length > 0) {
      console.log('\n❌ Failed tenants:')
      failedTenants.forEach(name => console.log(`   - ${name}`))
    }
    
    console.log('\n' + '='.repeat(60))
    
    if (failCount === 0) {
      console.log('\n🎉 Migration completed successfully!')
      console.log('\n📝 Next steps:')
      console.log('   1. Prisma Client already generated ✓')
      console.log('   2. Update API routes to include storeId when creating journal entries')
      console.log('   3. Test journal entry creation with storeId')
    } else {
      console.log('\n⚠️  Migration completed with errors!')
      console.log('   Please check the failed tenants above and fix the issues.')
    }
    
  } catch (error) {
    console.error('\n❌ Fatal error during migration:', error)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

// Run the migration
main()
  .then(() => {
    console.log('\n✅ Script finished successfully')
    process.exit(0)
  })
  .catch((error) => {
    console.error('\n❌ Script failed:', error)
    process.exit(1)
  })
