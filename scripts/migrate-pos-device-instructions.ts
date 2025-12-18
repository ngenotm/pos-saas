/**
 * Migration Script: Add POS Device Instructions Table to Existing Tenant Databases
 * 
 * This script adds the new pos_device_instructions table to all existing tenant databases.
 * It's safe to run multiple times (uses CREATE TABLE IF NOT EXISTS).
 * 
 * Usage:
 *   npx tsx scripts/migrate-pos-device-instructions.ts
 * 
 * What it does:
 * 1. Connects to main database
 * 2. Gets all active tenants with their database URLs
 * 3. For each tenant:
 *    - Creates pos_device_instructions table
 *    - Creates indexes for performance
 *    - Adds foreign key constraint to pos_devices
 * 4. Reports success/failure for each tenant
 * 
 * Related:
 * - Schema: prisma/schema-tenant.prisma (PosDeviceInstruction model)
 * - Documentation: docs/POS_HEARTBEAT_INSTRUCTION_SYSTEM.md
 * - Migration SQL: prisma/migrations/add_pos_device_instructions.sql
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
    // CREATE POS_DEVICE_INSTRUCTIONS TABLE
    // ====================================
    
    console.log('  🔄 Creating pos_device_instructions table...')
    
    await pool.query(`
      CREATE TABLE IF NOT EXISTS "pos_device_instructions" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "deviceId" TEXT NOT NULL,
        "instructionType" TEXT NOT NULL,
        "priority" TEXT NOT NULL DEFAULT 'NORMAL',
        "status" TEXT NOT NULL DEFAULT 'PENDING',
        "payload" JSONB,
        "createdBy" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "acknowledgedAt" TIMESTAMP(3),
        "completedAt" TIMESTAMP(3),
        "failedAt" TIMESTAMP(3),
        "result" JSONB,
        "errorMessage" TEXT,
        "expiresAt" TIMESTAMP(3)
      )
    `)
    
    console.log('  ✅ pos_device_instructions table created')

    // ====================================
    // ADD FOREIGN KEY CONSTRAINT
    // ====================================
    
    console.log('  🔄 Adding foreign key constraint...')
    
    // Check if constraint already exists
    const constraintCheck = await pool.query(`
      SELECT constraint_name 
      FROM information_schema.table_constraints 
      WHERE table_name = 'pos_device_instructions' 
        AND constraint_name = 'pos_device_instructions_deviceId_fkey'
        AND constraint_type = 'FOREIGN KEY'
    `)
    
    if (constraintCheck.rows.length === 0) {
      await pool.query(`
        ALTER TABLE "pos_device_instructions"
        ADD CONSTRAINT "pos_device_instructions_deviceId_fkey" 
        FOREIGN KEY ("deviceId") REFERENCES "pos_devices"("id") 
        ON DELETE CASCADE ON UPDATE CASCADE
      `)
      console.log('  ✅ Foreign key constraint added')
    } else {
      console.log('  ℹ️  Foreign key constraint already exists')
    }

    // ====================================
    // CREATE INDEXES
    // ====================================
    
    console.log('  🔄 Creating indexes...')
    
    // Index 1: deviceId + status (for fetching pending instructions)
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "pos_device_instructions_deviceId_status_idx"
      ON "pos_device_instructions"("deviceId", "status")
    `)
    
    // Index 2: deviceId + createdAt (for history queries)
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "pos_device_instructions_deviceId_createdAt_idx"
      ON "pos_device_instructions"("deviceId", "createdAt")
    `)
    
    // Index 3: status + expiresAt (for expiry cleanup)
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "pos_device_instructions_status_expiresAt_idx"
      ON "pos_device_instructions"("status", "expiresAt")
    `)
    
    console.log('  ✅ Indexes created')

    // ====================================
    // ADD TABLE COMMENT
    // ====================================
    
    await pool.query(`
      COMMENT ON TABLE "pos_device_instructions" IS 'Remote instructions/commands sent to POS devices'
    `)
    
    console.log(`✅ Successfully migrated tenant: ${tenant.name}`)
    
  } catch (error: any) {
    console.error(`❌ Error migrating tenant ${tenant.name}:`, error.message)
    throw error
  } finally {
    await pool.end()
  }
}

async function main() {
  console.log('🚀 Starting POS Device Instructions Table Migration\n')
  console.log('=' .repeat(60))
  
  try {
    // Get all active tenants from main database
    console.log('📋 Fetching active tenants from main database...\n')
    
    const tenants = await mainPrisma.tenant.findMany({
      where: {
        status: {
          in: ['ACTIVE', 'TRIAL']
        }
      },
      select: {
        id: true,
        name: true,
        slug: true,
        databaseUrl: true,
      },
    }) as Tenant[]

    console.log(`Found ${tenants.length} active tenant(s)\n`)
    console.log('=' .repeat(60))

    if (tenants.length === 0) {
      console.log('⚠️  No active tenants found. Nothing to migrate.')
      return
    }

    // Migrate each tenant
    const results = {
      success: [] as string[],
      failed: [] as { tenant: string; error: string }[],
    }

    for (const tenant of tenants) {
      try {
        await migrateTenantDatabase(tenant)
        results.success.push(tenant.name)
      } catch (error: any) {
        results.failed.push({
          tenant: tenant.name,
          error: error.message,
        })
      }
    }

    // Print summary
    console.log('\n' + '='.repeat(60))
    console.log('📊 Migration Summary')
    console.log('='.repeat(60))
    console.log(`✅ Successful: ${results.success.length}`)
    console.log(`❌ Failed: ${results.failed.length}`)
    
    if (results.success.length > 0) {
      console.log('\n✅ Successfully migrated tenants:')
      results.success.forEach(name => console.log(`   - ${name}`))
    }
    
    if (results.failed.length > 0) {
      console.log('\n❌ Failed migrations:')
      results.failed.forEach(({ tenant, error }) => {
        console.log(`   - ${tenant}: ${error}`)
      })
    }
    
    console.log('\n' + '='.repeat(60))
    console.log('🎉 Migration process completed!')
    console.log('='.repeat(60))
    
    // Exit with appropriate code
    process.exit(results.failed.length > 0 ? 1 : 0)
    
  } catch (error: any) {
    console.error('\n❌ Fatal error during migration:', error.message)
    console.error(error.stack)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

// Run the migration
main()
