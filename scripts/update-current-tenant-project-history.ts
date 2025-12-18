/**
 * Migration Script: Add project_history table to CURRENT tenant database
 * 
 * This script adds the project_history table to the current user's tenant database.
 * Run this after you've already created projects in your database.
 * 
 * Usage:
 *   npx tsx scripts/update-current-tenant-project-history.ts
 */

// Load environment variables FIRST
import './load-env'

import { getServerSession } from 'next-auth'
import { Pool } from 'pg'

async function getCurrentTenantDatabaseUrl(): Promise<string | null> {
  try {
    // Get the tenant database URL from environment or session
    // For development, we'll use the TENANT_DATABASE_URL from .env.local
    const tenantDbUrl = process.env.TENANT_DATABASE_URL
    
    if (tenantDbUrl) {
      return tenantDbUrl
    }

    console.log('⚠️  TENANT_DATABASE_URL not found in environment variables')
    console.log('Please set it in .env.local or pass it as an argument')
    return null
  } catch (error) {
    console.error('Error getting tenant database URL:', error)
    return null
  }
}

async function addProjectHistoryTable(databaseUrl: string): Promise<void> {
  console.log(`\n📦 Adding project_history table to current tenant database`)
  
  const pool = new Pool({ connectionString: databaseUrl })
  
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
    
    console.log(`  ✅ Successfully added project_history table`)
    
  } catch (error: any) {
    if (error.message && error.message.includes('already exists')) {
      console.log('  ℹ️  project_history table already exists')
    } else {
      console.error(`  ❌ Error adding project_history table:`, error)
      throw error
    }
  } finally {
    await pool.end()
  }
}

async function main() {
  console.log('\n========================================')
  console.log('🚀 Current Tenant Project History Migration')
  console.log('========================================\n')

  try {
    // Get current tenant database URL
    const databaseUrl = await getCurrentTenantDatabaseUrl()
    
    if (!databaseUrl) {
      console.log('\n❌ Could not determine tenant database URL')
      console.log('\n📝 To fix this:')
      console.log('1. Make sure TENANT_DATABASE_URL is set in .env.local')
      console.log('2. Or run: npx tsx scripts/update-current-tenant-project-history.ts <database-url>')
      process.exit(1)
    }

    console.log(`📋 Target Database: ${databaseUrl.replace(/:[^:]*@/, ':****@')}\n`)

    // Add project_history table
    await addProjectHistoryTable(databaseUrl)

    console.log('\n========================================')
    console.log('🎉 Migration Completed Successfully!')
    console.log('========================================\n')
    console.log('✅ project_history table added')
    console.log('✅ Indexes created')
    console.log('✅ Comments added')
    console.log('\nYou can now:')
    console.log('- View project history in the History tab')
    console.log('- Status changes will be automatically logged')
    console.log('- Check database: SELECT * FROM project_history;')
    console.log('')

  } catch (error) {
    console.error('\n❌ Fatal error during migration:', error)
    process.exit(1)
  }
}

// Check if database URL was passed as argument
const args = process.argv.slice(2)
if (args.length > 0) {
  // Use provided database URL
  process.env.TENANT_DATABASE_URL = args[0]
}

// Run the migration
main()
  .catch((error) => {
    console.error('\n❌ Unhandled error:', error)
    process.exit(1)
  })
