import './load-env'
import mainPrisma from '../lib/prisma-main'
import { Pool } from 'pg'

async function migrateEmployeeAllowedStores() {
  console.log('🚀 Starting employee allowed stores migration...\n')

  try {
    const tenants = await mainPrisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        databaseUrl: true,
      },
    })

    console.log(`📦 Found ${tenants.length} tenants\n`)

    let successCount = 0
    let failedCount = 0

    for (const tenant of tenants) {
      // Skip tenants without database URL
      if (!tenant.databaseUrl) {
        console.log(`⏭️  Skipping tenant ${tenant.name} (no database URL)\n`)
        continue
      }

      try {
        console.log(`🔄 Migrating tenant: ${tenant.name} (${tenant.id})`)

        const pool = new Pool({
          connectionString: tenant.databaseUrl!,
        })

        try {
          // Check if column exists
          const columnCheck = await pool.query(`
            SELECT EXISTS (
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'employees' 
              AND column_name = 'allowedStoreIds'
            ) as exists
          `)

          if (columnCheck.rows[0].exists) {
            console.log('  ℹ️  allowedStoreIds column already exists, skipping')
          } else {
            console.log('  📝 Adding allowedStoreIds column to employees table...')
            
            // Add the column with default empty array
            await pool.query(`
              ALTER TABLE employees 
              ADD COLUMN "allowedStoreIds" TEXT[] NOT NULL DEFAULT '{}'
            `)
            
            console.log('  ✅ allowedStoreIds column added successfully')
          }

          console.log(`✅ Successfully migrated tenant: ${tenant.name}\n`)
          successCount++

        } finally {
          await pool.end()
        }

      } catch (error: any) {
        console.error(`❌ Error migrating tenant ${tenant.name}:`, error.message)
        failedCount++
        console.log()
      }
    }

    console.log('\n📊 Migration Summary:')
    console.log(`  ✅ Successful: ${successCount}`)
    console.log(`  ❌ Failed: ${failedCount}`)
    console.log(`  📦 Total: ${tenants.length}`)
    console.log('\n💡 Note: All employees now have empty allowedStoreIds array (access to all stores)')
    console.log('   Update specific employees to restrict their store access.')

  } catch (error) {
    console.error('❌ Migration failed:', error)
    throw error
  } finally {
    await mainPrisma.$disconnect()
  }
}

migrateEmployeeAllowedStores()
  .then(() => {
    console.log('\n✅ Migration completed!')
    process.exit(0)
  })
  .catch((error) => {
    console.error('\n❌ Migration failed:', error)
    process.exit(1)
  })
