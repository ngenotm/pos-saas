/**
 * Update Tenant Databases with Journal Entry System
 * 
 * This script updates all existing tenant databases to include:
 * - JournalEntry, JournalEntryLine, and Account tables
 * - New enums: JournalEntryStatus, AccountType, AccountCategory
 * - Relations to Employee table
 * 
 * Usage:
 * npx tsx scripts/add-journal-entry-tables.ts
 */

import './load-env'
import mainPrisma from '../lib/prisma-main'
import { Pool } from 'pg'

interface Tenant {
  id: string
  name: string
  databaseUrl: string
}

async function createEnums(pool: Pool): Promise<void> {
  console.log('  📝 Creating ENUM types...')

  // JournalEntryStatus enum
  await pool.query(`
    DO $$ BEGIN
      CREATE TYPE "JournalEntryStatus" AS ENUM ('DRAFT', 'POSTED', 'VOID');
    EXCEPTION
      WHEN duplicate_object THEN 
        RAISE NOTICE 'JournalEntryStatus enum already exists, skipping...';
    END $$;
  `)

  // AccountType enum
  await pool.query(`
    DO $$ BEGIN
      CREATE TYPE "AccountType" AS ENUM ('ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE');
    EXCEPTION
      WHEN duplicate_object THEN 
        RAISE NOTICE 'AccountType enum already exists, skipping...';
    END $$;
  `)

  // AccountCategory enum
  await pool.query(`
    DO $$ BEGIN
      CREATE TYPE "AccountCategory" AS ENUM (
        'CURRENT_ASSET',
        'NON_CURRENT_ASSET',
        'CURRENT_LIABILITY',
        'NON_CURRENT_LIABILITY',
        'EQUITY',
        'OPERATING_REVENUE',
        'NON_OPERATING_REVENUE',
        'OPERATING_EXPENSE',
        'NON_OPERATING_EXPENSE',
        'COST_OF_GOODS_SOLD'
      );
    EXCEPTION
      WHEN duplicate_object THEN 
        RAISE NOTICE 'AccountCategory enum already exists, skipping...';
    END $$;
  `)

  console.log('  ✅ ENUM types created')
}

async function createAccountTable(pool: Pool): Promise<void> {
  console.log('  📝 Creating accounts table...')

  await pool.query(`
    CREATE TABLE IF NOT EXISTS "accounts" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "code" TEXT NOT NULL UNIQUE,
      "name" TEXT NOT NULL,
      "type" "AccountType" NOT NULL,
      "category" "AccountCategory" NOT NULL,
      "description" TEXT,
      "isActive" BOOLEAN NOT NULL DEFAULT true,
      "balance" DECIMAL(12,2) NOT NULL DEFAULT 0,
      "parentId" TEXT,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "accounts_parentId_fkey" FOREIGN KEY ("parentId") 
        REFERENCES "accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE
    );
  `)

  // Create indexes
  await pool.query(`
    CREATE INDEX IF NOT EXISTS "accounts_code_idx" ON "accounts"("code");
  `)
  await pool.query(`
    CREATE INDEX IF NOT EXISTS "accounts_type_idx" ON "accounts"("type");
  `)
  await pool.query(`
    CREATE INDEX IF NOT EXISTS "accounts_category_idx" ON "accounts"("category");
  `)
  await pool.query(`
    CREATE INDEX IF NOT EXISTS "accounts_isActive_idx" ON "accounts"("isActive");
  `)
  await pool.query(`
    CREATE INDEX IF NOT EXISTS "accounts_parentId_idx" ON "accounts"("parentId");
  `)

  console.log('  ✅ accounts table created')
}

async function createJournalEntryTable(pool: Pool): Promise<void> {
  console.log('  📝 Creating journal_entries table...')

  await pool.query(`
    CREATE TABLE IF NOT EXISTS "journal_entries" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "entryNumber" TEXT NOT NULL UNIQUE,
      "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "description" TEXT NOT NULL,
      "reference" TEXT,
      "status" "JournalEntryStatus" NOT NULL DEFAULT 'DRAFT',
      "createdById" TEXT NOT NULL,
      "approvedById" TEXT,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "approvedAt" TIMESTAMP(3),
      CONSTRAINT "journal_entries_createdById_fkey" FOREIGN KEY ("createdById") 
        REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
      CONSTRAINT "journal_entries_approvedById_fkey" FOREIGN KEY ("approvedById") 
        REFERENCES "employees"("id") ON DELETE SET NULL ON UPDATE CASCADE
    );
  `)

  // Create indexes
  await pool.query(`
    CREATE INDEX IF NOT EXISTS "journal_entries_date_idx" ON "journal_entries"("date");
  `)
  await pool.query(`
    CREATE INDEX IF NOT EXISTS "journal_entries_status_idx" ON "journal_entries"("status");
  `)
  await pool.query(`
    CREATE INDEX IF NOT EXISTS "journal_entries_createdById_idx" ON "journal_entries"("createdById");
  `)
  await pool.query(`
    CREATE INDEX IF NOT EXISTS "journal_entries_approvedById_idx" ON "journal_entries"("approvedById");
  `)

  console.log('  ✅ journal_entries table created')
}

