import mainPrisma from '../lib/prisma-main'
import { TenantDatabaseManager } from '../lib/tenant-database-manager'

/**
 * Script to check and create owner employees for all tenants
 * 
 * Usage:
 * npx tsx scripts/check-and-create-owner-employees.ts
 */

async function checkAndCreateOwnerEmployees() {
  try {
    console.log('🔍 Fetching all tenants...')
    
    const tenants = await mainPrisma.tenant.findMany({
      include: {
        owner: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    })

    console.log(`📊 Found ${tenants.length} tenants\n`)

    for (const tenant of tenants) {
      console.log(`\n${'='.repeat(60)}`)
      console.log(`🏢 Tenant: ${tenant.name} (${tenant.slug})`)
      console.log(`👤 Owner: ${tenant.owner.name} (${tenant.owner.email})`)
      console.log(`📅 Created: ${tenant.createdAt.toISOString()}`)
      
      try {
        // Get tenant database client
        const tenantPrisma = TenantDatabaseManager.getTenantClient(
          tenant.databaseUrl,
          tenant.id
        )

        // Check if owner employee exists
        const ownerEmployee = await tenantPrisma.employee.findFirst({
          where: {
            userId: tenant.ownerId,
          },
          include: {
            roleRef: true,
          },
        })

        if (ownerEmployee) {
          console.log(`✅ Owner employee EXISTS`)
          console.log(`   - Employee ID: ${ownerEmployee.id}`)
          console.log(`   - Name: ${ownerEmployee.firstName} ${ownerEmployee.lastName}`)
          console.log(`   - Email: ${ownerEmployee.email}`)
          console.log(`   - Role: ${ownerEmployee.role}`)
          console.log(`   - Role ID: ${ownerEmployee.roleId}`)
          console.log(`   - Active: ${ownerEmployee.isActive}`)
          console.log(`   - User ID: ${ownerEmployee.userId}`)
        } else {
          console.log(`❌ Owner employee MISSING - Creating now...`)
          
          // Check if Administrator role exists
          let adminRole = await tenantPrisma.role.findFirst({
            where: { name: 'Administrator' }
          })

          if (!adminRole) {
            console.log(`   🔧 Creating Administrator role...`)
            adminRole = await tenantPrisma.role.create({
              data: {
                name: 'Administrator',
                description: 'Full system administrator with all permissions',
                isActive: true,
                isDefault: false,
              }
            })
            console.log(`   ✅ Administrator role created: ${adminRole.id}`)
          } else {
            console.log(`   ✅ Administrator role found: ${adminRole.id}`)
          }

          // Split name into first and last name
          const ownerName = tenant.owner.name || 'Owner'
          const nameParts = ownerName.trim().split(' ')
          const firstName = nameParts[0] || ownerName
          const lastName = nameParts.slice(1).join(' ') || ''

          // Create employee record for the owner
          const newEmployee = await tenantPrisma.employee.create({
            data: {
              firstName,
              lastName,
              email: tenant.owner.email,
              role: 'Administrator',
              roleId: adminRole.id,
              isActive: true,
              hiredAt: new Date(),
              userId: tenant.ownerId,
            }
          })

          console.log(`   ✅ Owner employee created: ${newEmployee.id}`)
          console.log(`   - Name: ${newEmployee.firstName} ${newEmployee.lastName}`)
          console.log(`   - Email: ${newEmployee.email}`)
          console.log(`   - Role: ${newEmployee.role}`)
        }

        // Count all employees
        const employeeCount = await tenantPrisma.employee.count()
        const employeesWithLogin = await tenantPrisma.employee.count({
          where: { userId: { not: null } }
        })
        console.log(`📊 Total employees: ${employeeCount} (${employeesWithLogin} with login)`)

        // Disconnect tenant client
        await TenantDatabaseManager.disconnectTenant(tenant.id)

      } catch (error: any) {
        console.error(`❌ Error processing tenant ${tenant.slug}:`, error.message)
        console.error(`   Code: ${error.code}`)
        if (error.meta) {
          console.error(`   Meta:`, error.meta)
        }
      }
    }

    console.log(`\n${'='.repeat(60)}`)
    console.log('✅ Check complete!')

  } catch (error) {
    console.error('❌ Error:', error)
  } finally {
    await mainPrisma.$disconnect()
    await TenantDatabaseManager.disconnectAll()
  }
}

// Run the script
checkAndCreateOwnerEmployees()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Fatal error:', error)
    process.exit(1)
  })
