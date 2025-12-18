/**
 * Seed Script: Add Bill and Purchase Order Modules
 * 
 * This script adds the RBAC modules for:
 * - Suppliers
 * - Bills
 * - Purchase Orders
 * 
 * Usage:
 *   npx tsx scripts/seed-bill-po-modules.ts
 */

// Load environment variables FIRST
import './load-env'

import mainPrisma from '../lib/prisma-main'
import { TenantDatabaseManager } from '../lib/tenant-database-manager'

const modules = [
  {
    name: 'suppliers',
    displayName: 'Suppliers',
    description: 'Manage supplier/vendor information',
    category: 'procurement',
    sortOrder: 100,
  },
  {
    name: 'bills',
    displayName: 'Bills',
    description: 'Manage supplier bills and accounts payable',
    category: 'procurement',
    sortOrder: 101,
  },
  {
    name: 'purchase-orders',
    displayName: 'Purchase Orders',
    description: 'Manage purchase orders to suppliers',
    category: 'procurement',
    sortOrder: 102,
  },
]

async function seedModulesForTenant(tenantId: string, tenantName: string, databaseUrl: string) {
  console.log(`\n📦 Seeding modules for tenant: ${tenantName}`)
  
  const tenantClient = TenantDatabaseManager.getTenantClient(databaseUrl, tenantId)
  
  try {
    for (const module of modules) {
      // Check if module already exists
      const existing = await tenantClient.module.findUnique({
        where: { name: module.name },
      })
      
      if (existing) {
        console.log(`  ⏭️  Module "${module.displayName}" already exists`)
        continue
      }
      
      // Create module
      const created = await tenantClient.module.create({
        data: module,
      })
      
      console.log(`  ✅ Created module: ${module.displayName}`)
      
      // Grant permissions to Owner role
      const ownerRole = await tenantClient.role.findFirst({
        where: { name: 'Owner' },
      })
      
      if (ownerRole) {
        await tenantClient.roleModule.create({
          data: {
            roleId: ownerRole.id,
            moduleId: created.id,
            canRead: true,
            canWrite: true,
            canDelete: true,
            canAdmin: true,
          },
        })
        console.log(`  ✅ Granted full permissions to Owner role`)
      }
      
      // Grant read/write permissions to Manager role
      const managerRole = await tenantClient.role.findFirst({
        where: { name: 'Manager' },
      })
      
      if (managerRole) {
        await tenantClient.roleModule.create({
          data: {
            roleId: managerRole.id,
            moduleId: created.id,
            canRead: true,
            canWrite: true,
            canDelete: false,
            canAdmin: false,
          },
        })
        console.log(`  ✅ Granted read/write permissions to Manager role`)
      }
    }
    
    console.log(`  ✅ Modules seeded successfully for ${tenantName}`)
  } catch (error) {
    console.error(`  ❌ Error seeding modules for ${tenantName}:`, error)
    throw error
  }
}

async function main() {
  console.log('🚀 Starting Bill & Purchase Order Module Seeding')
  console.log('=================================================\n')

  try {
    // Get all tenants from main database
    const tenants = await mainPrisma.tenant.findMany({
      where: {
        status: {
          in: ['ACTIVE', 'TRIAL'],
        },
      },
      select: {
        id: true,
        name: true,
        slug: true,
        databaseUrl: true,
      },
    })

    if (tenants.length === 0) {
      console.log('⚠️  No active or trial tenants found')
      return
    }

    console.log(`📊 Found ${tenants.length} active tenant(s)\n`)

    let successCount = 0
    let failureCount = 0
    const failures: string[] = []

    // Seed modules for each tenant
    for (const tenant of tenants) {
      try {
        await seedModulesForTenant(tenant.id, tenant.name, tenant.databaseUrl)
        successCount++
      } catch (error) {
        failureCount++
        failures.push(tenant.name)
        console.error(`❌ Failed to seed modules for ${tenant.name}`)
      }
    }

    // Summary
    console.log('\n=================================================')
    console.log('📊 Seeding Summary')
    console.log('=================================================')
    console.log(`✅ Successful: ${successCount}/${tenants.length}`)
    console.log(`❌ Failed: ${failureCount}/${tenants.length}`)
    
    if (failures.length > 0) {
      console.log('\n❌ Failed tenants:')
      failures.forEach(name => console.log(`   - ${name}`))
    }

    console.log('\n✅ Module seeding completed!')
    
  } catch (error) {
    console.error('❌ Fatal error:', error)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

// Run the seeding
main()
  .catch((error) => {
    console.error('❌ Unhandled error:', error)
    process.exit(1)
  })
