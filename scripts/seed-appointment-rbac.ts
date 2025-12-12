/**
 * RBAC Update Script: Add Appointment Permissions to Existing Tenant Databases
 * 
 * This script adds the appointments module and assigns appropriate permissions to existing roles.
 * It's safe to run multiple times (uses ON CONFLICT DO NOTHING).
 * 
 * Usage:
 *   npx tsx scripts/seed-appointment-rbac.ts
 * 
 * What it does:
 * 1. Connects to main database
 * 2. Gets all tenants with their database URLs
 * 3. For each tenant:
 *    - Creates 'appointments' module
 *    - Assigns permissions to each role based on their responsibilities
 * 4. Reports success/failure for each tenant
 * 
 * Role Permissions:
 * - Administrator: Full access (read, write, delete, admin)
 * - Store Manager: Full access (read, write, delete, admin)
 * - Manager: Full operational access (read, write, delete)
 * - Assistant Manager: Read and write (can manage bookings)
 * - Accountant: Read-only (view for financial reporting)
 * - Receptionist: Full operational access (main users)
 * - Cashier: Read and write (payment processing)
 * 
 * Related:
 * - Schema: prisma/schema-tenant.prisma (Module, Role, RoleModule models)
 * - Documentation: docs/APPOINTMENT_QUICK_REFERENCE.md
 * - Implementation: docs/APPOINTMENT_IMPLEMENTATION.md
 */

// Load environment variables FIRST
import './load-env'

import mainPrisma from '../lib/prisma-main'
import { Pool } from 'pg'

interface TenantInfo {
  id: string
  name: string
  databaseUrl: string
}

