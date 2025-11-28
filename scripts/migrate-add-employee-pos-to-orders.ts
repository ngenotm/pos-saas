/**
 * Migration Script: Add employeeId and posDeviceId to Orders Table
 * 
 * This script adds employeeId and posDeviceId columns to the orders table
 * for tracking which employee and POS device created each order.
 * 
 * Run with: npx tsx scripts/migrate-add-employee-pos-to-orders.ts
 */

import './load-env'
import mainPrisma from '../lib/prisma-main'
import { Pool } from 'pg'

interface Tenant {
  id: string
  name: string
  databaseUrl: string
}

async function migrateTenantDatabase(tenant: Tenant) {
  console.log(`\n🔄 Migrating tenant: ${tenant.name} (${tenant.id})`)

  const pool = new Pool({
    connectionString: tenant.databaseUrl,
  })

  try {
    // Check if columns already exist
    const checkColumnsQuery = `
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'orders' 
        AND column_name IN ('employeeId', 'posDeviceId')
    `
    const existingColumns = await pool.query(checkColumnsQuery)
    const existingColumnNames = existingColumns.rows.map((row) => row.column_name)

    console.log(`   📋 Existing columns: ${existingColumnNames.join(', ') || 'none'}`)

    // Add employeeId column if it doesn't exist
    if (!existingColumnNames.includes('employeeId')) {
      console.log('   ➕ Adding employeeId column...')
      await pool.query(`
        ALTER TABLE orders
        ADD COLUMN "employeeId" TEXT
      `)

      // Add foreign key constraint
      console.log('   🔗 Adding employeeId foreign key constraint...')
      await pool.query(`
        ALTER TABLE orders
        ADD CONSTRAINT "orders_employeeId_fkey" 
        FOREIGN KEY ("employeeId") 
        REFERENCES employees(id) 
        ON DELETE SET NULL
      `)

      // Add index
      console.log('   📇 Creating index on employeeId...')
      await pool.query(`
        CREATE INDEX IF NOT EXISTS "orders_employeeId_idx" 
        ON orders("employeeId")
      `)

      console.log('   ✅ employeeId column added successfully')
    } else {
      console.log('   ⏭️  employeeId column already exists')
    }

    // Add posDeviceId column if it doesn't exist
    if (!existingColumnNames.includes('posDeviceId')) {
      console.log('   ➕ Adding posDeviceId column...')
      await pool.query(`
        ALTER TABLE orders
        ADD COLUMN "posDeviceId" TEXT
      `)

      // Add foreign key constraint
      console.log('   🔗 Adding posDeviceId foreign key constraint...')
      await pool.query(`
        ALTER TABLE orders
        ADD CONSTRAINT "orders_posDeviceId_fkey" 
        FOREIGN KEY ("posDeviceId") 
        REFERENCES pos_devices(id) 
        ON DELETE SET NULL
      `)

      // Add index
      console.log('   📇 Creating index on posDeviceId...')
      await pool.query(`
        CREATE INDEX IF NOT EXISTS "orders_posDeviceId_idx" 
        ON orders("posDeviceId")
      `)

      console.log('   ✅ posDeviceId column added successfully')
    } else {
      console.log('   ⏭️  posDeviceId column already exists')
    }

    // Verify the migration
    const verifyQuery = `
      SELECT 
        column_name, 
        data_type, 
        is_nullable 
      FROM information_schema.columns 
      WHERE table_name = 'orders' 
        AND column_name IN ('employeeId', 'posDeviceId')
      ORDER BY column_name
    `
    const verification = await pool.query(verifyQuery)

    console.log('   📊 Verification:')
    verification.rows.forEach((row) => {
      console.log(`      - ${row.column_name}: ${row.data_type} (nullable: ${row.is_nullable})`)
    })

    console.log(`   ✅ Migration completed for ${tenant.name}`)
  } catch (error) {
    console.error(`   ❌ Error migrating ${tenant.name}:`, error)
    throw error
  } finally {
    await pool.end()
  }
}

async function main() {
  console.log('🚀 Starting migration: Add employeeId and posDeviceId to orders table')
  console.log('=' .repeat(80))

  try {
    // Fetch all tenants
    const tenants = await mainPrisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        databaseUrl: true,
      },
    })

    console.log(`\n📦 Found ${tenants.length} tenant(s) to migrate`)

    if (tenants.length === 0) {
      console.log('\n⚠️  No tenants found. Nothing to migrate.')
      return
    }

    // Migrate each tenant database
    let successCount = 0
    let errorCount = 0

    for (const tenant of tenants) {
      try {
        await migrateTenantDatabase(tenant)
        successCount++
      } catch (error) {
        errorCount++
        console.error(`\n❌ Failed to migrate tenant ${tenant.name}:`, error)
      }
    }

    console.log('\n' + '='.repeat(80))
    console.log('📊 Migration Summary:')
    console.log(`   ✅ Successful: ${successCount}`)
    console.log(`   ❌ Failed: ${errorCount}`)
    console.log(`   📦 Total: ${tenants.length}`)
    console.log('=' .repeat(80))

    if (errorCount === 0) {
      console.log('\n🎉 All tenant databases migrated successfully!')
    } else {
      console.log('\n⚠️  Some migrations failed. Please check the errors above.')
      process.exit(1)
    }
  } catch (error) {
    console.error('\n❌ Migration failed:', error)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

// Run the migration
main()
  .catch((error) => {
    console.error('Fatal error:', error)
    process.exit(1)
  })
