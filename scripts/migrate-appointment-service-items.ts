/**
 * Migration Script: Add AppointmentServiceItem table to existing tenants
 * Creates junction table for multiple services per appointment and migrates existing data
 * 
 * Usage:
 *   npx tsx scripts/migrate-appointment-service-items.ts
 * 
 * What it does:
 * 1. Connects to main database
 * 2. Gets all active tenants with their database URLs
 * 3. For each tenant:
 *    - Creates appointment_service_items table
 *    - Creates indexes for performance
 *    - Migrates existing single-service appointments to service items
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
    // Create appointment_service_items table
    console.log('  🔄 Creating appointment_service_items table...')
    await pool.query(`
      CREATE TABLE IF NOT EXISTS appointment_service_items (
        id TEXT PRIMARY KEY,
        appointment_id TEXT NOT NULL,
        service_id TEXT NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 1,
        unit_price DECIMAL(10,2) NOT NULL,
        total_price DECIMAL(10,2) NOT NULL,
        duration INTEGER NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_appointment FOREIGN KEY (appointment_id) 
          REFERENCES appointments(id) ON DELETE CASCADE,
        CONSTRAINT fk_service FOREIGN KEY (service_id) 
          REFERENCES appointment_services(id) ON DELETE CASCADE
      );
    `)

    // Create indexes
    console.log('  🔄 Creating indexes...')
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_appointment_service_items_appointment 
      ON appointment_service_items(appointment_id);
    `)
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_appointment_service_items_service 
      ON appointment_service_items(service_id);
    `)

    // Check if appointments table exists
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_name = 'appointments'
      ) as table_exists;
    `)
    
    if (!tableCheck.rows[0].table_exists) {
      console.log('  ℹ️  Appointments table does not exist - skipping migration')
      console.log(`  ✅ Tenant does not use appointments module`)
      return
    }

    // Check if appointment_services table exists
    const servicesTableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_name = 'appointment_services'
      ) as table_exists;
    `)
    
    if (!servicesTableCheck.rows[0].table_exists) {
      console.log('  ℹ️  Appointment services table does not exist - skipping migration')
      console.log(`  ✅ Tenant does not use appointments module`)
      return
    }

    // Check if appointments table has data
    const checkResult = await pool.query(`
      SELECT COUNT(*) as count FROM appointments;
    `)
    const appointmentCount = parseInt(checkResult.rows[0].count)

    if (appointmentCount === 0) {
      console.log('  ℹ️  No appointments found - skipping data migration')
    } else {
      // Check if appointments table has service_id column
      const columnCheck = await pool.query(`
        SELECT EXISTS (
          SELECT FROM information_schema.columns 
          WHERE table_name = 'appointments' AND column_name = 'service_id'
        ) as column_exists;
      `)
      
      if (!columnCheck.rows[0].column_exists) {
        console.log('  ℹ️  Appointments table missing service_id column - skipping data migration')
        console.log('  ℹ️  This tenant may have old appointment schema')
      } else {
        // Migrate existing appointments
        console.log('  🔄 Migrating existing appointments...')
        const result = await pool.query(`
          INSERT INTO appointment_service_items 
            (id, appointment_id, service_id, quantity, unit_price, total_price, duration, created_at, updated_at)
          SELECT 
            'asi_' || substr(md5(random()::text), 1, 24) as id,
            a.id as appointment_id,
            a.service_id,
            1 as quantity,
            a.price as unit_price,
            a.price as total_price,
            s.duration,
            a.created_at,
            a.updated_at
          FROM appointments a
          JOIN appointment_services s ON a.service_id = s.id
          WHERE NOT EXISTS (
            SELECT 1 FROM appointment_service_items asi 
            WHERE asi.appointment_id = a.id AND asi.service_id = a.service_id
          );
        `)

        console.log(`  ✅ Migrated ${result.rowCount} appointment(s)`)
      }
    }

    console.log(`  ✅ Successfully migrated tenant: ${tenant.name}`)
  } catch (error) {
    console.error(`  ❌ Error during migration:`)
    if (error instanceof Error) {
      console.error(`     ${error.message}`)
    } else {
      console.error(`     ${error}`)
    }
    throw error
  } finally {
    await pool.end()
  }
}

async function migrateAllTenants() {
  console.log('========================================')
  console.log('Appointment Service Items Migration')
  console.log('========================================\n')
  
  console.log('This will add the following to all tenant databases:')
  console.log('  - appointment_service_items table')
  console.log('  - Indexes for performance')
  console.log('  - Migrate existing appointments to service items\n')
  console.log('========================================\n')
  
  try {
    // Get all active tenants
    console.log('📋 Fetching active tenants...')
    const tenants = await mainPrisma.tenant.findMany({
      where: { status: 'ACTIVE' },
      select: {
        id: true,
        name: true,
        slug: true,
        databaseUrl: true,
      },
      orderBy: { name: 'asc' },
    })

    console.log(`Found ${tenants.length} active tenant(s)\n`)

    if (tenants.length === 0) {
      console.log('No active tenants found. Exiting.\n')
      return
    }

    let successCount = 0
    let failCount = 0

    for (const tenant of tenants) {
      try {
        await migrateTenantDatabase({
          id: tenant.id,
          name: tenant.name,
          slug: tenant.slug,
          databaseUrl: tenant.databaseUrl,
        })
        successCount++
      } catch (error) {
        console.error(`Failed to migrate tenant: ${tenant.name}`)
        failCount++
      }
    }

    // Summary
    console.log('\n========================================')
    console.log('Migration Summary')
    console.log('========================================')
    console.log(`  Total tenants: ${tenants.length}`)
    console.log(`  ✅ Successful: ${successCount}`)
    console.log(`  ❌ Failed: ${failCount}`)
    console.log('========================================\n')

    if (failCount === 0) {
      console.log('✅ All migrations completed successfully!\n')
      console.log('Next steps:')
      console.log('  1. Prisma client is already generated')
      console.log('  2. Restart your development server')
      console.log('  3. Update your UI forms to support multiple services\n')
    } else {
      console.log('❌ Some migrations failed. Please check the errors above.\n')
      process.exit(1)
    }
  } catch (error) {
    console.error('Fatal error:', error)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

// Run migration
console.log('Starting migration...\n')
migrateAllTenants()
  .then(() => {
    console.log('Migration script completed successfully.')
    process.exit(0)
  })
  .catch((error) => {
    console.error('Migration script failed:', error)
    process.exit(1)
  })
