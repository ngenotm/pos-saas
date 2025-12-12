/**
 * Migration Script: Add Sales Order Tables to Existing Tenant Databases
 * 
 * This script adds the new sales order tables to all existing tenant databases.
 * It's safe to run multiple times (uses CREATE TABLE IF NOT EXISTS and conditional ALTER statements).
 * 
 * Usage:
 *   npx tsx scripts/migrate-sales-order-tables.ts
 * 
 * What it does:
 * 1. Connects to main database
 * 2. Gets all tenants with their database URLs
 * 3. For each tenant:
 *    - Creates SalesOrderStatus enum type
 *    - Creates sales_orders table
 *    - Creates sales_order_items table
 *    - Creates sales_order_item_taxes table
 *    - Adds salesOrderItemId column to inventory_transactions
 *    - Creates foreign key constraints and indexes
 * 4. Reports success/failure for each tenant
 * 
 * Related:
 * - Schema: prisma/schema-tenant.prisma (SalesOrder, SalesOrderItem, SalesOrderItemTax models)
 * - Documentation: docs/SALES_ORDER_SIMPLIFIED.md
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
  console.log(`\n📦 Migrating tenant: ${tenant.name} (${tenant.slug})`)
  
  const pool = new Pool({ connectionString: tenant.databaseUrl })
  
  try {
    // ====================================
    // CREATE ENUM TYPES
    // ====================================
    
    console.log('  🔄 Creating SalesOrderStatus enum...')
    
    // Sales Order Status enum
    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "SalesOrderStatus" AS ENUM (
          'DRAFT',
          'CONFIRMED',
          'PROCESSING',
          'PARTIALLY_DELIVERED',
          'DELIVERED',
          'INVOICED',
          'CANCELLED',
          'CLOSED'
        );
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `)

    console.log('  ✅ SalesOrderStatus enum created')

    // ====================================
    // CREATE SALES_ORDERS TABLE
    // ====================================
    
    console.log('  🔄 Creating sales_orders table...')
    
    await pool.query(`
      CREATE TABLE IF NOT EXISTS sales_orders (
        id TEXT PRIMARY KEY,
        "soNumber" TEXT NOT NULL,
        "customerId" TEXT NOT NULL,
        "storeId" TEXT NOT NULL,
        "orderDate" TIMESTAMP(3) NOT NULL,
        "deliveryDate" TIMESTAMP(3),
        "expectedDeliveryDate" TIMESTAMP(3),
        reference TEXT,
        subtotal DECIMAL(10, 2) NOT NULL,
        "taxAmount" DECIMAL(10, 2) NOT NULL,
        total DECIMAL(10, 2) NOT NULL,
        status "SalesOrderStatus" NOT NULL DEFAULT 'DRAFT',
        "invoiceId" TEXT,
        notes TEXT,
        "createdBy" TEXT,
        "approvedBy" TEXT,
        "approvedAt" TIMESTAMP(3),
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "sales_orders_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES customers(id) ON DELETE CASCADE,
        CONSTRAINT "sales_orders_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE,
        CONSTRAINT "sales_orders_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES invoices(id) ON DELETE SET NULL
      )
    `)

    // Add unique constraint if not exists
    await pool.query(`
      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.table_constraints 
          WHERE constraint_name = 'sales_orders_soNumber_storeId_key'
          AND table_name = 'sales_orders'
        ) THEN
          ALTER TABLE sales_orders ADD CONSTRAINT "sales_orders_soNumber_storeId_key" UNIQUE ("soNumber", "storeId");
        END IF;
      END $$;
    `)

    // Create indexes
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "sales_orders_customerId_idx" ON sales_orders("customerId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "sales_orders_storeId_idx" ON sales_orders("storeId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "sales_orders_orderDate_idx" ON sales_orders("orderDate")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "sales_orders_status_idx" ON sales_orders(status)
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "sales_orders_invoiceId_idx" ON sales_orders("invoiceId")
    `)

    console.log('  ✅ sales_orders table created')

    // ====================================
    // CREATE SALES_ORDER_ITEMS TABLE
    // ====================================
    
    console.log('  🔄 Creating sales_order_items table...')
    
    await pool.query(`
      CREATE TABLE IF NOT EXISTS sales_order_items (
        id TEXT PRIMARY KEY,
        "salesOrderId" TEXT NOT NULL,
        "productId" TEXT,
        "variantCombinationId" TEXT,
        description TEXT NOT NULL,
        quantity DECIMAL(10, 3) NOT NULL,
        "unitPrice" DECIMAL(10, 2) NOT NULL,
        "deliveredQty" DECIMAL(10, 3) NOT NULL DEFAULT 0,
        subtotal DECIMAL(10, 2) NOT NULL,
        "taxAmount" DECIMAL(10, 2) NOT NULL,
        total DECIMAL(10, 2) NOT NULL,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "sales_order_items_salesOrderId_fkey" FOREIGN KEY ("salesOrderId") REFERENCES sales_orders(id) ON DELETE CASCADE,
        CONSTRAINT "sales_order_items_productId_fkey" FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE SET NULL,
        CONSTRAINT "sales_order_items_variantCombinationId_fkey" FOREIGN KEY ("variantCombinationId") REFERENCES product_variant_combinations(id) ON DELETE SET NULL
      )
    `)

    // Create indexes
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "sales_order_items_salesOrderId_idx" ON sales_order_items("salesOrderId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "sales_order_items_productId_idx" ON sales_order_items("productId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "sales_order_items_variantCombinationId_idx" ON sales_order_items("variantCombinationId")
    `)

    console.log('  ✅ sales_order_items table created')

    // ====================================
    // CREATE SALES_ORDER_ITEM_TAXES TABLE
    // ====================================
    
    console.log('  🔄 Creating sales_order_item_taxes table...')
    
    await pool.query(`
      CREATE TABLE IF NOT EXISTS sales_order_item_taxes (
        id TEXT PRIMARY KEY,
        "soItemId" TEXT NOT NULL,
        "taxId" TEXT NOT NULL,
        "taxName" TEXT NOT NULL,
        "taxRate" DECIMAL(5, 2) NOT NULL,
        "taxType" "TaxType" NOT NULL,
        "taxAmount" DECIMAL(10, 2) NOT NULL,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "sales_order_item_taxes_soItemId_fkey" FOREIGN KEY ("soItemId") REFERENCES sales_order_items(id) ON DELETE CASCADE,
        CONSTRAINT "sales_order_item_taxes_taxId_fkey" FOREIGN KEY ("taxId") REFERENCES taxes(id) ON DELETE CASCADE
      )
    `)

    // Create indexes
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "sales_order_item_taxes_soItemId_idx" ON sales_order_item_taxes("soItemId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "sales_order_item_taxes_taxId_idx" ON sales_order_item_taxes("taxId")
    `)

    console.log('  ✅ sales_order_item_taxes table created')

    // ====================================
    // UPDATE INVENTORY_TRANSACTIONS TABLE
    // ====================================
    
    console.log('  🔄 Updating inventory_transactions table...')

    // Add salesOrderItemId column if it doesn't exist
    await pool.query(`
      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'inventory_transactions' AND column_name = 'salesOrderItemId'
        ) THEN
          ALTER TABLE inventory_transactions ADD COLUMN "salesOrderItemId" TEXT;
        END IF;
      END $$;
    `)

    // Add foreign key constraint if it doesn't exist
    await pool.query(`
      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.table_constraints 
          WHERE constraint_name = 'inventory_transactions_salesOrderItemId_fkey'
          AND table_name = 'inventory_transactions'
        ) THEN
          ALTER TABLE inventory_transactions ADD CONSTRAINT "inventory_transactions_salesOrderItemId_fkey" 
            FOREIGN KEY ("salesOrderItemId") REFERENCES sales_order_items(id) ON DELETE SET NULL;
        END IF;
      END $$;
    `)

    // Create index
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "inventory_transactions_salesOrderItemId_idx" ON inventory_transactions("salesOrderItemId")
    `)

    console.log('  ✅ inventory_transactions table updated')

    console.log(`\n✅ Successfully migrated tenant: ${tenant.name}`)
    
  } catch (error) {
    console.error(`\n❌ Error migrating tenant ${tenant.name}:`, error)
    throw error
  } finally {
    await pool.end()
  }
}

async function main() {
  console.log('🚀 Starting Sales Order Tables Migration for All Tenants...\n')
  console.log('=' .repeat(60))
  
  try {
    // Get all tenants from main database
    const tenants = await mainPrisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        databaseUrl: true,
      },
    })

    console.log(`\n📊 Found ${tenants.length} tenant(s) to migrate\n`)

    if (tenants.length === 0) {
      console.log('⚠️  No tenants found. Exiting.')
      return
    }

    // Migrate each tenant
    let successCount = 0
    let failCount = 0
    const failedTenants: string[] = []

    for (const tenant of tenants) {
      try {
        await migrateTenantDatabase(tenant)
        successCount++
      } catch (error) {
        failCount++
        failedTenants.push(tenant.name)
        console.error(`Failed to migrate ${tenant.name}:`, error)
        // Continue with next tenant instead of stopping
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
