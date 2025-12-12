import mainPrisma from '../lib/prisma-main'
import { Pool } from 'pg'

interface TenantInfo {
  id: string
  name: string
  databaseUrl: string
}

async function seedProcurementRBAC(databaseUrl: string): Promise<void> {
  const pool = new Pool({
    connectionString: databaseUrl,
  })

  try {
    // First, ensure procurement modules exist
    await pool.query(`
      INSERT INTO modules (id, name, "displayName", description, "isActive", "createdAt", "updatedAt")
      VALUES 
        (gen_random_uuid()::text, 'suppliers', 'Suppliers', 'Manage suppliers and vendor information', true, NOW(), NOW()),
        (gen_random_uuid()::text, 'bills', 'Bills', 'Manage supplier bills and payments', true, NOW(), NOW()),
        (gen_random_uuid()::text, 'purchase-orders', 'Purchase Orders', 'Manage purchase orders and receiving', true, NOW(), NOW())
      ON CONFLICT (name) DO NOTHING
    `)

    console.log('✅ Procurement modules created/verified')

    // Add permissions for Accountant role to access bills and suppliers (read-only for suppliers)
    await pool.query(`
      WITH accountant_role AS (
        SELECT id FROM roles WHERE name = 'Accountant' LIMIT 1
      ),
      new_modules AS (
        SELECT id, name FROM modules 
        WHERE name IN ('bills', 'suppliers')
        AND NOT EXISTS (
          SELECT 1 FROM role_modules rm
          WHERE rm."roleId" = (SELECT id FROM roles WHERE name = 'Accountant' LIMIT 1)
          AND rm."moduleId" = modules.id
        )
      )
      INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
      SELECT 
        gen_random_uuid()::text,
        accountant_role.id,
        new_modules.id,
        true,
        CASE 
          WHEN new_modules.name = 'bills' THEN true 
          ELSE false 
        END,
        CASE 
          WHEN new_modules.name = 'bills' THEN true 
          ELSE false 
        END,
        false
      FROM accountant_role, new_modules
      WHERE EXISTS (SELECT 1 FROM accountant_role)
      ON CONFLICT ("roleId", "moduleId") DO NOTHING
    `)

    // Add permissions for Inventory Manager role to access suppliers, purchase-orders, and bills
    await pool.query(`
      WITH inventory_role AS (
        SELECT id FROM roles WHERE name = 'Inventory Manager' LIMIT 1
      ),
      new_modules AS (
        SELECT id, name FROM modules 
        WHERE name IN ('suppliers', 'purchase-orders', 'bills')
        AND NOT EXISTS (
          SELECT 1 FROM role_modules rm
          WHERE rm."roleId" = (SELECT id FROM roles WHERE name = 'Inventory Manager' LIMIT 1)
          AND rm."moduleId" = modules.id
        )
      )
      INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
      SELECT 
        gen_random_uuid()::text,
        inventory_role.id,
        new_modules.id,
        true,
        true,
        CASE 
          WHEN new_modules.name IN ('purchase-orders') THEN true 
          ELSE false 
        END,
        false
      FROM inventory_role, new_modules
      WHERE EXISTS (SELECT 1 FROM inventory_role)
      ON CONFLICT ("roleId", "moduleId") DO NOTHING
    `)

    // Add read permissions for Manager and Cashier roles to view suppliers and bills
    await pool.query(`
      WITH manager_cashier_roles AS (
        SELECT id, name FROM roles WHERE name IN ('Manager', 'Cashier')
      ),
      new_modules AS (
        SELECT id FROM modules 
        WHERE name IN ('suppliers', 'bills')
      )
      INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
      SELECT 
        gen_random_uuid()::text,
        manager_cashier_roles.id,
        new_modules.id,
        true,
        false,
        false,
        false
      FROM manager_cashier_roles, new_modules
      WHERE NOT EXISTS (
        SELECT 1 FROM role_modules rm
        WHERE rm."roleId" = manager_cashier_roles.id
        AND rm."moduleId" = new_modules.id
      )
      ON CONFLICT ("roleId", "moduleId") DO NOTHING
    `)

    // Store Manager already has access to all modules, so no need to add specific permissions
    
    console.log('✅ Procurement RBAC permissions seeded successfully')
  } catch (error) {
    console.error('❌ Error seeding procurement RBAC:', error)
    throw error
  } finally {
    await pool.end()
  }
}

async function main() {
  try {
    console.log('🚀 Starting procurement RBAC seeding for all tenants...\n')

    // Get all tenants from main database
    const tenants = await mainPrisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        databaseUrl: true,
      },
    })

    console.log(`📦 Found ${tenants.length} tenant(s) to seed\n`)

    let successCount = 0
    let failCount = 0
    const failedTenants: string[] = []

    // Seed each tenant database
    for (const tenant of tenants) {
      try {
        console.log(`📦 Seeding tenant: ${tenant.name} (${tenant.id})`)
        await seedProcurementRBAC(tenant.databaseUrl)
        successCount++
      } catch (error) {
        console.error(`❌ Failed to seed tenant ${tenant.name}:`, error)
        failCount++
        failedTenants.push(tenant.name)
      }
    }

    console.log('\n============================================')
    console.log('📊 Seeding Summary')
    console.log('============================================')
    console.log(`✅ Successful: ${successCount}/${tenants.length}`)
    console.log(`❌ Failed: ${failCount}/${tenants.length}`)

    if (failedTenants.length > 0) {
      console.log('\n❌ Failed tenants:')
      failedTenants.forEach((name) => console.log(`   - ${name}`))
    }

    console.log('\n✅ Procurement RBAC seeding process completed!')
  } catch (error) {
    console.error('❌ Error in seeding process:', error)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

main()
