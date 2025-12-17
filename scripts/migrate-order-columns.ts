/**
 * Migration Script: Add Missing Order Columns to Existing Tenant Databases
 * 
 * This script adds missing columns to orders and order_items tables in all existing tenant databases.
 * It's safe to run multiple times (uses conditional ALTER statements).
 * 
 * Usage:
 *   npx tsx scripts/migrate-order-columns.ts
 * 
 * What it does:
 * 1. Connects to main database
 * 2. Gets all tenants with their database URLs
 * 3. For each tenant:
 *    - Adds missing columns to orders table (orderType, tableNumber, deliveryAddress, etc.)
 *    - Adds missing columns to order_items table (unitType, modifiers, etc.)
 *    - Creates indexes for new columns
 * 4. Reports success/failure for each tenant
 * 
 * Related:
 * - Schema: prisma/schema-tenant.prisma (Order, OrderItem models)
 */

// Load environment variables FIRST
import './load-env'

import mainPrisma from '../lib/prisma-main'
import { Pool } from 'pg'

interface Tenant {
  id: string
  name: string
  slug: string
  databaseUrl: string
}

async function migrateTenantDatabase(tenant: Tenant): Promise<void> {
  console.log(`\n� Migrating tenant: ${tenant.name} (${tenant.slug})`)
  
  const pool = new Pool({ connectionString: tenant.databaseUrl })
  
  try {
    // ====================================
    // ADD MISSING COLUMNS TO ORDERS TABLE
    // ====================================
    
    console.log('  🔄 Adding missing columns to orders table...')
    
    await pool.query(`
      DO $$ BEGIN
        -- Add orderType column
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'orders' AND column_name = 'orderType'
        ) THEN
          ALTER TABLE orders ADD COLUMN "orderType" "OrderType" NOT NULL DEFAULT 'WALK_IN';
        END IF;

        -- Add tableNumber column
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'orders' AND column_name = 'tableNumber'
        ) THEN
          ALTER TABLE orders ADD COLUMN "tableNumber" TEXT;
        END IF;

        -- Add guestCount column
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'orders' AND column_name = 'guestCount'
        ) THEN
          ALTER TABLE orders ADD COLUMN "guestCount" INTEGER;
        END IF;

        -- Add deliveryAddress column
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'orders' AND column_name = 'deliveryAddress'
        ) THEN
          ALTER TABLE orders ADD COLUMN "deliveryAddress" TEXT;
        END IF;

        -- Add deliveryFee column
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'orders' AND column_name = 'deliveryFee'
        ) THEN
          ALTER TABLE orders ADD COLUMN "deliveryFee" DECIMAL(10, 2) DEFAULT 0;
        END IF;

        -- Add deliveryOrderId column
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'orders' AND column_name = 'deliveryOrderId'
        ) THEN
          ALTER TABLE orders ADD COLUMN "deliveryOrderId" TEXT;
        END IF;

        -- Add isSuspended column
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'orders' AND column_name = 'isSuspended'
        ) THEN
          ALTER TABLE orders ADD COLUMN "isSuspended" BOOLEAN NOT NULL DEFAULT false;
        END IF;

        -- Add suspendedAt column
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'orders' AND column_name = 'suspendedAt'
        ) THEN
          ALTER TABLE orders ADD COLUMN "suspendedAt" TIMESTAMP(3);
        END IF;

        -- Add suspendedBy column
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'orders' AND column_name = 'suspendedBy'
        ) THEN
          ALTER TABLE orders ADD COLUMN "suspendedBy" TEXT;
        END IF;

        -- Add appliedCouponCode column
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'orders' AND column_name = 'appliedCouponCode'
        ) THEN
          ALTER TABLE orders ADD COLUMN "appliedCouponCode" TEXT;
        END IF;

        -- Add appliedGiftCardNumber column
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'orders' AND column_name = 'appliedGiftCardNumber'
        ) THEN
          ALTER TABLE orders ADD COLUMN "appliedGiftCardNumber" TEXT;
        END IF;
      END $$;
    `)

    console.log('  ✅ Orders table columns added')

    // ====================================
    // CREATE INDEXES FOR NEW COLUMNS
    // ====================================
    
    console.log('  🔄 Creating indexes for new columns...')

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "orders_orderType_idx" ON orders("orderType")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "orders_isSuspended_idx" ON orders("isSuspended")
    `)

    console.log('  ✅ Indexes created')

    // ====================================
    // ADD MISSING COLUMNS TO ORDER_ITEMS TABLE
    // ====================================
    
    console.log('  🔄 Adding missing columns to order_items table...')

    await pool.query(`
      DO $$ BEGIN
        -- Add unitType column
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'order_items' AND column_name = 'unitType'
        ) THEN
          ALTER TABLE order_items ADD COLUMN "unitType" TEXT DEFAULT 'piece';
        END IF;

        -- Add modifiers column
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'order_items' AND column_name = 'modifiers'
        ) THEN
          ALTER TABLE order_items ADD COLUMN modifiers TEXT;
        END IF;

        -- Add specialInstructions column
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'order_items' AND column_name = 'specialInstructions'
        ) THEN
          ALTER TABLE order_items ADD COLUMN "specialInstructions" TEXT;
        END IF;

        -- Add batchNumber column
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'order_items' AND column_name = 'batchNumber'
        ) THEN
          ALTER TABLE order_items ADD COLUMN "batchNumber" TEXT;
        END IF;

        -- Add serialNumber column
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'order_items' AND column_name = 'serialNumber'
        ) THEN
          ALTER TABLE order_items ADD COLUMN "serialNumber" TEXT;
        END IF;
      END $$;
    `)

    console.log('  ✅ Order items table columns added')

    console.log(`  ✅ Successfully migrated tenant: ${tenant.name}`)

  } catch (error: any) {
    console.error(`  ❌ Error migrating tenant ${tenant.name}:`, error.message)
    throw error
  } finally {
    await pool.end()
  }
}

async function main() {
  console.log('\n' + '='.repeat(60))
  console.log('🚀 Starting Order Columns Migration')
  console.log('='.repeat(60))

  try {
    // Get all tenants from main database
    const tenants = await mainPrisma.tenant.findMany({
      where: {
        status: 'ACTIVE'
      },
      select: {
        id: true,
        name: true,
        slug: true,
        databaseUrl: true
      }
    })

    console.log(`\n📊 Found ${tenants.length} active tenants to migrate`)

    if (tenants.length === 0) {
      console.log('\n⚠️  No active tenants found. Exiting.')
      return
    }

    let successCount = 0
    let failCount = 0
    const failedTenants: string[] = []

    // Migrate each tenant
    for (const tenant of tenants) {
      try {
        await migrateTenantDatabase(tenant)
        successCount++
      } catch (error) {
        failCount++
        failedTenants.push(tenant.name)
      }
    }

    // Print summary
    console.log('\n' + '='.repeat(60))
    console.log('\n📋 MIGRATION SUMMARY')
    console.log('='.repeat(60))
    console.log(`✅ Successful: ${successCount}`)
    console.log(`❌ Failed: ${failCount}`)
    
    if (failedTenants.length > 0) {
      console.log('\n❌ Failed tenants:')
      failedTenants.forEach(name => console.log(`   - ${name}`))
    }
    
    console.log('\n' + '='.repeat(60))
    console.log('\n🎉 Migration process completed!')
    
  } catch (error) {
    console.error('\n❌ Fatal error during migration:', error)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

// Run the migration
main()
  .then(() => {
    console.log('\n✅ Script finished successfully')
    process.exit(0)
  })
  .catch((error) => {
    console.error('\n❌ Script failed:', error)
    process.exit(1)
  })
