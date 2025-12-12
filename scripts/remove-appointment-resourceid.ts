/**
 * Migration Script: Remove obsolete resourceId column from appointments table
 * 
 * The resourceId was moved to appointment_service_items table,
 * but the old column still exists in the database causing NULL constraint violations.
 * 
 * Usage:
 *   npx tsx scripts/remove-appointment-resourceid.ts
 * 
 * What it does:
 * 1. Connects to main database
 * 2. Gets all tenants with their database URLs
 * 3. For each tenant:
 *    - Checks if resourceId column exists in appointments table
 *    - Removes the column if found
 * 4. Reports success/failure for each tenant
 * 
 * Related:
 * - Schema: prisma/schema-tenant.prisma (Appointment model)
 * - Documentation: docs/APPOINTMENT_RESOURCEID_REMOVAL.md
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
  console.log(`\n📦 Processing tenant: ${tenant.name} (${tenant.slug})`)
  
  const pool = new Pool({ connectionString: tenant.databaseUrl })
  
  try {
    // Check if resourceId column exists
    console.log('  🔍 Checking for resourceId column...')
    const checkColumnQuery = `
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'appointments' 
      AND column_name = 'resourceId';
    `
    const checkResult = await pool.query(checkColumnQuery)

    if (checkResult.rows.length > 0) {
      console.log('  🔄 Found resourceId column, removing...')
      
      // Drop the column
      const dropColumnQuery = `
        ALTER TABLE appointments 
        DROP COLUMN IF EXISTS "resourceId";
      `
      await pool.query(dropColumnQuery)
      
      console.log('  ✅ Successfully removed resourceId column')
    } else {
      console.log('  ✓ Column resourceId does not exist (already clean)')
    }

    await pool.end()
  } catch (error) {
    await pool.end()
    throw error
  }
}

async function main() {
  console.log('🚀 Starting migration to remove resourceId from appointments table...\n')
  
  try {
    // Get all tenants from main database
    const tenants = await mainPrisma.tenant.findMany({
      where: { 
        status: {
          notIn: ['SUSPENDED', 'CANCELLED']
        }
      },
      select: {
        id: true,
        name: true,
        slug: true,
        databaseUrl: true,
      },
    })

    console.log(`Found ${tenants.length} active tenant(s)\n`)
    console.log('='.repeat(60))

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
        console.error(`  ❌ Failed to process ${tenant.name}:`, error)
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
  .catch((error) => {
    console.error('\n❌ Script failed:', error)
    process.exit(1)
  })
