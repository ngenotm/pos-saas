/**
 * Add variantCombinationId Columns
 * 
 * This script adds the variantCombinationId column to:
 * - order_items table
 * - inventory_transactions table
 * 
 * Usage:
 *   npx tsx scripts/add-variant-combination-columns.ts
 */

import { Pool } from 'pg'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

interface Tenant {
  id: string
  name: string
  databaseName: string
  databaseUrl: string
}

async function migrateTenant(tenant: Tenant) {
  const pool = new Pool({
    connectionString: tenant.databaseUrl,
  })

  try {
    console.log(`\n📦 Migrating ${tenant.name} (${tenant.databaseName})...`)

    // Check if product_variant_combinations table exists
    const combinationsCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_name = 'product_variant_combinations'
      )
    `)

    if (!combinationsCheck.rows[0].exists) {
      console.log(`  ⏭️  product_variant_combinations table doesn't exist, skipping...`)
      return
    }

    // Add variantCombinationId to order_items
    const orderItemsCheck = await pool.query(`
      SELECT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'order_items' AND column_name = 'variantCombinationId'
      )
    `)

    if (!orderItemsCheck.rows[0].exists) {
      console.log(`  📝 Adding variantCombinationId to order_items...`)
      
      await pool.query(`
        ALTER TABLE order_items ADD COLUMN "variantCombinationId" TEXT
      `)
      
      await pool.query(`
        ALTER TABLE order_items ADD CONSTRAINT "order_items_variantCombinationId_fkey" 
          FOREIGN KEY ("variantCombinationId") REFERENCES product_variant_combinations(id) ON DELETE SET NULL
      `)
      
      await pool.query(`
        CREATE INDEX IF NOT EXISTS "order_items_variantCombinationId_idx" ON order_items("variantCombinationId")
      `)
      
      console.log(`  ✅ Added variantCombinationId to order_items`)
    } else {
      console.log(`  ⏭️  order_items already has variantCombinationId`)
    }

    // Add variantCombinationId to inventory_transactions
    const inventoryCheck = await pool.query(`
      SELECT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'inventory_transactions' AND column_name = 'variantCombinationId'
      )
    `)

    if (!inventoryCheck.rows[0].exists) {
      console.log(`  📝 Adding variantCombinationId to inventory_transactions...`)
      
      await pool.query(`
        ALTER TABLE inventory_transactions ADD COLUMN "variantCombinationId" TEXT
      `)
      
      await pool.query(`
        ALTER TABLE inventory_transactions ADD CONSTRAINT "inventory_transactions_variantCombinationId_fkey" 
          FOREIGN KEY ("variantCombinationId") REFERENCES product_variant_combinations(id) ON DELETE CASCADE
      `)
      
      await pool.query(`
        CREATE INDEX IF NOT EXISTS "inventory_transactions_variantCombinationId_idx" ON inventory_transactions("variantCombinationId")
      `)
      
      console.log(`  ✅ Added variantCombinationId to inventory_transactions`)
    } else {
      console.log(`  ⏭️  inventory_transactions already has variantCombinationId`)
    }

    console.log(`✅ ${tenant.name} migration completed successfully`)

  } catch (error) {
    console.error(`❌ Error migrating ${tenant.name}:`, error)
    throw error
  } finally {
    await pool.end()
  }
}

async function main() {
  const mainDatabaseUrl = process.env.MAIN_DATABASE_URL
  
  if (!mainDatabaseUrl) {
    throw new Error('MAIN_DATABASE_URL environment variable is not set')
  }

  const mainPool = new Pool({
    connectionString: mainDatabaseUrl,
  })

  try {
    console.log('🚀 Starting variantCombinationId column migration...')
    
    // Fetch all tenants from main database
    console.log('🔍 Fetching all tenants from main database...')
    const tenantsResult = await mainPool.query<Tenant>(`
      SELECT id, name, "databaseName", "databaseUrl"
      FROM tenants
    `)
    
    const tenants = tenantsResult.rows
    console.log(`📊 Tenants to migrate: ${tenants.length}`)

    for (const tenant of tenants) {
      await migrateTenant(tenant)
    }

    console.log('\n✅ All tenants migrated successfully!')
    console.log('\n📝 Summary:')
    console.log('   - Added variantCombinationId to order_items table')
    console.log('   - Added variantCombinationId to inventory_transactions table')
    console.log('   - Created indexes and foreign key constraints')
    
  } finally {
    await mainPool.end()
  }
}

main()
  .then(() => {
    console.log('\n✨ Migration completed!')
    process.exit(0)
  })
  .catch((error) => {
    console.error('\n❌ Migration failed:', error)
    process.exit(1)
  })
