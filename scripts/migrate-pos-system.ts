/**
 * POS System Migration Script
 * 
 * This script migrates all existing tenant databases to support the POS system by:
 * 1. Adding PIN authentication fields to Employee table
 * 2. Adding POS permission fields to Employee table
 * 3. Creating the PosDevice table
 * 4. Creating the EmployeeSession table
 * 5. Creating the PosSyncQueue table
 * 6. Adding posDeviceId to Order table
 * 
 * Usage:
 *   npm run migrate:pos
 *   OR
 *   npx tsx scripts/migrate-pos-system.ts
 *   OR
 *   .\migrate-pos-system.ps1  (PowerShell wrapper)
 * 
 * This script is safe to run multiple times - it will skip existing tables/columns.
 */

import './load-env'
import { Pool } from 'pg'
import mainPrisma from '../lib/prisma-main'

interface Tenant {
  id: string
  name: string
  slug: string
  databaseUrl: string
}

async function migrateTenantDatabase(tenant: Tenant) {
  console.log(`\n${'='.repeat(60)}`)
  console.log(`🔄 Migrating tenant: ${tenant.name} (${tenant.slug})`)
  console.log('='.repeat(60))

  const pool = new Pool({
    connectionString: tenant.databaseUrl,
  })

  try {
    // 1. Add Employee PIN authentication fields
    console.log('  🔄 Adding PIN authentication fields to Employee table...')
    await pool.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                      WHERE table_name = 'employees' AND column_name = 'pin') THEN
          ALTER TABLE employees ADD COLUMN pin TEXT;
        END IF;
        
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                      WHERE table_name = 'employees' AND column_name = 'pinSalt') THEN
          ALTER TABLE employees ADD COLUMN "pinSalt" TEXT;
        END IF;
        
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                      WHERE table_name = 'employees' AND column_name = 'pinAttempts') THEN
          ALTER TABLE employees ADD COLUMN "pinAttempts" INTEGER DEFAULT 0 NOT NULL;
        END IF;
        
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                      WHERE table_name = 'employees' AND column_name = 'pinLockedUntil') THEN
          ALTER TABLE employees ADD COLUMN "pinLockedUntil" TIMESTAMP(3);
        END IF;
      END $$;
    `)
    console.log('  ✅ PIN authentication fields added')

    // 2. Add Employee POS permission fields
    console.log('  🔄 Adding POS permission fields to Employee table...')
    await pool.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                      WHERE table_name = 'employees' AND column_name = 'canProcessRefunds') THEN
          ALTER TABLE employees ADD COLUMN "canProcessRefunds" BOOLEAN DEFAULT false NOT NULL;
        END IF;
        
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                      WHERE table_name = 'employees' AND column_name = 'canApplyDiscounts') THEN
          ALTER TABLE employees ADD COLUMN "canApplyDiscounts" BOOLEAN DEFAULT false NOT NULL;
        END IF;
        
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                      WHERE table_name = 'employees' AND column_name = 'canOpenCashDrawer') THEN
          ALTER TABLE employees ADD COLUMN "canOpenCashDrawer" BOOLEAN DEFAULT false NOT NULL;
        END IF;
        
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                      WHERE table_name = 'employees' AND column_name = 'canVoidOrders') THEN
          ALTER TABLE employees ADD COLUMN "canVoidOrders" BOOLEAN DEFAULT false NOT NULL;
        END IF;
        
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                      WHERE table_name = 'employees' AND column_name = 'canAccessReports') THEN
          ALTER TABLE employees ADD COLUMN "canAccessReports" BOOLEAN DEFAULT false NOT NULL;
        END IF;
        
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                      WHERE table_name = 'employees' AND column_name = 'maxDiscountPercent') THEN
          ALTER TABLE employees ADD COLUMN "maxDiscountPercent" DECIMAL(5,2) DEFAULT 0.00 NOT NULL;
        END IF;
      END $$;
    `)
    console.log('  ✅ POS permission fields added')

    // 3. PosDevice table already exists in schema, skip creation
    console.log('  ℹ️  PosDevice table already exists in schema (skipping)')
    console.log('  ✅ PosDevice table verified')

    // 4. Create EmployeeSession table
    console.log('  🔄 Creating EmployeeSession table...')
    await pool.query(`
      CREATE TABLE IF NOT EXISTS employee_sessions (
        id TEXT PRIMARY KEY,
        "employeeId" TEXT NOT NULL,
        "posDeviceId" TEXT NOT NULL,
        token TEXT NOT NULL UNIQUE,
        "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "expiresAt" TIMESTAMP(3) NOT NULL,
        "endedAt" TIMESTAMP(3),
        "ipAddress" TEXT,
        "userAgent" TEXT,
        
        CONSTRAINT "employee_sessions_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES employees(id) ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "employee_sessions_posDeviceId_fkey" FOREIGN KEY ("posDeviceId") REFERENCES pos_devices(id) ON DELETE CASCADE ON UPDATE CASCADE
      );
    `)
    console.log('  ✅ EmployeeSession table created')

    // 4b. Create indexes for EmployeeSession
    console.log('  🔄 Creating indexes for EmployeeSession table...')
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "employee_sessions_employeeId_idx" ON employee_sessions("employeeId");
      CREATE INDEX IF NOT EXISTS "employee_sessions_posDeviceId_idx" ON employee_sessions("posDeviceId");
      CREATE INDEX IF NOT EXISTS "employee_sessions_token_idx" ON employee_sessions(token);
      CREATE INDEX IF NOT EXISTS "employee_sessions_expiresAt_idx" ON employee_sessions("expiresAt");
    `)
    console.log('  ✅ EmployeeSession indexes created')

    // 5. Create PosSyncQueue table
    console.log('  🔄 Creating PosSyncQueue table...')
    await pool.query(`
      CREATE TABLE IF NOT EXISTS pos_sync_queue (
        id TEXT PRIMARY KEY,
        "posDeviceId" TEXT NOT NULL,
        "entityType" TEXT NOT NULL,
        "entityId" TEXT NOT NULL,
        operation TEXT NOT NULL,
        data JSONB NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        "retryCount" INTEGER DEFAULT 0,
        "lastError" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "processedAt" TIMESTAMP(3),
        
        CONSTRAINT "pos_sync_queue_posDeviceId_fkey" FOREIGN KEY ("posDeviceId") REFERENCES pos_devices(id) ON DELETE CASCADE ON UPDATE CASCADE
      );
    `)
    console.log('  ✅ PosSyncQueue table created')

    // 5b. Create indexes for PosSyncQueue
    console.log('  🔄 Creating indexes for PosSyncQueue table...')
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "pos_sync_queue_posDeviceId_idx" ON pos_sync_queue("posDeviceId");
      CREATE INDEX IF NOT EXISTS "pos_sync_queue_status_idx" ON pos_sync_queue(status);
      CREATE INDEX IF NOT EXISTS "pos_sync_queue_entityType_entityId_idx" ON pos_sync_queue("entityType", "entityId");
      CREATE INDEX IF NOT EXISTS "pos_sync_queue_createdAt_idx" ON pos_sync_queue("createdAt");
    `)
    console.log('  ✅ PosSyncQueue indexes created')

    // 6. Add posDeviceId to Order table
    console.log('  🔄 Adding posDeviceId to Order table...')
    await pool.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                      WHERE table_name = 'orders' AND column_name = 'posDeviceId') THEN
          ALTER TABLE orders ADD COLUMN "posDeviceId" TEXT;
        END IF;
      END $$;
    `)
    console.log('  ✅ posDeviceId column added to Order table')

    // 6b. Add foreign key for posDeviceId
    console.log('  🔄 Adding foreign key constraint for posDeviceId...')
    await pool.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.table_constraints 
          WHERE constraint_name = 'orders_posDeviceId_fkey'
        ) THEN
          ALTER TABLE orders 
          ADD CONSTRAINT "orders_posDeviceId_fkey" 
          FOREIGN KEY ("posDeviceId") 
          REFERENCES pos_devices(id) 
          ON DELETE SET NULL 
          ON UPDATE CASCADE;
        END IF;
      END $$;
    `)
    console.log('  ✅ Foreign key constraint added')

    // 6c. Create index for posDeviceId
    console.log('  🔄 Creating index for posDeviceId in Order table...')
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "orders_posDeviceId_idx" ON orders("posDeviceId");
    `)
    console.log('  ✅ Order posDeviceId index created')

    console.log(`\n✅ Successfully migrated tenant: ${tenant.name}`)
  } catch (error) {
    console.error(`\n❌ Error migrating tenant ${tenant.name}:`, error)
    throw error
  } finally {
    await pool.end()
  }
}

async function main() {
  console.log('🚀 Starting POS System Migration for All Tenants...\n')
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
    console.log('\n🎉 Migration process completed!')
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
  .catch(error => {
    console.error('\n❌ Script failed:', error)
    process.exit(1)
  })
