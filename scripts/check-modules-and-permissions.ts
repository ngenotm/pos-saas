/**
 * Script to check modules and permissions in tenant database
 */

import mainPrisma from '../lib/prisma-main'
import { PrismaClient as TenantPrismaClient } from '@prisma/client-tenant'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'

async function checkModulesAndPermissions() {
  let pool: Pool | null = null
  let tenantDb: TenantPrismaClient | null = null
  
  try {
    const userEmail = process.argv[2] || 'store33@a.com'
    
    console.log(`🔍 Checking modules and permissions for: ${userEmail}`)
    console.log('')
    
    // Find user
    const user = await mainPrisma.user.findUnique({
      where: { email: userEmail },
      include: {
        tenantMembers: {
          include: {
            tenant: true
          }
        }
      }
    })

    if (!user || user.tenantMembers.length === 0) {
      console.error('❌ User not found or has no tenant')
      return
    }

    const tenant = user.tenantMembers[0].tenant
    console.log(`✅ Tenant: ${tenant.name}`)
    console.log(`📊 Database: ${tenant.databaseName}`)
    console.log('')

    // Connect to tenant database
    const masterUrl = process.env.MASTER_DATABASE_URL
    if (!masterUrl) {
      throw new Error('MASTER_DATABASE_URL not found')
    }
    
    const databaseUrl = masterUrl.replace('/postgres', `/${tenant.databaseName}`)
    pool = new Pool({ connectionString: databaseUrl })
    const adapter = new PrismaPg(pool)
    tenantDb = new TenantPrismaClient({ adapter })

    // Get employee
    const employee = await tenantDb.employee.findFirst({
      where: { userId: user.id },
      include: {
        roleRef: {
          include: {
            roleModules: {
              include: {
                module: true
              }
            }
          }
        }
      }
    })

    if (!employee) {
      console.error('❌ Employee not found!')
      return
    }

    console.log(`👤 Employee: ${employee.firstName} ${employee.lastName}`)
    console.log(`🎭 Role: ${employee.roleRef?.name || employee.role}`)
    console.log('')

    // List all modules
    console.log('📋 ALL MODULES IN DATABASE:')
    console.log('─'.repeat(80))
    const allModules = await tenantDb.module.findMany({
      orderBy: { id: 'asc' }
    })
    
    allModules.forEach((module, index) => {
      console.log(`${index + 1}. ID: "${module.id}"`)
      console.log(`   Name: ${module.name}`)
      console.log(`   Category: ${module.category}`)
      console.log('')
    })

    // Show role permissions
    if (employee.roleRef?.roleModules) {
      console.log('🔐 ROLE PERMISSIONS:')
      console.log('─'.repeat(80))
      employee.roleRef.roleModules.forEach((rm: any) => {
        console.log(`Module: "${rm.module.id}" (${rm.module.name})`)
        console.log(`  Read: ${rm.canRead}, Write: ${rm.canWrite}, Delete: ${rm.canDelete}`)
        console.log('')
      })
    }

    // Check for employee-management specifically
    console.log('🎯 CHECKING "employee-management" MODULE:')
    console.log('─'.repeat(80))
    const empModule = await tenantDb.module.findFirst({
      where: {
        OR: [
          { id: 'employee-management' },
          { name: { contains: 'employee', mode: 'insensitive' } }
        ]
      }
    })

    if (empModule) {
      console.log(`✅ Found module:`)
      console.log(`   ID: "${empModule.id}"`)
      console.log(`   Name: ${empModule.name}`)
      
      // Check if role has permission
      if (employee.roleRef) {
        const roleModule = await tenantDb.roleModule.findFirst({
          where: {
            roleId: employee.roleRef.id,
            moduleId: empModule.id
          }
        })
        
        if (roleModule) {
          console.log(`   ✅ Role has permission: Read=${roleModule.canRead}, Write=${roleModule.canWrite}, Delete=${roleModule.canDelete}`)
        } else {
          console.log(`   ❌ Role does NOT have permission for this module!`)
        }
      }
    } else {
      console.log('❌ Module "employee-management" NOT FOUND!')
      console.log('   The code is looking for "employee-management" but it doesn\'t exist in the database.')
    }

    if (tenantDb) await tenantDb.$disconnect()
    if (pool) await pool.end()
    await mainPrisma.$disconnect()

  } catch (error) {
    console.error('❌ Error:', error)
    if (pool) await pool.end()
    process.exit(1)
  }
}

checkModulesAndPermissions()