async function seedAppointmentRBAC(databaseUrl: string, tenantName: string): Promise<void> {
  const pool = new Pool({
    connectionString: databaseUrl,
  })

  try {
    console.log(`  🔄 Seeding appointment RBAC for ${tenantName}...`)

    // ====================================
    // CREATE APPOINTMENTS MODULE
    // ====================================
    
    console.log('    📦 Creating appointments module...')
    
    await pool.query(`
      INSERT INTO modules (id, name, "displayName", description, "isActive", "createdAt", "updatedAt")
      VALUES 
        (gen_random_uuid()::text, 'appointments', 'Appointments', 'Manage customer appointments, bookings, and scheduling', true, NOW(), NOW())
      ON CONFLICT (name) DO NOTHING
    `)

    console.log('    ✅ Appointments module created/verified')

    // ====================================
    // ADMINISTRATOR - FULL ACCESS
    // ====================================
    
    console.log('    🔐 Assigning permissions to Administrator...')
    
    await pool.query(`
      WITH admin_role AS (
        SELECT id FROM roles WHERE name = 'Administrator' LIMIT 1
      ),
      appointments_module AS (
        SELECT id FROM modules WHERE name = 'appointments' LIMIT 1
      )
      INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
      SELECT 
        gen_random_uuid()::text,
        admin_role.id,
        appointments_module.id,
        true,  -- canRead
        true,  -- canWrite
        true,  -- canDelete
        true   -- canAdmin (can configure settings)
      FROM admin_role, appointments_module
      WHERE EXISTS (SELECT 1 FROM admin_role)
        AND EXISTS (SELECT 1 FROM appointments_module)
        AND NOT EXISTS (
          SELECT 1 FROM role_modules rm
          WHERE rm."roleId" = (SELECT id FROM admin_role)
          AND rm."moduleId" = (SELECT id FROM appointments_module)
        )
      ON CONFLICT ("roleId", "moduleId") DO NOTHING
    `)

    // ====================================
    // STORE MANAGER - FULL ACCESS
    // ====================================
    
    console.log('    🔐 Assigning permissions to Store Manager...')
    
    await pool.query(`
      WITH store_manager_role AS (
        SELECT id FROM roles WHERE name = 'Store Manager' LIMIT 1
      ),
      appointments_module AS (
        SELECT id FROM modules WHERE name = 'appointments' LIMIT 1
      )
      INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
      SELECT 
        gen_random_uuid()::text,
        store_manager_role.id,
        appointments_module.id,
        true,  -- canRead
        true,  -- canWrite
        true,  -- canDelete
        true   -- canAdmin (can configure settings)
      FROM store_manager_role, appointments_module
      WHERE EXISTS (SELECT 1 FROM store_manager_role)
        AND EXISTS (SELECT 1 FROM appointments_module)
        AND NOT EXISTS (
          SELECT 1 FROM role_modules rm
          WHERE rm."roleId" = (SELECT id FROM store_manager_role)
          AND rm."moduleId" = (SELECT id FROM appointments_module)
        )
      ON CONFLICT ("roleId", "moduleId") DO NOTHING
    `)

    // ====================================
    // MANAGER - FULL OPERATIONAL ACCESS
    // ====================================
    
    console.log('    🔐 Assigning permissions to Manager...')
    
    await pool.query(`
      WITH manager_role AS (
        SELECT id FROM roles WHERE name = 'Manager' LIMIT 1
      ),
      appointments_module AS (
        SELECT id FROM modules WHERE name = 'appointments' LIMIT 1
      )
      INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
      SELECT 
        gen_random_uuid()::text,
        manager_role.id,
        appointments_module.id,
        true,  -- canRead
        true,  -- canWrite
        true,  -- canDelete
        false  -- canAdmin
      FROM manager_role, appointments_module
      WHERE EXISTS (SELECT 1 FROM manager_role)
        AND EXISTS (SELECT 1 FROM appointments_module)
        AND NOT EXISTS (
          SELECT 1 FROM role_modules rm
          WHERE rm."roleId" = (SELECT id FROM manager_role)
          AND rm."moduleId" = (SELECT id FROM appointments_module)
        )
      ON CONFLICT ("roleId", "moduleId") DO NOTHING
    `)

    // ====================================
    // ASSISTANT MANAGER - READ/WRITE ACCESS
    // ====================================
    
    console.log('    🔐 Assigning permissions to Assistant Manager...')
    
    await pool.query(`
      WITH assistant_role AS (
        SELECT id FROM roles WHERE name = 'Assistant Manager' LIMIT 1
      ),
      appointments_module AS (
        SELECT id FROM modules WHERE name = 'appointments' LIMIT 1
      )
      INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
      SELECT 
        gen_random_uuid()::text,
        assistant_role.id,
        appointments_module.id,
        true,  -- canRead
        true,  -- canWrite (can manage bookings)
        false, -- canDelete
        false  -- canAdmin
      FROM assistant_role, appointments_module
      WHERE EXISTS (SELECT 1 FROM assistant_role)
        AND EXISTS (SELECT 1 FROM appointments_module)
        AND NOT EXISTS (
          SELECT 1 FROM role_modules rm
          WHERE rm."roleId" = (SELECT id FROM assistant_role)
          AND rm."moduleId" = (SELECT id FROM appointments_module)
        )
      ON CONFLICT ("roleId", "moduleId") DO NOTHING
    `)

    // ====================================
    // RECEPTIONIST - FULL OPERATIONAL ACCESS (if role exists)
    // ====================================
    
    console.log('    🔐 Assigning permissions to Receptionist (if exists)...')
    
    await pool.query(`
      WITH receptionist_role AS (
        SELECT id FROM roles WHERE name = 'Receptionist' LIMIT 1
      ),
      appointments_module AS (
        SELECT id FROM modules WHERE name = 'appointments' LIMIT 1
      )
      INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
      SELECT 
        gen_random_uuid()::text,
        receptionist_role.id,
        appointments_module.id,
        true,  -- canRead
        true,  -- canWrite
        true,  -- canDelete (can cancel appointments)
        false  -- canAdmin
      FROM receptionist_role, appointments_module
      WHERE EXISTS (SELECT 1 FROM receptionist_role)
        AND EXISTS (SELECT 1 FROM appointments_module)
        AND NOT EXISTS (
          SELECT 1 FROM role_modules rm
          WHERE rm."roleId" = (SELECT id FROM receptionist_role)
          AND rm."moduleId" = (SELECT id FROM appointments_module)
        )
      ON CONFLICT ("roleId", "moduleId") DO NOTHING
    `)

    // ====================================
    // ACCOUNTANT - READ-ONLY (for financial reporting)
    // ====================================
    
    console.log('    🔐 Assigning permissions to Accountant...')
    
    await pool.query(`
      WITH accountant_role AS (
        SELECT id FROM roles WHERE name = 'Accountant' LIMIT 1
      ),
      appointments_module AS (
        SELECT id FROM modules WHERE name = 'appointments' LIMIT 1
      )
      INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
      SELECT 
        gen_random_uuid()::text,
        accountant_role.id,
        appointments_module.id,
        true,  -- canRead (view for reporting)
        false, -- canWrite
        false, -- canDelete
        false  -- canAdmin
      FROM accountant_role, appointments_module
      WHERE EXISTS (SELECT 1 FROM accountant_role)
        AND EXISTS (SELECT 1 FROM appointments_module)
        AND NOT EXISTS (
          SELECT 1 FROM role_modules rm
          WHERE rm."roleId" = (SELECT id FROM accountant_role)
          AND rm."moduleId" = (SELECT id FROM appointments_module)
        )
      ON CONFLICT ("roleId", "moduleId") DO NOTHING
    `)

    // ====================================
    // CASHIER - READ/WRITE (for payment processing)
    // ====================================
    
    console.log('    🔐 Assigning permissions to Cashier...')
    
    await pool.query(`
      WITH cashier_role AS (
        SELECT id FROM roles WHERE name = 'Cashier' LIMIT 1
      ),
      appointments_module AS (
        SELECT id FROM modules WHERE name = 'appointments' LIMIT 1
      )
      INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
      SELECT 
        gen_random_uuid()::text,
        cashier_role.id,
        appointments_module.id,
        true,  -- canRead
        true,  -- canWrite (can update payment status)
        false, -- canDelete
        false  -- canAdmin
      FROM cashier_role, appointments_module
      WHERE EXISTS (SELECT 1 FROM cashier_role)
        AND EXISTS (SELECT 1 FROM appointments_module)
        AND NOT EXISTS (
          SELECT 1 FROM role_modules rm
          WHERE rm."roleId" = (SELECT id FROM cashier_role)
          AND rm."moduleId" = (SELECT id FROM appointments_module)
        )
      ON CONFLICT ("roleId", "moduleId") DO NOTHING
    `)

    // ====================================
    // STAFF - READ/WRITE (if role exists - for service providers)
    // ====================================
    
    console.log('    🔐 Assigning permissions to Staff (if exists)...')
    
    await pool.query(`
      WITH staff_role AS (
        SELECT id FROM roles WHERE name = 'Staff' LIMIT 1
      ),
      appointments_module AS (
        SELECT id FROM modules WHERE name = 'appointments' LIMIT 1
      )
      INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
      SELECT 
        gen_random_uuid()::text,
        staff_role.id,
        appointments_module.id,
        true,  -- canRead (view their schedule)
        true,  -- canWrite (can update appointment status)
        false, -- canDelete
        false  -- canAdmin
      FROM staff_role, appointments_module
      WHERE EXISTS (SELECT 1 FROM staff_role)
        AND EXISTS (SELECT 1 FROM appointments_module)
        AND NOT EXISTS (
          SELECT 1 FROM role_modules rm
          WHERE rm."roleId" = (SELECT id FROM staff_role)
          AND rm."moduleId" = (SELECT id FROM appointments_module)
        )
      ON CONFLICT ("roleId", "moduleId") DO NOTHING
    `)

    console.log('    ✅ Appointment RBAC permissions seeded successfully')
    
  } catch (error) {
    console.error(`    ❌ Error seeding appointment RBAC:`, error)
    throw error
  } finally {
    await pool.end()
  }
}

