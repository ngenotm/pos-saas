/**
 * Migration utility for role-based access control
 * Run this script to update existing tenant databases with the new RBAC system
 */

import dotenv from 'dotenv'

// Load environment variables
dotenv.config()

import TenantDatabaseManager from '@/lib/tenant-database-manager'

interface TenantInfo {
  id: string
  name: string
  databaseUrl: string
}

/**
 * Migrate a single tenant to the new RBAC system
 */
export async function migrateTenantToRBAC(tenant: TenantInfo): Promise<void> {
  try {
    console.log(`🔄 Migrating tenant ${tenant.name} (${tenant.id}) to RBAC...`)
    
    // Run the database migration (this will add tables and seed data)
    await TenantDatabaseManager.migrateTenantDatabase(tenant.databaseUrl)
    
    // Initialize existing employees with role IDs
    const { initializeEmployeeRoles } = await import('@/lib/role-permissions')
    await initializeEmployeeRoles(tenant.id, tenant.databaseUrl)
    
    console.log(`✅ Successfully migrated tenant ${tenant.name}`)
  } catch (error) {
    console.error(`❌ Error migrating tenant ${tenant.name}:`, error)
    throw error
  }
}

/**
 * Migrate all tenants to the new RBAC system
 * You'll need to implement this based on how you retrieve tenant information
 */
export async function migrateAllTenantsToRBAC(): Promise<void> {
  try {
    console.log('🚀 Starting RBAC migration for all tenants...')
    
    // TODO: Implement tenant retrieval based on your main database structure
    // This is a placeholder - you'll need to query your main database for tenants
    const tenants: TenantInfo[] = await getTenantList()
    
    console.log(`Found ${tenants.length} tenants to migrate`)
    
    let successCount = 0
    let errorCount = 0
    
    for (const tenant of tenants) {
      try {
        await migrateTenantToRBAC(tenant)
        successCount++
      } catch (error) {
        console.error(`Failed to migrate tenant ${tenant.name}:`, error)
        errorCount++
      }
    }
    
    console.log(`🎉 Migration complete: ${successCount} successful, ${errorCount} failed`)
  } catch (error) {
    console.error('❌ Error during bulk migration:', error)
    throw error
  }
}

/**
 * Get list of all active tenants from the main database
 */
async function getTenantList(): Promise<TenantInfo[]> {
  try {
    console.log('🔍 Fetching tenant list from main database...')
    
    // Lazy import to avoid loading Prisma client during script initialization
    const { mainPrisma } = await import('@/lib/prisma-main')
    
    const tenants = await mainPrisma.tenant.findMany({
      where: { 
        status: 'ACTIVE'
      },
      select: {
        id: true,
        name: true,
        databaseUrl: true
      }
    })
    
    // Filter out any tenants without databaseUrl (TypeScript safety)
    const validTenants = tenants.filter((tenant: any) => tenant.databaseUrl !== null && tenant.databaseUrl !== '')
    
    console.log(`📋 Found ${validTenants.length} active tenants with database URLs`)
    
    return validTenants.map((tenant: any) => ({
      id: tenant.id,
      name: tenant.name,
      databaseUrl: tenant.databaseUrl!
    }))
  } catch (error) {
    console.error('❌ Error fetching tenant list:', error)
    throw new Error(`Failed to fetch tenant list: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

/**
 * Test migration on a single tenant
 */
export async function testRBACMigration(tenantId: string, tenantName: string, databaseUrl: string): Promise<void> {
  const testTenant: TenantInfo = {
    id: tenantId,
    name: tenantName,
    databaseUrl: databaseUrl
  }
  
  await migrateTenantToRBAC(testTenant)
}

// CLI usage example
if (require.main === module) {
  const args = process.argv.slice(2)
  
  if (args.length === 0) {
    console.log('🔧 RBAC Migration Tool')
    console.log('Usage:')
    console.log('  npm run migrate:rbac all                    # Migrate all active tenants')
    console.log('  npm run migrate:rbac test <id> <name> <url> # Test single tenant migration')
    console.log('')
    console.log('Examples:')
    console.log('  npm run migrate:rbac all')
    console.log('  npm run migrate:rbac test tenant_123 "My Store" "postgresql://user:pass@localhost:5432/tenant_123"')
    process.exit(1)
  }
  
  const command = args[0]
  
  async function runMigration() {
    try {
      if (command === 'all') {
        await migrateAllTenantsToRBAC()
        console.log('🎉 All migrations completed successfully!')
      } else if (command === 'test' && args.length === 4) {
        const [, tenantId, tenantName, databaseUrl] = args
        await testRBACMigration(tenantId, tenantName, databaseUrl)
        console.log('🎉 Test migration completed successfully!')
      } else {
        console.error('❌ Invalid arguments')
        console.log('Run without arguments to see usage instructions')
        process.exit(1)
      }
    } catch (error) {
      console.error('❌ Migration failed:', error)
      process.exit(1)
    } finally {
      // Cleanup database connections
      await TenantDatabaseManager.disconnectAll()
      try {
        const { mainPrisma } = await import('@/lib/prisma-main')
        await mainPrisma.$disconnect()
      } catch (error) {
        // Ignore disconnect errors during cleanup
        console.log('Note: Error during cleanup, but migration completed')
      }
    }
  }
  
  runMigration()
}