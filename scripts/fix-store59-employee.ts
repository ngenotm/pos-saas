import { Pool } from 'pg'
import prisma from '../lib/prisma-main'

async function fixStore59Employee() {
  console.log('🔍 Fixing Store 59 employee...\n')

  try {
    const tenant = await prisma.tenant.findFirst({
      where: {
        name: 'Store 59'
      },
      select: {
        id: true,
        name: true,
        databaseUrl: true,
        ownerId: true,
      },
    })

    if (!tenant) {
      console.log('❌ Store 59 not found')
      return
    }

    console.log(`📦 Tenant: ${tenant.name}`)
    console.log(`   Owner ID: ${tenant.ownerId}`)

    const pool = new Pool({
      connectionString: tenant.databaseUrl,
    })

    try {
      // Check current employees
      const employeesResult = await pool.query(`
        SELECT id, "userId", "firstName", "lastName", email, "roleId", role
        FROM employees
      `)

      console.log(`\nCurrent employees: ${employeesResult.rows.length}`)
      employeesResult.rows.forEach((emp) => {
        console.log(`  - ${emp.firstName} ${emp.lastName} (${emp.email})`)
        console.log(`    userId: ${emp.userId}`)
        console.log(`    roleId: ${emp.roleId || 'NULL'}`)
        console.log(`    role: ${emp.role}`)
      })

      // Get the owner user
      if (!tenant.ownerId) {
        console.log('\n❌ No owner ID for this tenant')
        return
      }

      const owner = await prisma.user.findUnique({
        where: { id: tenant.ownerId },
        select: {
          id: true,
          name: true,
          email: true,
        }
      })

      if (!owner) {
        console.log('\n❌ Owner user not found')
        return
      }

      console.log(`\n👤 Owner user:`)
      console.log(`   Name: ${owner.name}`)
      console.log(`   Email: ${owner.email}`)
      console.log(`   ID: ${owner.id}`)

      // Get Administrator role
      const adminRoleResult = await pool.query(`
        SELECT id, name FROM roles WHERE name = 'Administrator'
      `)

      if (adminRoleResult.rows.length === 0) {
        console.log('\n❌ Administrator role not found')
        return
      }

      const adminRole = adminRoleResult.rows[0]
      console.log(`\n🔑 Administrator role: ${adminRole.id}`)

      // Check if employee already exists for this user
      const existingEmployee = await pool.query(`
        SELECT id, "userId", "firstName", "roleId"
        FROM employees
        WHERE "userId" = $1
      `, [owner.id])

      if (existingEmployee.rows.length > 0) {
        console.log(`\n✅ Employee already exists for owner`)
        const emp = existingEmployee.rows[0]
        
        if (!emp.roleId) {
          console.log(`   ⚠️  Employee has no roleId, updating...`)
          await pool.query(`
            UPDATE employees
            SET "roleId" = $1, role = 'Administrator'
            WHERE id = $2
          `, [adminRole.id, emp.id])
          console.log(`   ✅ Updated employee with Administrator role`)
        } else {
          console.log(`   ✅ Employee already has roleId: ${emp.roleId}`)
        }
      } else {
        console.log(`\n🔧 Creating employee record for owner...`)
        
        const nameParts = owner.name?.split(' ') || ['Store', '59']
        const firstName = nameParts[0] || 'Store'
        const lastName = nameParts.slice(1).join(' ') || '59'
        
        await pool.query(`
          INSERT INTO employees (
            id, "userId", "firstName", "lastName", email,
            "roleId", role, "isActive", "createdAt", "updatedAt"
          ) VALUES (
            gen_random_uuid()::text,
            $1, $2, $3, $4,
            $5, 'Administrator', true,
            CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
          )
        `, [owner.id, firstName, lastName, owner.email, adminRole.id])
        
        console.log(`   ✅ Created employee: ${firstName} ${lastName}`)
      }

      // Verify final state
      const finalEmployees = await pool.query(`
        SELECT e.id, e."userId", e."firstName", e."lastName", e.email, e."roleId", r.name as role_name
        FROM employees e
        LEFT JOIN roles r ON e."roleId" = r.id
      `)

      console.log(`\n✅ Final employees state:`)
      finalEmployees.rows.forEach((emp) => {
        console.log(`  - ${emp.firstName} ${emp.lastName}: ${emp.role_name || 'NO ROLE'}`)
        console.log(`    userId: ${emp.userId}`)
        console.log(`    roleId: ${emp.roleId || 'NULL'}`)
      })

    } finally {
      await pool.end()
    }

    console.log('\n✅ Store 59 fixed!')

  } catch (error) {
    console.error('❌ Error:', error)
  } finally {
    await prisma.$disconnect()
  }
}

fixStore59Employee()
