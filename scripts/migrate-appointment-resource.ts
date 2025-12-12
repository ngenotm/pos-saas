/**
 * Migration Script: Move Resource from Appointment to AppointmentServiceItem
 * 
 * This script moves the resourceId field from appointments to appointment_service_items.
 * It's safe to run multiple times (uses conditional checks).
 * 
 * Usage:
 *   npx tsx scripts/migrate-appointment-resource.ts
 * 
 * What it does:
 * 1. Connects to main database
 * 2. Gets all tenants with their database URLs
 * 3. For each tenant:
 *    - Adds resource_id column to appointment_service_items
 *    - Copies resource_id from appointments to all their service items
 *    - Sets NOT NULL constraint on resource_id
 *    - Adds foreign key constraint
 *    - Creates index on resource_id
 *    - Drops resource_id column from appointments
 * 4. Reports success/failure for each tenant
 * 
 * Related:
 * - Schema: prisma/schema-tenant.prisma (Appointment, AppointmentServiceItem models)
 * - Documentation: APPOINTMENT_RESOURCE_MIGRATION.md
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
    // STEP 0: CHECK IF TABLE EXISTS
    // ====================================
    
    console.log('  🔄 Checking if appointment_service_items table exists...')
    
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT 1 
        FROM information_schema.tables 
        WHERE table_name = 'appointment_service_items'
      ) as exists
    `)
    
    if (!tableCheck.rows[0].exists) {
      console.log('  ℹ️  appointment_service_items table does not exist, skipping migration for this tenant')
      return
    }
    
    console.log('  ✅ Table exists, proceeding with migration')
    
    // ====================================
    // STEP 1: ADD RESOURCE_ID TO SERVICE ITEMS
    // ====================================
    
    console.log('  🔄 Adding resource_id column to appointment_service_items...')
    
    // Check if column exists first
    const columnCheck = await pool.query(`
      SELECT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'appointment_service_items' 
        AND column_name = 'resource_id'
      ) as exists
    `)
    
    if (!columnCheck.rows[0].exists) {
      await pool.query(`
        ALTER TABLE appointment_service_items ADD COLUMN resource_id TEXT
      `)
      console.log('  ✅ resource_id column added')
    } else {
      console.log('  ℹ️  resource_id column already exists')
    }

    // ====================================
    // STEP 2: COPY RESOURCE_ID FROM APPOINTMENTS
    // ====================================
    
    console.log('  🔄 Copying resource_id from appointments to service items...')
    
    // Check if appointments table has resource_id column
    const appointmentColumnCheck = await pool.query(`
      SELECT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'appointments' 
        AND column_name = 'resource_id'
      ) as exists
    `)
    
    if (appointmentColumnCheck.rows[0].exists) {
      const result = await pool.query(`
        UPDATE appointment_service_items asi
        SET resource_id = a.resource_id
        FROM appointments a
        WHERE asi.appointment_id = a.id
          AND asi.resource_id IS NULL
          AND a.resource_id IS NOT NULL
      `)
      
      console.log(`  ✅ Copied resource_id to ${result.rowCount} service item(s)`)
    } else {
      console.log('  ⚠️  appointments table does not have resource_id column, skipping copy step')
    }

    // ====================================
    // STEP 3: SET NOT NULL CONSTRAINT
    // ====================================
    
    console.log('  🔄 Setting resource_id as NOT NULL...')
    
    // Check if there are any NULL values first
    const nullCheck = await pool.query(`
      SELECT COUNT(*) as count 
      FROM appointment_service_items 
      WHERE resource_id IS NULL
    `)
    
    if (parseInt(nullCheck.rows[0].count) > 0) {
      console.log(`  ⚠️  Warning: ${nullCheck.rows[0].count} service items have NULL resource_id`)
      console.log('  Skipping NOT NULL constraint to prevent errors')
    } else {
      // Check if column is already NOT NULL
      const notNullCheck = await pool.query(`
        SELECT is_nullable 
        FROM information_schema.columns 
        WHERE table_name = 'appointment_service_items' 
        AND column_name = 'resource_id'
      `)
      
      if (notNullCheck.rows[0]?.is_nullable === 'YES') {
        await pool.query(`
          ALTER TABLE appointment_service_items 
          ALTER COLUMN resource_id SET NOT NULL
        `)
        console.log('  ✅ resource_id set as NOT NULL')
      } else {
        console.log('  ℹ️  resource_id already NOT NULL')
      }
    }

    // ====================================
    // STEP 4: ADD FOREIGN KEY CONSTRAINT
    // ====================================
    
    console.log('  🔄 Adding foreign key constraint...')
    
    // Check if constraint already exists
    const constraintCheck = await pool.query(`
      SELECT EXISTS (
        SELECT 1 
        FROM information_schema.table_constraints 
        WHERE constraint_name = 'appointment_service_items_resource_id_fkey'
        AND table_name = 'appointment_service_items'
      ) as exists
    `)
    
    if (!constraintCheck.rows[0].exists) {
      await pool.query(`
        ALTER TABLE appointment_service_items
        ADD CONSTRAINT appointment_service_items_resource_id_fkey
        FOREIGN KEY (resource_id) REFERENCES appointment_resources(id) ON DELETE CASCADE
      `)
      console.log('  ✅ Foreign key constraint added')
    } else {
      console.log('  ℹ️  Foreign key constraint already exists')
    }

    // ====================================
    // STEP 5: CREATE INDEX
    // ====================================
    
    console.log('  🔄 Creating index on resource_id...')
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS appointment_service_items_resource_id_idx 
      ON appointment_service_items(resource_id)
    `)
    
    console.log('  ✅ Index created')

    // ====================================
    // STEP 6: DROP RESOURCE_ID FROM APPOINTMENTS
    // ====================================
    
    console.log('  🔄 Dropping resource_id from appointments...')
    
    // Check if foreign key constraint exists
    const fkCheck = await pool.query(`
      SELECT EXISTS (
        SELECT 1 
        FROM information_schema.table_constraints 
        WHERE constraint_name = 'appointments_resource_id_fkey'
        AND table_name = 'appointments'
      ) as exists
    `)
    
    if (fkCheck.rows[0].exists) {
      await pool.query(`
        ALTER TABLE appointments DROP CONSTRAINT appointments_resource_id_fkey
      `)
      console.log('  ✅ Dropped foreign key constraint from appointments')
    }
    
    // Drop the index
    await pool.query(`
      DROP INDEX IF EXISTS appointments_resource_id_idx
    `)
    console.log('  ✅ Dropped index from appointments')
    
    // Check if column exists
    const colCheck = await pool.query(`
      SELECT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'appointments' 
        AND column_name = 'resource_id'
      ) as exists
    `)
    
    if (colCheck.rows[0].exists) {
      await pool.query(`
        ALTER TABLE appointments DROP COLUMN resource_id
      `)
      console.log('  ✅ Dropped resource_id column from appointments')
    } else {
      console.log('  ℹ️  resource_id column already removed from appointments')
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
  console.log('🚀 Starting Appointment Resource Migration for All Tenants...\n')
  console.log('=' .repeat(60))
  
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
      console.log('   1. Generate Prisma Client: npx prisma generate --schema=prisma/schema-tenant.prisma')
      console.log('   2. Update backend API routes to remove resourceId from appointments')
      console.log('   3. Update frontend components to handle resources per service item')
      console.log('   4. Test thoroughly with the checklist in APPOINTMENT_RESOURCE_MIGRATION.md')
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
