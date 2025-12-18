/**
 * RBAC Update Script: Add Sales Order Permissions to Existing Tenant Databases
 * 
 * This script adds the sales order module and assigns appropriate permissions to existing roles.
 * It's safe to run multiple times (uses ON CONFLICT DO NOTHING).
 * 
 * Usage:
 *   npx tsx scripts/seed-sales-order-rbac.ts
 * 
 * What it does:
 * 1. Connects to main database
 * 2. Gets all tenants with their database URLs
 * 3. For each tenant:
 *    - Creates 'sales-orders' module
 *    - Assigns permissions to each role based on their responsibilities
 * 4. Reports success/failure for each tenant
 * 
 * Role Permissions:
 * - Store Manager: Full access (read, write, delete, admin)
 * - Manager: Full access (read, write, delete)
 * - Sales Manager: Full access (read, write, delete) - NEW ROLE
 * - Inventory Manager: Read and write (for delivery/stock tracking)
 * - Accountant: Read and write (for invoice generation)
 * - Cashier: Read-only (view orders)
 * 
 * Related:
 * - Schema: prisma/schema-tenant.prisma (Module, Role, RoleModule models)
 * - Migration: scripts/migrate-sales-order-tables.ts
 * - Documentation: docs/SALES_ORDER_SIMPLIFIED.md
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

async function seedSalesOrderRBAC(databaseUrl: string, tenantName: string): Promise<void> {
  const pool = new Pool({
    connectionString: databaseUrl,
  })

  try {
    console.log(`  🔄 Seeding sales order RBAC for ${tenantName}...`)

    // ====================================
    // CREATE SALES ORDER MODULE
    // ====================================
    
    console.log('    📦 Creating sales-orders module...')
    
    await pool.query(`
      INSERT INTO modules (id, name, "displayName", description, "isActive", "createdAt", "updatedAt")
      VALUES 
        (gen_random_uuid()::text, 'sales-orders', 'Sales Orders', 'Manage customer sales orders, deliveries, and invoicing', true, NOW(), NOW())
      ON CONFLICT (name) DO NOTHING
    `)

    console.log('    ✅ Sales-orders module created/verified')

    // ====================================
    // STORE MANAGER - FULL ACCESS
    // ====================================
    
    console.log('    🔐 Assigning permissions to Store Manager...')
    
    await pool.query(`
      WITH store_manager_role AS (
        SELECT id FROM roles WHERE name = 'Store Manager' LIMIT 1
      ),
      sales_module AS (
        SELECT id FROM modules WHERE name = 'sales-orders' LIMIT 1
      )
      INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
      SELECT 
        gen_random_uuid()::text,
        store_manager_role.id,
        sales_module.id,
        true,  -- canRead
        true,  -- canWrite
        true,  -- canDelete
        true   -- canAdmin
      FROM store_manager_role, sales_module
      WHERE EXISTS (SELECT 1 FROM store_manager_role)
        AND EXISTS (SELECT 1 FROM sales_module)
        AND NOT EXISTS (
          SELECT 1 FROM role_modules rm
          WHERE rm."roleId" = (SELECT id FROM store_manager_role)
          AND rm."moduleId" = (SELECT id FROM sales_module)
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
      sales_module AS (
        SELECT id FROM modules WHERE name = 'sales-orders' LIMIT 1
      )
      INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
      SELECT 
        gen_random_uuid()::text,
        manager_role.id,
        sales_module.id,
        true,  -- canRead
        true,  -- canWrite
        true,  -- canDelete
        false  -- canAdmin
      FROM manager_role, sales_module
      WHERE EXISTS (SELECT 1 FROM manager_role)
        AND EXISTS (SELECT 1 FROM sales_module)
        AND NOT EXISTS (
          SELECT 1 FROM role_modules rm
          WHERE rm."roleId" = (SELECT id FROM manager_role)
          AND rm."moduleId" = (SELECT id FROM sales_module)
        )
      ON CONFLICT ("roleId", "moduleId") DO NOTHING
    `)

    // ====================================
    // SALES MANAGER - FULL OPERATIONAL ACCESS (if role exists)
    // ====================================
    
    console.log('    🔐 Assigning permissions to Sales Manager (if exists)...')
    
    await pool.query(`
      WITH sales_manager_role AS (
        SELECT id FROM roles WHERE name = 'Sales Manager' LIMIT 1
      ),
      sales_module AS (
        SELECT id FROM modules WHERE name = 'sales-orders' LIMIT 1
      )
      INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
      SELECT 
        gen_random_uuid()::text,
        sales_manager_role.id,
        sales_module.id,
        true,  -- canRead
        true,  -- canWrite
        true,  -- canDelete
        false  -- canAdmin
      FROM sales_manager_role, sales_module
      WHERE EXISTS (SELECT 1 FROM sales_manager_role)
        AND EXISTS (SELECT 1 FROM sales_module)
        AND NOT EXISTS (
          SELECT 1 FROM role_modules rm
          WHERE rm."roleId" = (SELECT id FROM sales_manager_role)
          AND rm."moduleId" = (SELECT id FROM sales_module)
        )
      ON CONFLICT ("roleId", "moduleId") DO NOTHING
    `)

    // ====================================
    // INVENTORY MANAGER - READ/WRITE (for delivery tracking)
    // ====================================
    
    console.log('    🔐 Assigning permissions to Inventory Manager...')
    
    await pool.query(`
      WITH inventory_role AS (
        SELECT id FROM roles WHERE name = 'Inventory Manager' LIMIT 1
      ),
      sales_module AS (
        SELECT id FROM modules WHERE name = 'sales-orders' LIMIT 1
      )
      INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
      SELECT 
        gen_random_uuid()::text,
        inventory_role.id,
        sales_module.id,
        true,  -- canRead
        true,  -- canWrite (can update delivery status)
        false, -- canDelete
        false  -- canAdmin
      FROM inventory_role, sales_module
      WHERE EXISTS (SELECT 1 FROM inventory_role)
        AND EXISTS (SELECT 1 FROM sales_module)
        AND NOT EXISTS (
          SELECT 1 FROM role_modules rm
          WHERE rm."roleId" = (SELECT id FROM inventory_role)
          AND rm."moduleId" = (SELECT id FROM sales_module)
        )
      ON CONFLICT ("roleId", "moduleId") DO NOTHING
    `)

    // ====================================
    // ACCOUNTANT - READ/WRITE (for invoice generation)
    // ====================================
    
    console.log('    🔐 Assigning permissions to Accountant...')
    
    await pool.query(`
      WITH accountant_role AS (
        SELECT id FROM roles WHERE name = 'Accountant' LIMIT 1
      ),
      sales_module AS (
        SELECT id FROM modules WHERE name = 'sales-orders' LIMIT 1
      )
      INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
      SELECT 
        gen_random_uuid()::text,
        accountant_role.id,
        sales_module.id,
        true,  -- canRead
        true,  -- canWrite (can generate invoices)
        false, -- canDelete
        false  -- canAdmin
      FROM accountant_role, sales_module
      WHERE EXISTS (SELECT 1 FROM accountant_role)
        AND EXISTS (SELECT 1 FROM sales_module)
        AND NOT EXISTS (
          SELECT 1 FROM role_modules rm
          WHERE rm."roleId" = (SELECT id FROM accountant_role)
          AND rm."moduleId" = (SELECT id FROM sales_module)
        )
      ON CONFLICT ("roleId", "moduleId") DO NOTHING
    `)

    // ====================================
    // CASHIER - READ-ONLY (view orders)
    // ====================================
    
    console.log('    🔐 Assigning permissions to Cashier...')
    
    await pool.query(`
      WITH cashier_role AS (
        SELECT id FROM roles WHERE name = 'Cashier' LIMIT 1
      ),
      sales_module AS (
        SELECT id FROM modules WHERE name = 'sales-orders' LIMIT 1
      )
      INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
      SELECT 
        gen_random_uuid()::text,
        cashier_role.id,
        sales_module.id,
        true,  -- canRead
        false, -- canWrite
        false, -- canDelete
        false  -- canAdmin
      FROM cashier_role, sales_module
      WHERE EXISTS (SELECT 1 FROM cashier_role)
        AND EXISTS (SELECT 1 FROM sales_module)
        AND NOT EXISTS (
          SELECT 1 FROM role_modules rm
          WHERE rm."roleId" = (SELECT id FROM cashier_role)
          AND rm."moduleId" = (SELECT id FROM sales_module)
        )
      ON CONFLICT ("roleId", "moduleId") DO NOTHING
    `)

    console.log('    ✅ Sales order RBAC permissions seeded successfully')
    
  } catch (error) {
    console.error(`    ❌ Error seeding sales order RBAC:`, error)
    throw error
  } finally {
    await pool.end()
  }
}

async function main() {
  console.log('🚀 Starting Sales Order RBAC Seeding for All Tenants...\n')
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
        await seedSalesOrderRBAC(tenant.databaseUrl, tenant.name)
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
    console.log('Store Manager:      Read ✅ | Write ✅ | Delete ✅ | Admin ✅')
    console.log('Manager:            Read ✅ | Write ✅ | Delete ✅ | Admin ❌')
    console.log('Sales Manager:      Read ✅ | Write ✅ | Delete ✅ | Admin ❌')
    console.log('Inventory Manager:  Read ✅ | Write ✅ | Delete ❌ | Admin ❌')
    console.log('Accountant:         Read ✅ | Write ✅ | Delete ❌ | Admin ❌')
    console.log('Cashier:            Read ✅ | Write ❌ | Delete ❌ | Admin ❌')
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
