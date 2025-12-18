/**
 * Migration Script: Add Project History Table to Existing Tenant Databases
 * 
 * This script adds the project_history table to all existing tenant databases
 * for tracking audit trail of project changes.
 * 
 * It's safe to run multiple times (uses CREATE TABLE IF NOT EXISTS).
 * 
 * Usage:
 *   npx tsx scripts/migrate-project-history.ts
 * 
 * What it does:
 * 1. Connects to main database
 * 2. Gets all active tenants with their database URLs
 * 3. For each tenant:
 *    - Creates project_history table
 *    - Creates foreign key constraints
 *    - Creates indexes for performance
 *    - Adds table and column comments
 * 4. Reports success/failure for each tenant
 * 
 * Related:
 * - Schema: prisma/schema-tenant.prisma (ProjectHistory model)
 * - Documentation: PROJECT_HISTORY_FEATURE.md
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
    // CREATE PROJECT_HISTORY TABLE
    // ====================================
    
    console.log('  🔄 Creating project_history table...')
    
    await pool.query(`
      CREATE TABLE IF NOT EXISTS project_history (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        employee_id TEXT,
        action TEXT NOT NULL,
        field TEXT,
        old_value TEXT,
        new_value TEXT,
        reason TEXT,
        created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_project_history_project 
          FOREIGN KEY (project_id) 
          REFERENCES projects(id) 
          ON DELETE CASCADE,
        CONSTRAINT fk_project_history_employee 
          FOREIGN KEY (employee_id) 
          REFERENCES employees(id) 
          ON DELETE SET NULL
      );
    `)

    console.log('  ✅ project_history table created')

    // ====================================
    // CREATE INDEXES
    // ====================================
    
    console.log('  🔄 Creating indexes...')
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_project_history_project_id 
        ON project_history(project_id);
    `)
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_project_history_employee_id 
        ON project_history(employee_id);
    `)
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_project_history_created_at 
        ON project_history(created_at);
    `)

    console.log('  ✅ Indexes created')

    // ====================================
    // ADD COMMENTS
    // ====================================
    
    console.log('  🔄 Adding table comments...')
    
    await pool.query(`
      COMMENT ON TABLE project_history 
        IS 'Audit trail for project changes including status transitions';
    `)
    
    await pool.query(`
      COMMENT ON COLUMN project_history.action 
        IS 'Action type: STATUS_CHANGED, PRIORITY_CHANGED, ARCHIVED, UNARCHIVED, UPDATED, CREATED';
    `)
    
    await pool.query(`
      COMMENT ON COLUMN project_history.field 
        IS 'Field that was changed (e.g., status, priority, budget)';
    `)
    
    await pool.query(`
      COMMENT ON COLUMN project_history.old_value 
        IS 'Previous value before change';
    `)
    
    await pool.query(`
      COMMENT ON COLUMN project_history.new_value 
        IS 'New value after change';
    `)
    
    await pool.query(`
      COMMENT ON COLUMN project_history.reason 
        IS 'Optional reason provided by user for the change';
    `)

    console.log('  ✅ Comments added')
    
    console.log(`  ✅ Successfully migrated ${tenant.name}`)
    
  } catch (error) {
    console.error(`  ❌ Error migrating ${tenant.name}:`, error)
    throw error
  } finally {
    await pool.end()
  }
}

async function main() {
  console.log('\n========================================')
  console.log('🚀 Project History Migration Starting')
  console.log('========================================\n')

  try {
    // Fetch all active tenants
    console.log('📋 Fetching active tenants...')
    const tenants = await mainPrisma.tenant.findMany({
      where: { status: 'ACTIVE' },
      include: {
        databaseServer: true,
      },
    })

    console.log(`✅ Found ${tenants.length} active tenant(s)\n`)

    if (tenants.length === 0) {
      console.log('⚠️  No active tenants found. Nothing to migrate.')
      return
    }

    // Build database URLs for each tenant
    const tenantsWithUrls: Tenant[] = tenants.map(tenant => {
      const server = tenant.databaseServer
      if (!server) {
        throw new Error(`Tenant ${tenant.name} has no database server configured`)
      }
      const databaseUrl = `postgresql://${server.username}:${server.password}@${server.host}:${server.port}/${tenant.databaseName}`
      
      return {
        id: tenant.id,
        name: tenant.name,
        slug: tenant.slug,
        databaseUrl,
      }
    })

    // Migrate each tenant
    let successCount = 0
    let errorCount = 0

    for (const tenant of tenantsWithUrls) {
      try {
        await migrateTenantDatabase(tenant)
        successCount++
      } catch (error) {
        errorCount++
        console.error(`Failed to migrate tenant ${tenant.name}:`, error)
      }
    }

    // Summary
    console.log('\n========================================')
    console.log('📊 Migration Summary')
    console.log('========================================')
    console.log(`✅ Successful: ${successCount}`)
    console.log(`❌ Failed: ${errorCount}`)
    console.log(`📦 Total: ${tenants.length}`)
    console.log('========================================\n')

    if (errorCount > 0) {
      console.log('⚠️  Some migrations failed. Please check the errors above.')
      process.exit(1)
    } else {
      console.log('🎉 All migrations completed successfully!')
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
  .catch((error) => {
    console.error('\n❌ Unhandled error:', error)
    process.exit(1)
  })
