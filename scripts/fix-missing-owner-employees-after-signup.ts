/**
 * Fix Missing Owner Employees After Signup
 * 
 * This script checks tenants created in the last 24 hours and creates
 * owner employee records if they're missing.
 * 
 * Run this after signup if you notice the owner employee wasn't created.
 */

import mainPrisma from '../lib/prisma-main'
import { TenantDatabaseManager } from '../lib/tenant-database-manager'

async function fixRecentSignups() {
  try {
    console.log('🔍 Checking for recent signups without owner employees...\n')

    // Get tenants created in the last 24 hours
    const oneDayAgo = new Date()
    oneDayAgo.setHours(oneDayAgo.getHours() - 24)

    const recentTenants = await mainPrisma.tenant.findMany({
      where: {
        createdAt: {
          gte: oneDayAgo
        }
      },
      include: {
        owner: true
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    if (recentTenants.length === 0) {
      console.log('✅ No recent signups found (last 24 hours)')
      return
    }

    console.log(`📋 Found ${recentTenants.length} recent tenant(s):\n`)

    for (const tenant of recentTenants) {
      console.log(`\n${'='.repeat(60)}`)
      console.log(`🏢 Tenant: ${tenant.name}`)
      console.log(`   ID: ${tenant.id}`)
      console.log(`   Slug: ${tenant.slug}`)
      console.log(`   Created: ${tenant.createdAt.toLocaleString()}`)
      console.log(`   Owner: ${tenant.owner.name} (${tenant.owner.email})`)
      console.log(`   Database: ${tenant.databaseName}`)

      // Connect to tenant database
      const tenantPrisma = TenantDatabaseManager.getTenantClient(
        tenant.databaseUrl,
        tenant.id
      )

      try {
        // Check if owner employee exists
        const ownerEmployee = await tenantPrisma.employee.findFirst({
          where: {
            userId: tenant.ownerId
          }
        })

        if (ownerEmployee) {
          console.log(`   ✅ Owner employee EXISTS`)
          console.log(`      Employee ID: ${ownerEmployee.id}`)
          console.log(`      Name: ${ownerEmployee.firstName} ${ownerEmployee.lastName}`)
          console.log(`      Role: ${ownerEmployee.role}`)
          console.log(`      Login Enabled: ${ownerEmployee.userId ? 'Yes' : 'No'}`)
        } else {
          console.log(`   ❌ Owner employee MISSING - Creating now...`)

          // Check if Administrator role exists
          let adminRole = await tenantPrisma.role.findFirst({
            where: { name: 'Administrator' }
          })

          if (!adminRole) {
            console.log(`      🔧 Creating Administrator role...`)
            adminRole = await tenantPrisma.role.create({
              data: {
                name: 'Administrator',
                description: 'Full system administrator with all permissions',
                isActive: true,
                isDefault: false,
              }
            })
            console.log(`      ✅ Administrator role created: ${adminRole.id}`)
          } else {
            console.log(`      ✅ Administrator role found: ${adminRole.id}`)
          }

          // Parse owner name
          const nameParts = (tenant.owner.name || tenant.owner.email).trim().split(' ')
          const firstName = nameParts[0] || (tenant.owner.name || tenant.owner.email)
          const lastName = nameParts.slice(1).join(' ') || ''

          // Create owner employee
          const newEmployee = await tenantPrisma.employee.create({
            data: {
              firstName: firstName,
              lastName: lastName,
              email: tenant.owner.email,
              role: 'Administrator',
              roleId: adminRole.id,
              isActive: true,
              hiredAt: new Date(),
              userId: tenant.ownerId,
            }
          })

          console.log(`      ✅ Owner employee created successfully!`)
          console.log(`         Employee ID: ${newEmployee.id}`)
          console.log(`         Name: ${newEmployee.firstName} ${newEmployee.lastName}`)
          console.log(`         Email: ${newEmployee.email}`)
          console.log(`         Role: ${newEmployee.role}`)
          console.log(`         User ID: ${newEmployee.userId}`)
        }

        // Show employee count
        const totalEmployees = await tenantPrisma.employee.count()
        const employeesWithLogin = await tenantPrisma.employee.count({
          where: { userId: { not: null } }
        })
        
        console.log(`   📊 Total employees: ${totalEmployees}`)
        console.log(`   👤 Employees with login: ${employeesWithLogin}`)

        // Disconnect tenant client
        await TenantDatabaseManager.disconnectTenant(tenant.id)

      } catch (error: any) {
        console.error(`   ❌ Error processing tenant:`, error.message)
        if (error.code) console.error(`      Error code:`, error.code)
        if (error.meta) console.error(`      Error meta:`, error.meta)
      }
    }

    console.log(`\n${'='.repeat(60)}\n`)
    console.log('✅ Processing complete!')

  } catch (error) {
    console.error('❌ Fatal error:', error)
  } finally {
    await mainPrisma.$disconnect()
    console.log('\n👋 Disconnected from database')
  }
}

// Run the script
fixRecentSignups()
  .then(() => {
    console.log('\n✅ Script completed successfully')
    process.exit(0)
  })
  .catch((error) => {
    console.error('\n❌ Script failed:', error)
    process.exit(1)
  })
