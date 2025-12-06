/**
 * Apply RBAC migration to all tenant databases
 */
import dotenv from 'dotenv'
import { Pool } from 'pg'
import { readFileSync } from 'fs'
import { join } from 'path'

// Load environment variables
dotenv.config({ path: '.env.local' })

async function applyMigrationToTenant(tenantDatabaseUrl: string, tenantName: string) {
  const pool = new Pool({ connectionString: tenantDatabaseUrl })
  
  try {
    console.log(`🔄 Applying RBAC migration to ${tenantName}...`)
    
    // Read the migration SQL
    const migrationSql = readFileSync(
      join(process.cwd(), 'prisma/migrations/add-employee-roleid-safe.sql'), 
      'utf-8'
    )
    
    // Execute the migration
    await pool.query(migrationSql)
    
    console.log(`✅ Successfully applied RBAC migration to ${tenantName}`)
  } catch (error: any) {
    console.error(`❌ Error applying migration to ${tenantName}:`, error.message)
    throw error
  } finally {
    await pool.end()
  }
}

async function main() {
  try {
    console.log('🚀 Starting tenant RBAC migration...\n')
    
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
    console.log(`Found ${tenants.length} active tenant(s) to migrate:\n`)
    
    tenants.forEach((tenant, index) => {
      console.log(`${index + 1}. ${tenant.name} (${tenant.slug})`)
    })
    console.log('')
    
    // Apply migration to each tenant database
    for (const tenant of tenants) {
      try {
        await applyMigrationToTenant(tenant.databaseUrl, tenant.name)
      } catch (error) {
        console.error(`Failed to migrate ${tenant.name}, continuing with others...`)
      }
    }
    
    await mainPool.end()
    
    console.log('\n🎉 Tenant RBAC migration complete!')
    
  } catch (error) {
    console.error('❌ Fatal error:', error)
    process.exit(1)
  }
}

main()