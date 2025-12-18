import { Pool } from 'pg'
import prisma from '../lib/prisma-main'

async function fixEmployeeRoles() {
  console.log('🔍 Checking employees without roles...\n')

  try {
    const tenants = await prisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        databaseUrl: true,
      },
    })

    if (tenants.length === 0) {
      console.log('❌ Store 59 not found')
      return
    }

    for (const tenant of tenants) {
      console.log(`\n📦 Checking tenant: ${tenant.name}`)
      console.log('─'.repeat(60))

      const pool = new Pool({
        connectionString: tenant.databaseUrl,
      })

      try {
        // Find employees without roleId
        const employeesWithoutRole = await pool.query(`
          SELECT id, "userId", "firstName", "lastName", email, role
          FROM employees
          WHERE "roleId" IS NULL
        `)

        console.log(`Found ${employeesWithoutRole.rows.length} employees without roleId`)

        if (employeesWithoutRole.rows.length > 0) {
          console.log('\nEmployees without roleId:')
          employeesWithoutRole.rows.forEach((emp) => {
            console.log(`  - ${emp.firstName} ${emp.lastName} (${emp.email})`)
            console.log(`    userId: ${emp.userId}`)
            console.log(`    role field: ${emp.role}`)
          })

          // Get all available roles
          const rolesResult = await pool.query(`
            SELECT id, name FROM roles ORDER BY name
          `)

          console.log('\nAvailable roles:')
          rolesResult.rows.forEach((role) => {
            console.log(`  - ${role.name} (${role.id})`)
          })

          // Fix: Assign Administrator role to employees without roleId
          const adminRole = rolesResult.rows.find(r => r.name === 'Administrator')
          
          if (adminRole) {
            console.log(`\n🔧 Assigning Administrator role to employees without roleId...`)
            
            for (const emp of employeesWithoutRole.rows) {
              await pool.query(`
                UPDATE employees
                SET "roleId" = $1, role = 'Administrator'
                WHERE id = $2
              `, [adminRole.id, emp.id])
              
              console.log(`  ✅ Updated ${emp.firstName} ${emp.lastName}`)
            }
          }
        } else {
          console.log('✅ All employees have roleId assigned')
          
          // Show all employees with their roles
          const allEmployees = await pool.query(`
            SELECT e.id, e."userId", e."firstName", e."lastName", e.email, e."roleId", r.name as role_name
            FROM employees e
            LEFT JOIN roles r ON e."roleId" = r.id
          `)
          
          console.log('\nAll employees:')
          allEmployees.rows.forEach((emp) => {
            console.log(`  - ${emp.firstName} ${emp.lastName}: ${emp.role_name || 'NO ROLE'}`)
          })
        }

      } finally {
        await pool.end()
      }
    }

  } catch (error) {
    console.error('❌ Error:', error)
  } finally {
    await prisma.$disconnect()
  }
}

fixEmployeeRoles()
