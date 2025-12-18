/**
 * Migration Script: Add Bill and Purchase Order Tables to Existing Tenant Databases
 * 
 * This script adds the new supplier, bill, and purchase order tables to all existing tenant databases.
 * It's safe to run multiple times (uses CREATE TABLE IF NOT EXISTS).
 * 
 * Usage:
 *   npx tsx scripts/migrate-bill-purchase-order.ts
 * 
 * What it does:
 * 1. Connects to main database
 * 2. Gets all tenants with their database URLs
 * 3. For each tenant:
 *    - Creates new enum types (BillStatus, BillPaymentStatus, PurchaseOrderStatus)
 *    - Creates new tables (suppliers, bills, bill_items, etc.)
 *    - Creates indexes for performance
 *    - Creates invoice_item_taxes table for multi-tax support on invoices
 * 4. Reports success/failure for each tenant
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
    
    console.log('  🔄 Creating enum types...')
    
    // Bill Status enum
    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "BillStatus" AS ENUM (
          'DRAFT',
          'RECEIVED',
          'PARTIALLY_PAID',
          'PAID',
          'OVERDUE',
          'VOID',
          'DISPUTED'
        );
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `)

    // Bill Payment Status enum
    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "BillPaymentStatus" AS ENUM (
          'UNPAID',
          'PARTIALLY_PAID',
          'PAID',
          'OVERDUE'
        );
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `)

    // Purchase Order Status enum
    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "PurchaseOrderStatus" AS ENUM (
          'DRAFT',
          'SUBMITTED',
          'CONFIRMED',
          'PARTIALLY_RECEIVED',
          'RECEIVED',
          'CANCELLED',
          'CLOSED'
        );
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `)

    console.log('  ✅ Enum types created')

    // ====================================
    // CREATE INVOICE ITEM TAX TABLE
    // ====================================
    
    console.log('  🔄 Creating invoice_item_taxes table...')

    await pool.query(`
      CREATE TABLE IF NOT EXISTS invoice_item_taxes (
        id TEXT PRIMARY KEY,
        "invoiceItemId" TEXT NOT NULL,
        "taxId" TEXT NOT NULL,
        "taxName" TEXT NOT NULL,
        "taxRate" DECIMAL(5, 2) NOT NULL,
        "taxType" "TaxType" NOT NULL,
        "taxAmount" DECIMAL(10, 2) NOT NULL,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "invoice_item_taxes_invoiceItemId_fkey" FOREIGN KEY ("invoiceItemId") REFERENCES invoice_items(id) ON DELETE CASCADE,
        CONSTRAINT "invoice_item_taxes_taxId_fkey" FOREIGN KEY ("taxId") REFERENCES taxes(id) ON DELETE CASCADE
      )
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "invoice_item_taxes_invoiceItemId_idx" ON invoice_item_taxes("invoiceItemId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "invoice_item_taxes_taxId_idx" ON invoice_item_taxes("taxId")
    `)

    console.log('  ✅ Invoice item tax table created')

    // ====================================
    // CREATE SUPPLIER TABLE
    // ====================================
    
    console.log('  🔄 Creating suppliers table...')

    await pool.query(`
      CREATE TABLE IF NOT EXISTS suppliers (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT,
        phone TEXT,
        address TEXT,
        city TEXT,
        state TEXT,
        "zipCode" TEXT,
        country TEXT,
        "taxId" TEXT,
        "registrationNo" TEXT,
        "paymentTerms" TEXT,
        "creditLimit" DECIMAL(10, 2),
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        notes TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `)

    console.log('  ✅ Suppliers table created')

    // ====================================
    // CREATE BILLS TABLE
    // ====================================
    
    console.log('  🔄 Creating bills table...')

    await pool.query(`
      CREATE TABLE IF NOT EXISTS bills (
        id TEXT PRIMARY KEY,
        "billNumber" TEXT NOT NULL,
        "supplierId" TEXT NOT NULL,
        "storeId" TEXT NOT NULL,
        "billDate" TIMESTAMP(3) NOT NULL,
        "dueDate" TIMESTAMP(3),
        reference TEXT,
        subtotal DECIMAL(10, 2) NOT NULL,
        "taxAmount" DECIMAL(10, 2) NOT NULL,
        total DECIMAL(10, 2) NOT NULL,
        "paidAmount" DECIMAL(10, 2) NOT NULL DEFAULT 0,
        "balanceDue" DECIMAL(10, 2) NOT NULL,
        status "BillStatus" NOT NULL DEFAULT 'DRAFT',
        "paymentStatus" "BillPaymentStatus" NOT NULL DEFAULT 'UNPAID',
        notes TEXT,
        "createdBy" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "bills_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES suppliers(id) ON DELETE CASCADE,
        CONSTRAINT "bills_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE
      )
    `)

    // Add unique constraint if it doesn't exist
    await pool.query(`
      DO $$ BEGIN
        ALTER TABLE bills ADD CONSTRAINT "bills_billNumber_storeId_key" UNIQUE ("billNumber", "storeId");
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "bills_supplierId_idx" ON bills("supplierId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "bills_storeId_idx" ON bills("storeId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "bills_billDate_idx" ON bills("billDate")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "bills_status_idx" ON bills(status)
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "bills_paymentStatus_idx" ON bills("paymentStatus")
    `)

    console.log('  ✅ Bills table created')

    // ====================================
    // CREATE BILL ITEMS TABLE
    // ====================================
    
    console.log('  🔄 Creating bill_items table...')

    await pool.query(`
      CREATE TABLE IF NOT EXISTS bill_items (
        id TEXT PRIMARY KEY,
        "billId" TEXT NOT NULL,
        "productId" TEXT,
        description TEXT NOT NULL,
        quantity DECIMAL(10, 3) NOT NULL,
        "unitPrice" DECIMAL(10, 2) NOT NULL,
        subtotal DECIMAL(10, 2) NOT NULL,
        "taxAmount" DECIMAL(10, 2) NOT NULL,
        total DECIMAL(10, 2) NOT NULL,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "bill_items_billId_fkey" FOREIGN KEY ("billId") REFERENCES bills(id) ON DELETE CASCADE,
        CONSTRAINT "bill_items_productId_fkey" FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE SET NULL
      )
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "bill_items_billId_idx" ON bill_items("billId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "bill_items_productId_idx" ON bill_items("productId")
    `)

    console.log('  ✅ Bill items table created')

    // ====================================
    // CREATE BILL ITEM TAXES TABLE
    // ====================================
    
    console.log('  🔄 Creating bill_item_taxes table...')

    await pool.query(`
      CREATE TABLE IF NOT EXISTS bill_item_taxes (
        id TEXT PRIMARY KEY,
        "billItemId" TEXT NOT NULL,
        "taxId" TEXT NOT NULL,
        "taxName" TEXT NOT NULL,
        "taxRate" DECIMAL(5, 2) NOT NULL,
        "taxType" "TaxType" NOT NULL,
        "taxAmount" DECIMAL(10, 2) NOT NULL,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "bill_item_taxes_billItemId_fkey" FOREIGN KEY ("billItemId") REFERENCES bill_items(id) ON DELETE CASCADE,
        CONSTRAINT "bill_item_taxes_taxId_fkey" FOREIGN KEY ("taxId") REFERENCES taxes(id) ON DELETE CASCADE
      )
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "bill_item_taxes_billItemId_idx" ON bill_item_taxes("billItemId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "bill_item_taxes_taxId_idx" ON bill_item_taxes("taxId")
    `)

    console.log('  ✅ Bill item taxes table created')

    // ====================================
    // CREATE BILL PAYMENTS TABLE
    // ====================================
    
    console.log('  🔄 Creating bill_payments table...')

    await pool.query(`
      CREATE TABLE IF NOT EXISTS bill_payments (
        id TEXT PRIMARY KEY,
        "billId" TEXT NOT NULL,
        "paymentMethodId" TEXT,
        amount DECIMAL(10, 2) NOT NULL,
        "paymentDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "transactionId" TEXT,
        reference TEXT,
        notes TEXT,
        status "PaymentStatus" NOT NULL DEFAULT 'COMPLETED',
        "createdBy" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "bill_payments_billId_fkey" FOREIGN KEY ("billId") REFERENCES bills(id) ON DELETE CASCADE,
        CONSTRAINT "bill_payments_paymentMethodId_fkey" FOREIGN KEY ("paymentMethodId") REFERENCES payment_methods(id) ON DELETE SET NULL
      )
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "bill_payments_billId_idx" ON bill_payments("billId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "bill_payments_paymentMethodId_idx" ON bill_payments("paymentMethodId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "bill_payments_paymentDate_idx" ON bill_payments("paymentDate")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "bill_payments_status_idx" ON bill_payments(status)
    `)

    console.log('  ✅ Bill payments table created')

    // ====================================
    // CREATE PURCHASE ORDERS TABLE
    // ====================================
    
    console.log('  🔄 Creating purchase_orders table...')

    await pool.query(`
      CREATE TABLE IF NOT EXISTS purchase_orders (
        id TEXT PRIMARY KEY,
        "poNumber" TEXT NOT NULL,
        "supplierId" TEXT NOT NULL,
        "storeId" TEXT NOT NULL,
        "orderDate" TIMESTAMP(3) NOT NULL,
        "expectedDate" TIMESTAMP(3),
        "receivedDate" TIMESTAMP(3),
        reference TEXT,
        subtotal DECIMAL(10, 2) NOT NULL,
        "taxAmount" DECIMAL(10, 2) NOT NULL,
        total DECIMAL(10, 2) NOT NULL,
        status "PurchaseOrderStatus" NOT NULL DEFAULT 'DRAFT',
        notes TEXT,
        "createdBy" TEXT,
        "approvedBy" TEXT,
        "approvedAt" TIMESTAMP(3),
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "purchase_orders_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES suppliers(id) ON DELETE CASCADE,
        CONSTRAINT "purchase_orders_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE
      )
    `)

    // Add unique constraint if it doesn't exist
    await pool.query(`
      DO $$ BEGIN
        ALTER TABLE purchase_orders ADD CONSTRAINT "purchase_orders_poNumber_storeId_key" UNIQUE ("poNumber", "storeId");
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "purchase_orders_supplierId_idx" ON purchase_orders("supplierId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "purchase_orders_storeId_idx" ON purchase_orders("storeId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "purchase_orders_orderDate_idx" ON purchase_orders("orderDate")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "purchase_orders_status_idx" ON purchase_orders(status)
    `)

    console.log('  ✅ Purchase orders table created')

    // ====================================
    // CREATE PURCHASE ORDER ITEMS TABLE
    // ====================================
    
    console.log('  🔄 Creating purchase_order_items table...')

    await pool.query(`
      CREATE TABLE IF NOT EXISTS purchase_order_items (
        id TEXT PRIMARY KEY,
        "purchaseOrderId" TEXT NOT NULL,
        "productId" TEXT,
        description TEXT NOT NULL,
        quantity DECIMAL(10, 3) NOT NULL,
        "unitPrice" DECIMAL(10, 2) NOT NULL,
        "receivedQty" DECIMAL(10, 3) NOT NULL DEFAULT 0,
        subtotal DECIMAL(10, 2) NOT NULL,
        "taxAmount" DECIMAL(10, 2) NOT NULL,
        total DECIMAL(10, 2) NOT NULL,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "purchase_order_items_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES purchase_orders(id) ON DELETE CASCADE,
        CONSTRAINT "purchase_order_items_productId_fkey" FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE SET NULL
      )
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "purchase_order_items_purchaseOrderId_idx" ON purchase_order_items("purchaseOrderId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "purchase_order_items_productId_idx" ON purchase_order_items("productId")
    `)

    console.log('  ✅ Purchase order items table created')

    // ====================================
    // CREATE PURCHASE ORDER ITEM TAXES TABLE
    // ====================================
    
    console.log('  🔄 Creating purchase_order_item_taxes table...')

    await pool.query(`
      CREATE TABLE IF NOT EXISTS purchase_order_item_taxes (
        id TEXT PRIMARY KEY,
        "poItemId" TEXT NOT NULL,
        "taxId" TEXT NOT NULL,
        "taxName" TEXT NOT NULL,
        "taxRate" DECIMAL(5, 2) NOT NULL,
        "taxType" "TaxType" NOT NULL,
        "taxAmount" DECIMAL(10, 2) NOT NULL,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "purchase_order_item_taxes_poItemId_fkey" FOREIGN KEY ("poItemId") REFERENCES purchase_order_items(id) ON DELETE CASCADE,
        CONSTRAINT "purchase_order_item_taxes_taxId_fkey" FOREIGN KEY ("taxId") REFERENCES taxes(id) ON DELETE CASCADE
      )
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "purchase_order_item_taxes_poItemId_idx" ON purchase_order_item_taxes("poItemId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "purchase_order_item_taxes_taxId_idx" ON purchase_order_item_taxes("taxId")
    `)

    console.log('  ✅ Purchase order item taxes table created')

    console.log(`  ✅ Migration completed for ${tenant.name}`)
    
  } catch (error) {
    console.error(`  ❌ Error migrating ${tenant.name}:`, error)
    throw error
  } finally {
    await pool.end()
  }
}

async function main() {
  console.log('🚀 Starting Bill & Purchase Order Migration')
  console.log('============================================\n')

  try {
    // Get all tenants from main database
    const tenants = await mainPrisma.tenant.findMany({
      where: {
        status: {
          in: ['ACTIVE', 'TRIAL'], // Include both active and trial tenants
        },
      },
      select: {
        id: true,
        name: true,
        slug: true,
        databaseUrl: true,
      },
    })

    if (tenants.length === 0) {
      console.log('⚠️  No active or trial tenants found')
      return
    }

    console.log(`📊 Found ${tenants.length} active tenant(s)\n`)

    let successCount = 0
    let failureCount = 0
    const failures: string[] = []

    // Migrate each tenant
    for (const tenant of tenants) {
      try {
        await migrateTenantDatabase(tenant)
        successCount++
      } catch (error) {
        failureCount++
        failures.push(tenant.name)
        console.error(`❌ Failed to migrate ${tenant.name}`)
      }
    }

    // Summary
    console.log('\n============================================')
    console.log('📊 Migration Summary')
    console.log('============================================')
    console.log(`✅ Successful: ${successCount}/${tenants.length}`)
    console.log(`❌ Failed: ${failureCount}/${tenants.length}`)
    
    if (failures.length > 0) {
      console.log('\n❌ Failed tenants:')
      failures.forEach(name => console.log(`   - ${name}`))
    }

    console.log('\n✅ Migration process completed!')
    
  } catch (error) {
    console.error('❌ Fatal error:', error)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

// Run the migration
main()
  .catch((error) => {
    console.error('❌ Unhandled error:', error)
    process.exit(1)
  })
