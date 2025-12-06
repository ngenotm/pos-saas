/**
 * Script to add a tenant user as an employee with admin role
 * Use this to give tenant users proper permissions through the employee system
 * 
 * Usage: npx tsx scripts/add-tenant-user-as-employee.ts <user-email>
 */

import mainPrisma from '../lib/prisma-main'
import { PrismaClient as TenantPrismaClient } from '@prisma/client-tenant'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'

async function addTenantUserAsEmployee(userEmail: string) {
  let pool: Pool | null = null
  let tenantDb: TenantPrismaClient | null = null
  
  try {
    console.log(`🔍 Looking for user: ${userEmail}...`)
    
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

    if (!user) {
      console.error(`❌ User not found: ${userEmail}`)
      console.log('\nAvailable users:')
      const allUsers = await mainPrisma.user.findMany({
        where: {
          role: 'USER', // Only show regular users, not system admins
        },
        select: {
          email: true,
          name: true,
          role: true
        }
      })
      allUsers.forEach(u => {
        console.log(`  - ${u.email} (${u.name || 'No name'})`)
      })
      return
    }

    console.log('✅ Found user:', user.email)

    if (user.tenantMembers.length === 0) {
      console.error('❌ User has no tenant memberships!')
      console.log('This user needs to be added to a tenant first.')
      return
    }

    const membership = user.tenantMembers[0]
    const tenant = membership.tenant
    
    console.log('✅ Found tenant:', tenant.name, `(${tenant.id})`)
    console.log('📊 Tenant database:', tenant.databaseName)
    console.log('👤 User role in tenant:', membership.role)

    // Connect to tenant database using connection pool
    const masterUrl = process.env.MASTER_DATABASE_URL
    if (!masterUrl) {
      throw new Error('MASTER_DATABASE_URL not found in environment')
    }
    
    const databaseUrl = masterUrl.replace('/postgres', `/${tenant.databaseName}`)
    
    pool = new Pool({ connectionString: databaseUrl })
    const adapter = new PrismaPg(pool)
    
    tenantDb = new TenantPrismaClient({ adapter })

    // Check if user already exists as employee
    const existingEmployee = await tenantDb.employee.findFirst({
      where: { userId: user.id }
    })

    if (existingEmployee) {
      console.log('⚠️  User already exists as employee:', existingEmployee.firstName, existingEmployee.lastName)
      console.log('🗑️  Deleting existing employee record to recreate with proper permissions...')
      
      // Delete the existing employee record
      await tenantDb.employee.delete({
        where: { id: existingEmployee.id }
      })
      
      console.log('✅ Deleted existing employee record')
    }

    // Find or create owner role with full permissions
    let ownerRole = await tenantDb.role.findFirst({
      where: { name: 'Administrator' }
    })

    if (!ownerRole) {
      console.log('📝 Creating Administrator role...')
      ownerRole = await tenantDb.role.create({
        data: {
          name: 'Administrator',
          description: 'Administrator with full access',
          isActive: true
        }
      })
      console.log('✅ Created Administrator role')

      // Get all modules and grant full permissions
      const modules = await tenantDb.module.findMany()
      
      if (modules.length > 0) {
        for (const module of modules) {
          await tenantDb.roleModule.create({
            data: {
              roleId: ownerRole.id,
              moduleId: module.id,
              canRead: true,
              canWrite: true,
              canDelete: true
            }
          })
        }
        console.log(`✅ Granted full permissions to ${modules.length} modules`)
      } else {
        console.log('⚠️  No modules found in tenant database')
      }
    } else {
      console.log('✅ Found existing Administrator role')
    }

    // Create employee record for user
    console.log('📝 Creating employee record...')
    const employee = await tenantDb.employee.create({
      data: {
        userId: user.id,
        firstName: user.name?.split(' ')[0] || 'Owner',
        lastName: user.name?.split(' ').slice(1).join(' ') || 'User',
        email: user.email,
        role: 'Administrator',
        roleId: ownerRole.id,
        isActive: true,
        hiredAt: new Date()
      }
    })

    console.log('✅ Created employee record:', employee.firstName, employee.lastName)
    console.log('🎉 User setup complete!')
    console.log('')
    console.log(`${user.email} can now:`)
    console.log('  ✓ Access all modules')
    console.log('  ✓ View, create, update, and delete records')
    console.log('  ✓ Manage employees')
    console.log('  ✓ Manage business settings')
    console.log('')
    console.log('Please refresh the browser to see the changes!')
    console.log('')

    if (tenantDb) await tenantDb.$disconnect()
    if (pool) await pool.end()
    await mainPrisma.$disconnect()

  } catch (error) {
    console.error('❌ Error adding user as employee:', error)
    if (pool) await pool.end()
    process.exit(1)
  }
}

// Get email from command line arguments
const userEmail = process.argv[2]

if (!userEmail) {
  console.error('❌ Please provide user email as argument')
  console.log('\nUsage: npx tsx scripts/add-tenant-user-as-employee.ts <user-email>')
  console.log('Example: npx tsx scripts/add-tenant-user-as-employee.ts owner@example.com')
  process.exit(1)
}

addTenantUserAsEmployee(userEmail)