async function main() {
  console.log('🚀 Starting Appointment RBAC Seeding for All Tenants...\n')
  console.log('=' .repeat(60))
  
  try {
    // Get all tenants from main database
    const tenants = await mainPrisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        databaseUrl: true,
      },
    })

    console.log(`\n📊 Found ${tenants.length} tenant(s) to seed\n`)

    if (tenants.length === 0) {
      console.log('⚠️  No tenants found. Exiting.')
      return
    }

    let successCount = 0
    let failCount = 0
    const failedTenants: string[] = []

    // Seed each tenant database
    for (const tenant of tenants) {
      console.log(`\n📦 Processing tenant: ${tenant.name}`)
      try {
        await seedAppointmentRBAC(tenant.databaseUrl, tenant.name)
        successCount++
        console.log(`  ✅ Successfully seeded ${tenant.name}`)
      } catch (error) {
        failCount++
        failedTenants.push(tenant.name)
        console.error(`  ❌ Failed to seed ${tenant.name}:`, error)
        // Continue with next tenant instead of stopping
      }
    }

    // Print summary
    console.log('\n' + '='.repeat(60))
    console.log('\n📋 RBAC SEEDING SUMMARY')
    console.log('='.repeat(60))
    console.log(`✅ Successful: ${successCount}`)
    console.log(`❌ Failed: ${failCount}`)
    
    if (failedTenants.length > 0) {
      console.log('\n❌ Failed tenants:')
      failedTenants.forEach(name => console.log(`   - ${name}`))
    }
    
    console.log('\n' + '='.repeat(60))
    console.log('\n🎉 RBAC seeding process completed!')
    
    // Show permission summary
    console.log('\n📋 PERMISSION SUMMARY')
    console.log('='.repeat(60))
    console.log('Administrator:      Read ✅ | Write ✅ | Delete ✅ | Admin ✅')
    console.log('Store Manager:      Read ✅ | Write ✅ | Delete ✅ | Admin ✅')
    console.log('Manager:            Read ✅ | Write ✅ | Delete ✅ | Admin ❌')
    console.log('Assistant Manager:  Read ✅ | Write ✅ | Delete ❌ | Admin ❌')
    console.log('Receptionist:       Read ✅ | Write ✅ | Delete ✅ | Admin ❌')
    console.log('Accountant:         Read ✅ | Write ❌ | Delete ❌ | Admin ❌')
    console.log('Cashier:            Read ✅ | Write ✅ | Delete ❌ | Admin ❌')
    console.log('Staff:              Read ✅ | Write ✅ | Delete ❌ | Admin ❌')
    console.log('='.repeat(60))
    
  } catch (error) {
    console.error('\n❌ Fatal error during RBAC seeding:', error)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

// Run the seeding
main()
  .then(() => {
    console.log('\n✅ Script finished successfully')
    process.exit(0)
  })
  .catch((error) => {
    console.error('\n❌ Script failed:', error)
    process.exit(1)
  })
