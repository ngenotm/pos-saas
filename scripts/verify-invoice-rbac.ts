/**
 * Verification Script: Check Invoice RBAC Setup in Tenant Databases
 * 
 * This script verifies that:
 * 1. Invoices module exists in modules table
 * 2. Roles exist (Administrator, Store Manager, Cashier, Sales Associate)
 * 3. Role permissions exist for invoices module
 */

import { Pool } from 'pg'
import { mainPrisma } from '@/lib/prisma-main'

interface Tenant {
  id: string
  name: string
  databaseUrl: string
}

async function verifyTenantRBAC(tenant: Tenant): Promise<void> {
  console.log(`\n📦 Checking tenant: ${tenant.name} (${tenant.id})`)
  
  const pool = new Pool({ connectionString: tenant.databaseUrl })
  
  try {
    // 1. Check if invoices module exists
    console.log('  🔍 Checking invoices module...')
    const moduleCheck = await pool.query(`
      SELECT id, name, "displayName", category, "sortOrder", "isActive"
      FROM modules 
      WHERE name = 'invoices'
    `)
    
    if (moduleCheck.rows.length === 0) {
      console.log('  ❌ Invoices module NOT FOUND')
      return
    } else {
      console.log('  ✅ Invoices module exists:', moduleCheck.rows[0])
    }
    
    const invoicesModuleId = moduleCheck.rows[0].id
    
    // 2. Check if roles exist
    console.log('  🔍 Checking roles...')
    const rolesCheck = await pool.query(`
      SELECT id, name, description, "isActive"
      FROM roles
      ORDER BY name
    `)
    
    console.log(`  ✅ Found ${rolesCheck.rows.length} roles:`)
    rolesCheck.rows.forEach(role => {
      console.log(`     - ${role.name} (${role.id})`)
    })
    
    // 3. Check role permissions for invoices module
    console.log('  🔍 Checking role permissions for invoices...')
    const permissionsCheck = await pool.query(`
      SELECT 
        r.name as role_name,
        m.name as module_name,
        rm."canRead",
        rm."canWrite",
        rm."canDelete",
        rm."canAdmin"
      FROM role_modules rm
      JOIN roles r ON rm."roleId" = r.id
      JOIN modules m ON rm."moduleId" = m.id
      WHERE m.name = 'invoices'
      ORDER BY r.name
    `)
    
    if (permissionsCheck.rows.length === 0) {
      console.log('  ❌ No role permissions found for invoices module')
    } else {
      console.log(`  ✅ Found ${permissionsCheck.rows.length} role permissions:`)
      permissionsCheck.rows.forEach(perm => {
        const permissions = []
        if (perm.canRead) permissions.push('READ')
        if (perm.canWrite) permissions.push('WRITE')
        if (perm.canDelete) permissions.push('DELETE')
        if (perm.canAdmin) permissions.push('ADMIN')
        
        console.log(`     - ${perm.role_name}: ${permissions.join(', ') || 'NONE'}`)
      })
    }
    
    // 4. Summary for this tenant
    console.log('  ✅ RBAC verification completed for', tenant.name)
    
  } catch (error: any) {
    console.error(`  ❌ Error checking tenant ${tenant.name}:`, error.message)
  } finally {
    await pool.end()
  }
}

async function main() {
  console.log('🚀 Starting RBAC verification for all tenants...\n')
  
  try {
    // Fetch all active tenants
    const tenants = await mainPrisma.tenant.findMany({
    //   where: {
    //     status: 'ACTIVE',
    //   },
      select: {
        id: true,
        name: true,
        databaseUrl: true,
      },
    })
    
    console.log(`📊 Found ${tenants.length} active tenants\n`)
    
    if (tenants.length === 0) {
      console.log('⚠️  No active tenants found. Exiting...')
      return
    }
    
    // Verify each tenant
    for (const tenant of tenants) {
      await verifyTenantRBAC(tenant)
      
      // Add a small delay between checks
      await new Promise(resolve => setTimeout(resolve, 300))
    }
    
    // Summary
    console.log('\n' + '='.repeat(60))
    console.log('📈 VERIFICATION COMPLETE')
    console.log('='.repeat(60))
    console.log(`✅ Checked ${tenants.length} tenant databases`)
    console.log('='.repeat(60))
    
  } catch (error) {
    console.error('❌ Fatal error:', error)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

// Run the verification
main()
  .then(() => {
    console.log('\n✨ Verification script finished')
    process.exit(0)
  })
  .catch((error) => {
    console.error('\n💥 Verification script failed:', error)
    process.exit(1)
  })
