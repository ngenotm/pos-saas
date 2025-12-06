import { PrismaClient } from '@prisma/client'
import TenantDatabaseManager from '../lib/tenant-database-manager'

const prisma = new PrismaClient()

async function grantProductPermissions() {
  try {
    const userEmail = process.argv[2]

    if (!userEmail) {
      console.error('❌ Please provide user email as argument')
      console.log('Usage: npx tsx scripts/grant-product-permissions.ts <user-email>')
      process.exit(1)
    }

    console.log(`\n🔧 Granting product permissions for: ${userEmail}\n`)

    // 1. Get user and tenant
    const user = await prisma.user.findUnique({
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
      console.error(`❌ User not found or has no tenants`)
      process.exit(1)
    }

    const tenant = user.tenantMembers[0].tenant
    console.log(`✅ Tenant: ${tenant.name}`)

    // 2. Get tenant database
    const tenantDb = await TenantDatabaseManager.getTenantClient(
      tenant.databaseUrl,
      tenant.id
    )

    // 3. Get employee
    const employee = await tenantDb.employee.findUnique({
      where: { userId: user.id },
      include: {
        roleRef: true
      }
    })

    if (!employee || !employee.roleRef) {
      console.error(`❌ Employee or role not found`)
      process.exit(1)
    }

    console.log(`✅ Employee: ${employee.firstName} ${employee.lastName}`)
    console.log(`✅ Role: ${employee.roleRef.name}`)

    // 4. Find product-management module
    const productModule = await tenantDb.module.findFirst({
      where: { name: 'product-management' }
    })

    if (!productModule) {
      console.error(`❌ product-management module not found in database`)
      process.exit(1)
    }

    console.log(`\n✅ Found product-management module`)
    console.log(`   ID: ${productModule.id}`)

    // 5. Check existing permission
    const existingPermission = await tenantDb.roleModule.findFirst({
      where: {
        roleId: employee.roleRef.id,
        moduleId: productModule.id
      }
    })

    if (existingPermission) {
      console.log(`\n📝 Updating existing permission...`)
      
      const updated = await tenantDb.roleModule.update({
        where: { id: existingPermission.id },
        data: {
          canRead: true,
          canWrite: true,
          canDelete: true
        }
      })

      console.log(`✅ Permission updated!`)
      console.log(`   Read: ${updated.canRead}`)
      console.log(`   Write: ${updated.canWrite}`)
      console.log(`   Delete: ${updated.canDelete}`)
    } else {
      console.log(`\n📝 Creating new permission...`)
      
      const created = await tenantDb.roleModule.create({
        data: {
          roleId: employee.roleRef.id,
          moduleId: productModule.id,
          canRead: true,
          canWrite: true,
          canDelete: true
        }
      })

      console.log(`✅ Permission created!`)
      console.log(`   Read: ${created.canRead}`)
      console.log(`   Write: ${created.canWrite}`)
      console.log(`   Delete: ${created.canDelete}`)
    }

    console.log(`\n✨ Success! User can now access products page.`)
    console.log(`   Please refresh the browser to see changes.`)

  } catch (error) {
    console.error('\n❌ Error:', error)
  } finally {
    await prisma.$disconnect()
  }
}

grantProductPermissions()
