/**
 * RBAC Update Script: Add Project Management Permissions to Existing Tenant Databases
 * 
 * This script adds the project management module and assigns appropriate permissions to existing roles.
 * It's safe to run multiple times (uses ON CONFLICT DO NOTHING).
 * 
 * Usage:
 *   npx tsx scripts/seed-project-rbac.ts
 * 
 * What it does:
 * 1. Connects to main database
 * 2. Gets all tenants with their database URLs
 * 3. For each tenant:
 *    - Creates 'project_management' module
 *    - Assigns permissions to each role based on their responsibilities
 * 4. Reports success/failure for each tenant
 * 
 * Role Permissions:
 * - Store Manager: Full access (read, write, delete, admin)
 * - Manager: Full access (read, write, delete)
 * - Project Manager: Full access (read, write, delete) - if exists
 * - Employee: Read and write (for timesheets and tasks)
 * - Accountant: Read-only (for reporting and billing)
 * - Cashier: No access (not relevant)
 * 
 * Related:
 * - Schema: prisma/schema-tenant.prisma (Module, Role, RoleModule models)
 * - Migration: scripts/migrate-project-module.ts
 * - Documentation: PROJECT_MODULE_README.md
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

async function seedProjectRBAC(databaseUrl: string, tenantName: string): Promise<void> {
  const pool = new Pool({ connectionString: databaseUrl })

  try {
    console.log(`  🔄 Seeding project management RBAC for ${tenantName}...`)

    // ====================================
    // CREATE PROJECT MANAGEMENT MODULE
    // ====================================
    
    console.log('    📦 Creating project_management module...')
    
    await pool.query(`
      INSERT INTO modules (id, name, "displayName", description, category, "isActive", "sortOrder", "createdAt", "updatedAt")
      VALUES 
        (gen_random_uuid()::text, 'project_management', 'Project Management', 'Manage projects, tasks, and timesheets', 'management', true, 40, NOW(), NOW())
      ON CONFLICT (name) DO NOTHING
    `)

    console.log('    ✅ Project Management module created/verified')

    // ====================================
    // STORE MANAGER - FULL ACCESS
    // ====================================
    
    console.log('    🔐 Assigning permissions to Store Manager...')
    
    await pool.query(`
      WITH store_manager_role AS (
        SELECT id FROM roles WHERE name = 'Store Manager' LIMIT 1
      ),
      project_module AS (
        SELECT id FROM modules WHERE name = 'project_management' LIMIT 1
      )
      INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
      SELECT 
        gen_random_uuid()::text,
        store_manager_role.id,
        project_module.id,
        true,  -- canRead
        true,  -- canWrite
        true,  -- canDelete
        true   -- canAdmin
      FROM store_manager_role, project_module
      WHERE EXISTS (SELECT 1 FROM store_manager_role)
        AND EXISTS (SELECT 1 FROM project_module)
        AND NOT EXISTS (
          SELECT 1 FROM role_modules rm
          WHERE rm."roleId" = (SELECT id FROM store_manager_role)
          AND rm."moduleId" = (SELECT id FROM project_module)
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
      project_module AS (
        SELECT id FROM modules WHERE name = 'project_management' LIMIT 1
      )
      INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
      SELECT 
        gen_random_uuid()::text,
        manager_role.id,
        project_module.id,
        true,  -- canRead
        true,  -- canWrite
        true,  -- canDelete
        false  -- canAdmin
      FROM manager_role, project_module
      WHERE EXISTS (SELECT 1 FROM manager_role)
        AND EXISTS (SELECT 1 FROM project_module)
        AND NOT EXISTS (
          SELECT 1 FROM role_modules rm
          WHERE rm."roleId" = (SELECT id FROM manager_role)
          AND rm."moduleId" = (SELECT id FROM project_module)
        )
      ON CONFLICT ("roleId", "moduleId") DO NOTHING
    `)

    // ====================================
    // PROJECT MANAGER - FULL OPERATIONAL ACCESS (if role exists)
    // ====================================
    
    console.log('    � Assigning permissions to Project Manager (if exists)...')
    
    await pool.query(`
      WITH project_manager_role AS (
        SELECT id FROM roles WHERE name = 'Project Manager' LIMIT 1
      ),
      project_module AS (
        SELECT id FROM modules WHERE name = 'project_management' LIMIT 1
      )
      INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
      SELECT 
        gen_random_uuid()::text,
        project_manager_role.id,
        project_module.id,
        true,  -- canRead
        true,  -- canWrite
        true,  -- canDelete
        false  -- canAdmin
      FROM project_manager_role, project_module
      WHERE EXISTS (SELECT 1 FROM project_manager_role)
        AND EXISTS (SELECT 1 FROM project_module)
        AND NOT EXISTS (
          SELECT 1 FROM role_modules rm
          WHERE rm."roleId" = (SELECT id FROM project_manager_role)
          AND rm."moduleId" = (SELECT id FROM project_module)
        )
      ON CONFLICT ("roleId", "moduleId") DO NOTHING
    `)

    // ====================================
    // ACCOUNTANT - READ-ONLY (for reporting/billing)
    // ====================================
    
    console.log('    🔐 Assigning permissions to Accountant...')
    
    await pool.query(`
      WITH accountant_role AS (
        SELECT id FROM roles WHERE name = 'Accountant' LIMIT 1
      ),
      project_module AS (
        SELECT id FROM modules WHERE name = 'project_management' LIMIT 1
      )
      INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
      SELECT 
        gen_random_uuid()::text,
        accountant_role.id,
        project_module.id,
        true,  -- canRead
        false, -- canWrite
        false, -- canDelete
        false  -- canAdmin
      FROM accountant_role, project_module
      WHERE EXISTS (SELECT 1 FROM accountant_role)
        AND EXISTS (SELECT 1 FROM project_module)
        AND NOT EXISTS (
          SELECT 1 FROM role_modules rm
          WHERE rm."roleId" = (SELECT id FROM accountant_role)
          AND rm."moduleId" = (SELECT id FROM project_module)
        )
      ON CONFLICT ("roleId", "moduleId") DO NOTHING
    `)

    // ====================================
    // EMPLOYEE - READ AND WRITE (for timesheets and assigned tasks)
    // ====================================
    
    console.log('    � Assigning permissions to Employee (if exists)...')
    
    await pool.query(`
      WITH employee_role AS (
        SELECT id FROM roles WHERE name = 'Employee' LIMIT 1
      ),
      project_module AS (
        SELECT id FROM modules WHERE name = 'project_management' LIMIT 1
      )
      INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
      SELECT 
        gen_random_uuid()::text,
        employee_role.id,
        project_module.id,
        true,  -- canRead
        true,  -- canWrite (for own timesheets)
        false, -- canDelete
        false  -- canAdmin
      FROM employee_role, project_module
      WHERE EXISTS (SELECT 1 FROM employee_role)
        AND EXISTS (SELECT 1 FROM project_module)
        AND NOT EXISTS (
          SELECT 1 FROM role_modules rm
          WHERE rm."roleId" = (SELECT id FROM employee_role)
          AND rm."moduleId" = (SELECT id FROM project_module)
        )
      ON CONFLICT ("roleId", "moduleId") DO NOTHING
    `)

    console.log(`    ✅ RBAC permissions assigned successfully`)
    console.log(`\n  ✅ Successfully seeded RBAC for tenant: ${tenantName}`)
    
  } catch (error) {
    console.error(`\n  ❌ Error seeding RBAC for tenant ${tenantName}:`, error)
    throw error
  } finally {
    await pool.end()
  }
}

async function main() {
  console.log('========================================')
  console.log('Project Management RBAC Seeding')
  console.log('========================================\n')

  console.log('Module-based permissions will be assigned to:')
  console.log('  - Store Manager: Full access (read, write, delete, admin)')
  console.log('  - Manager: Full operational access (read, write, delete)')
  console.log('  - Project Manager: Full operational access (if role exists)')
  console.log('  - Accountant: Read-only access')
  console.log('  - Employee: Read and write access (for timesheets)')
  console.log('')

  try {
    // Fetch all tenants from main database
    console.log('📋 Fetching all tenants...\n')
    
    const tenants = await mainPrisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        databaseUrl: true,
      },
    })

    console.log(`Found ${tenants.length} tenant(s)\n`)

    if (tenants.length === 0) {
      console.log('⚠️  No tenants found. Nothing to seed.')
      return
    }

    // Seed RBAC for each tenant
    let successCount = 0
    let errorCount = 0

    for (const tenant of tenants) {
      try {
        await seedProjectRBAC(tenant.databaseUrl, tenant.name)
        successCount++
      } catch (error) {
        errorCount++
        console.error(`Failed to seed RBAC for tenant ${tenant.name}`)
      }
    }

    // Summary
    console.log('\n========================================')
    console.log('RBAC Seeding Summary')
    console.log('========================================')
    console.log(`✅ Successful: ${successCount}`)
    console.log(`❌ Failed: ${errorCount}`)
    console.log('========================================\n')

    if (errorCount > 0) {
      console.log('⚠️  Some tenants failed to seed. Please check the errors above.')
      process.exit(1)
    } else {
      console.log('🎉 All tenants seeded successfully!')
      console.log('\nNext steps:')
      console.log('  1. Go to /dashboard/roles in your application')
      console.log('  2. Module permissions have been automatically assigned to roles')
      console.log('  3. Adjust role permissions as needed in /dashboard/roles')
      console.log('  4. Start using the project management module!')
    }

  } catch (error) {
    console.error('❌ RBAC seeding failed:', error)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

main()
