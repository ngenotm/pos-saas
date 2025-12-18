import { PrismaClient } from '@prisma/client'
import TenantDatabaseManager from '../lib/tenant-database-manager'

const prisma = new PrismaClient()

async function checkProductModulePermissions() {
  try {
    const userEmail = process.argv[2]

    if (!userEmail) {
      console.error('❌ Please provide user email as argument')
      console.log('Usage: npx tsx scripts/check-product-permissions.ts <user-email>')
      process.exit(1)
    }

    console.log(`\n🔍 Checking permissions for: ${userEmail}\n`)

    // 1. Get user from main database
    const user = await prisma.user.findUnique({
      where: { email: userEmail },
      include: {
        tenants: {
          include: {
            tenant: true
          }
        }
      }
    })

    if (!user) {
      console.error(`❌ User not found: ${userEmail}`)
      process.exit(1)
    }

    console.log(`✅ User found: ${user.name || user.email}`)
    console.log(`   User ID: ${user.id}`)

    if (user.tenants.length === 0) {
      console.error('❌ User has no tenants')
      process.exit(1)
    }

    // Use first tenant
    const userTenant = user.tenants[0]
    const tenant = userTenant.tenant
    console.log(`\n📦 Tenant: ${tenant.name}`)
    console.log(`   Tenant ID: ${tenant.id}`)

    // 2. Get tenant database
    const tenantDb = await TenantDatabaseManager.getTenantClient(
      tenant.databaseUrl,
      tenant.id
    )

    // 3. Get employee record
    const employee = await tenantDb.employee.findUnique({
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
      console.error('❌ No employee record found for this user')
      console.log('   User needs to be added as employee first')
      process.exit(1)
    }

    console.log(`\n👤 Employee: ${employee.firstName} ${employee.lastName}`)
    console.log(`   Employee ID: ${employee.id}`)
    console.log(`   Role: ${employee.roleRef?.name || 'No role assigned'}`)

    if (!employee.roleRef) {
      console.error('❌ Employee has no role assigned')
      process.exit(1)
    }

    // 4. Check all modules
    console.log(`\n\n📋 ALL MODULES IN DATABASE:`)
    const allModules = await tenantDb.module.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' }
    })

    allModules.forEach((module, index) => {
      console.log(`${index + 1}. ID: "${module.id}", Name: "${module.name}", Category: ${module.category}`)
    })

    // 5. Check for product-related modules
    console.log(`\n\n🔍 SEARCHING FOR PRODUCT-RELATED MODULES:`)
    const productModules = allModules.filter(m => 
      m.name.toLowerCase().includes('product') || 
      (m.category && m.category.toLowerCase().includes('product'))
    )

    if (productModules.length === 0) {
      console.log('❌ No product-related modules found!')
    } else {
      productModules.forEach(module => {
        console.log(`   ✅ Found: "${module.name}" (ID: ${module.id})`)
      })
    }

    // 6. Check what the frontend is looking for
    console.log(`\n\n🎯 FRONTEND IS LOOKING FOR: "product-management"`)

    const productManagementModule = allModules.find(m => m.name === 'product-management')
    if (productManagementModule) {
      console.log(`   ✅ Module exists: ID = ${productManagementModule.id}`)
    } else {
      console.log(`   ❌ Module "product-management" NOT FOUND in database!`)
    }

    // 7. Check role permissions
    console.log(`\n\n🔐 ROLE PERMISSIONS FOR: ${employee.roleRef.name}`)
    const rolePermissions = employee.roleRef.roleModules

    rolePermissions.forEach(perm => {
      console.log(`\nModule: "${perm.module.name}" (ID: ${perm.module.id})`)
      console.log(`   Read: ${perm.canRead}`)
      console.log(`   Write: ${perm.canWrite}`)
      console.log(`   Delete: ${perm.canDelete}`)
    })

    // 8. Check specific product-management permission
    console.log(`\n\n🎯 CHECKING "product-management" PERMISSION:`)
    const productPerm = rolePermissions.find(p => p.module.name === 'product-management')

    if (!productPerm) {
      console.log(`❌ No permission found for "product-management" module`)
      console.log(`\n💡 SOLUTION: The module might not exist or role doesn't have permission`)
      console.log(`   1. Check if module exists with name "product-management"`)
      console.log(`   2. Grant permission to role "${employee.roleRef.name}" for this module`)
    } else {
      console.log(`✅ Permission found!`)
      console.log(`   Read (canView): ${productPerm.canRead}`)
      console.log(`   Write (canCreate/canUpdate): ${productPerm.canWrite}`)
      console.log(`   Delete: ${productPerm.canDelete}`)

      if (!productPerm.canRead) {
        console.log(`\n❌ PROBLEM: canRead is FALSE - user cannot view products!`)
        console.log(`   Need to set canRead to TRUE in permissions`)
      } else {
        console.log(`\n✅ User has read access to products`)
      }
    }

    // 9. Summary
    console.log(`\n\n📊 SUMMARY:`)
    console.log(`   User: ${userEmail}`)
    console.log(`   Role: ${employee.roleRef.name}`)
    console.log(`   Total permissions: ${rolePermissions.length}`)
    console.log(`   Product-management module exists: ${productManagementModule ? 'YES' : 'NO'}`)
    console.log(`   Has product permission: ${productPerm ? 'YES' : 'NO'}`)
    if (productPerm) {
      console.log(`   Can view products: ${productPerm.canRead ? 'YES' : 'NO'}`)
      console.log(`   Can create products: ${productPerm.canWrite ? 'YES' : 'NO'}`)
      console.log(`   Can delete products: ${productPerm.canDelete ? 'YES' : 'NO'}`)
    }

  } catch (error) {
    console.error('\n❌ Error:', error)
  } finally {
    await prisma.$disconnect()
  }
}

checkProductModulePermissions()
