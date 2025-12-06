/**
 * Check RBAC table status in tenant databases
 */
import dotenv from 'dotenv'
import { Pool } from 'pg'

// Load environment variables
dotenv.config({ path: '.env.local' })

async function checkTenantRbacTables(tenantDatabaseUrl: string, tenantName: string) {
  const pool = new Pool({ connectionString: tenantDatabaseUrl })
  
  try {
    console.log(`🔍 Checking RBAC tables for ${tenantName}...`)
    
    // Check if tables exist
    const tablesResult = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name IN ('roles', 'modules', 'role_modules')
      ORDER BY table_name
    `)
    
    const existingTables = tablesResult.rows.map(row => row.table_name)
    console.log(`  Tables: ${existingTables.join(', ') || 'none'}`)
    
    // Check if roleId column exists in employees
    const roleIdColumn = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'employees' AND column_name = 'roleId'
    `)
    
    console.log(`  roleId column: ${roleIdColumn.rows.length > 0 ? 'exists' : 'missing'}`)
    
    // If roles table exists, check data
    if (existingTables.includes('roles')) {
      const rolesResult = await pool.query('SELECT id, name FROM roles ORDER BY name')
      console.log(`  Roles count: ${rolesResult.rows.length}`)
      rolesResult.rows.forEach(role => {
        console.log(`    - ${role.name} (${role.id})`)
      })
    }
    
    console.log('')
    return { hasRbacTables: existingTables.length === 3, hasRoleIdColumn: roleIdColumn.rows.length > 0 }
    
  } catch (error: any) {
    console.error(`❌ Error checking ${tenantName}:`, error.message)
    return { hasRbacTables: false, hasRoleIdColumn: false }
  } finally {
    await pool.end()
  }
}

async function main() {
  try {
    console.log('🚀 Checking RBAC status in tenant databases...\n')
    
    // Connect to main database to get tenant list
    const mainDatabaseUrl = process.env.MAIN_DATABASE_URL
    if (!mainDatabaseUrl) {
      throw new Error('MAIN_DATABASE_URL not found in environment')
    }
    
    const mainPool = new Pool({ connectionString: mainDatabaseUrl })
    
    // Get all active tenants
    const tenantResult = await mainPool.query(`
      SELECT id, name, slug, "databaseUrl", "databaseName"
      FROM tenants 
      WHERE status = 'ACTIVE' AND "databaseUrl" IS NOT NULL
      ORDER BY name
    `)
    
    const tenants = tenantResult.rows
    console.log(`Found ${tenants.length} active tenant(s):\n`)
    
    let allReady = true
    
    // Check each tenant database
    for (const tenant of tenants) {
      const status = await checkTenantRbacTables(tenant.databaseUrl, tenant.name)
      if (!status.hasRbacTables || !status.hasRoleIdColumn) {
        allReady = false
      }
    }
    
    await mainPool.end()
    
    console.log(`\n${allReady ? '✅ All tenants have RBAC system ready!' : '⚠️ Some tenants need migration'}`)
    
  } catch (error) {
    console.error('❌ Fatal error:', error)
    process.exit(1)
  }
}

main()