async function createJournalEntryLineTable(pool: Pool): Promise<void> {
  console.log('  📝 Creating journal_entry_lines table...')

  await pool.query(`
    CREATE TABLE IF NOT EXISTS "journal_entry_lines" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "journalEntryId" TEXT NOT NULL,
      "accountId" TEXT NOT NULL,
      "description" TEXT,
      "debit" DECIMAL(12,2) NOT NULL DEFAULT 0,
      "credit" DECIMAL(12,2) NOT NULL DEFAULT 0,
      "lineNumber" INTEGER NOT NULL,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "journal_entry_lines_journalEntryId_fkey" FOREIGN KEY ("journalEntryId") 
        REFERENCES "journal_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT "journal_entry_lines_accountId_fkey" FOREIGN KEY ("accountId") 
        REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE
    );
  `)

  // Create indexes
  await pool.query(`
    CREATE INDEX IF NOT EXISTS "journal_entry_lines_journalEntryId_idx" 
    ON "journal_entry_lines"("journalEntryId");
  `)
  await pool.query(`
    CREATE INDEX IF NOT EXISTS "journal_entry_lines_accountId_idx" 
    ON "journal_entry_lines"("accountId");
  `)

  console.log('  ✅ journal_entry_lines table created')
}

async function checkIfTablesExist(pool: Pool): Promise<boolean> {
  const result = await pool.query(`
    SELECT EXISTS (
      SELECT FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name = 'journal_entries'
    ) as exists;
  `)
  
  return result.rows[0].exists
}

async function migrateTenantDatabase(tenant: Tenant): Promise<void> {
  console.log(`\n🔄 Migrating tenant: ${tenant.name} (${tenant.id})`)
  
  const pool = new Pool({ connectionString: tenant.databaseUrl })

  try {
    // Check if tables already exist
    const tablesExist = await checkIfTablesExist(pool)
    if (tablesExist) {
      console.log('  ⏭️  Journal entry tables already exist, skipping...')
      return
    }

    // Create enums
    await createEnums(pool)

    // Create tables in order (respecting foreign keys)
    await createAccountTable(pool)
    await createJournalEntryTable(pool)
    await createJournalEntryLineTable(pool)

    console.log(`  ✅ Successfully migrated tenant: ${tenant.name}`)

  } catch (error: any) {
    console.error(`  ❌ Error migrating tenant ${tenant.name}:`, error.message)
    throw error
  } finally {
    await pool.end()
  }
}

async function getAllTenants(): Promise<Tenant[]> {
  console.log('📋 Fetching all tenants...')
  
  const tenants = await mainPrisma.tenant.findMany({
    select: {
      id: true,
      name: true,
      databaseUrl: true,
    },
  })

  console.log(`✅ Found ${tenants.length} tenant(s)`)
  return tenants
}

async function main() {
  console.log('🚀 Starting Tenant Database Migration')
  console.log('   Adding Journal Entry System Tables')
  console.log('=' .repeat(60))

  try {
    // Get all tenants
    const tenants = await getAllTenants()

    if (tenants.length === 0) {
      console.log('\n⚠️  No tenants found. Nothing to migrate.')
      return
    }

    // Migrate each tenant
    let successCount = 0
    let skipCount = 0
    let errorCount = 0

    for (const tenant of tenants) {
      try {
        await migrateTenantDatabase(tenant)
        successCount++
      } catch (error: any) {
        if (error.message.includes('already exist')) {
          skipCount++
        } else {
          errorCount++
        }
      }
    }

    // Summary
    console.log('\n' + '=' .repeat(60))
    console.log('📊 Migration Summary:')
    console.log(`   Total tenants: ${tenants.length}`)
    console.log(`   ✅ Successfully migrated: ${successCount}`)
    console.log(`   ⏭️  Skipped (already migrated): ${skipCount}`)
    console.log(`   ❌ Failed: ${errorCount}`)
    console.log('=' .repeat(60))

    if (successCount > 0) {
      console.log('\n💡 Next Steps:')
      console.log('   1. Seed chart of accounts for each tenant:')
      console.log('      TENANT_DATABASE_URL="..." npx tsx scripts/seed-chart-of-accounts.ts')
      console.log('   2. Create API routes for journal entries')
      console.log('   3. Build UI components for accounting')
    }

    if (errorCount > 0) {
      console.log('\n⚠️  Some migrations failed. Please check the errors above.')
      process.exit(1)
    }

  } catch (error) {
    console.error('❌ Fatal error:', error)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

// Run the migration
main()
  .catch((error) => {
    console.error('Unhandled error:', error)
    process.exit(1)
  })
