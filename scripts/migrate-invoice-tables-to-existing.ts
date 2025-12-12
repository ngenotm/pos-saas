/**
 * Migration Script: Add Invoice Tables to Existing Tenant Databases
 * 
 * This script adds invoice system tables to all existing tenant databases.
 * It includes:
 * - InvoiceStatus and InvoicePaymentStatus enums
 * - invoices table
 * - invoice_items table
 * - invoice_payments table
 * - All necessary indexes and foreign key constraints
 * - Invoices module to modules table
 * 
 * Usage:
 *   npx tsx scripts/migrate-invoice-tables-to-existing.ts
 */

import { Pool } from 'pg'
import { mainPrisma } from '@/lib/prisma-main'

interface Tenant {
  id: string
  name: string
  databaseUrl: string
}

async function migrateInvoiceTables(tenant: Tenant): Promise<void> {
  console.log(`\n📦 Migrating tenant: ${tenant.name} (${tenant.id})`)
  
  const pool = new Pool({ connectionString: tenant.databaseUrl })
  
  try {
    await pool.query('BEGIN')
    
    // ====================================
    // 0. CLEANUP FROM PREVIOUS FAILED RUNS
    // ====================================
    
    console.log('  ✓ Checking for existing invoice tables...')
    
    // Drop existing invoice tables if they exist (in reverse order due to foreign keys)
    await pool.query(`DROP TABLE IF EXISTS invoice_payments CASCADE`)
    await pool.query(`DROP TABLE IF EXISTS invoice_items CASCADE`)
    await pool.query(`DROP TABLE IF EXISTS invoices CASCADE`)
    
    // ====================================
    // 1. CREATE ENUM TYPES
    // ====================================
    
    console.log('  ✓ Creating enum types...')
    
    // Create Invoice Status enum
    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "InvoiceStatus" AS ENUM (
          'DRAFT',
          'SENT',
          'VIEWED',
          'PARTIALLY_PAID',
          'PAID',
          'OVERDUE',
          'VOID',
          'REFUNDED'
        );
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `)
    
    // Create Invoice Payment Status enum
    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "InvoicePaymentStatus" AS ENUM (
          'UNPAID',
          'PARTIALLY_PAID',
          'PAID',
          'OVERDUE',
          'REFUNDED'
        );
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `)
    
    // ====================================
    // 2. CREATE INVOICES TABLE
    // ====================================
    
    console.log('  ✓ Creating invoices table...')
    
    await pool.query(`
      CREATE TABLE IF NOT EXISTS invoices (
        id TEXT PRIMARY KEY,
        "invoiceNumber" TEXT UNIQUE NOT NULL,
        "orderId" TEXT UNIQUE,
        "customerId" TEXT,
        "storeId" TEXT NOT NULL,
        "invoiceDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "dueDate" TIMESTAMP(3),
        "billTo" TEXT,
        "billToEmail" TEXT,
        "billToPhone" TEXT,
        "billToAddress" TEXT,
        "billToCity" TEXT,
        "billToState" TEXT,
        "billToZipCode" TEXT,
        "billToCountry" TEXT,
        "billFrom" TEXT,
        "billFromEmail" TEXT,
        "billFromPhone" TEXT,
        "billFromAddress" TEXT,
        "billFromCity" TEXT,
        "billFromState" TEXT,
        "billFromZipCode" TEXT,
        "billFromCountry" TEXT,
        subtotal DECIMAL(10, 2) NOT NULL,
        "taxAmount" DECIMAL(10, 2) NOT NULL DEFAULT 0,
        "discountAmount" DECIMAL(10, 2) NOT NULL DEFAULT 0,
        "shippingAmount" DECIMAL(10, 2) NOT NULL DEFAULT 0,
        "tipAmount" DECIMAL(10, 2) NOT NULL DEFAULT 0,
        total DECIMAL(10, 2) NOT NULL,
        "amountPaid" DECIMAL(10, 2) NOT NULL DEFAULT 0,
        "amountDue" DECIMAL(10, 2) NOT NULL,
        status "InvoiceStatus" NOT NULL DEFAULT 'DRAFT',
        "paymentStatus" "InvoicePaymentStatus" NOT NULL DEFAULT 'UNPAID',
        notes TEXT,
        terms TEXT,
        footer TEXT,
        "issuedBy" TEXT,
        "sentAt" TIMESTAMP(3),
        "paidAt" TIMESTAMP(3),
        "voidedAt" TIMESTAMP(3),
        "voidedBy" TEXT,
        "voidReason" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `)
    
    // Add foreign key constraints if they don't exist
    const fkCheckResult = await pool.query(`
      SELECT constraint_name 
      FROM information_schema.table_constraints 
      WHERE table_name = 'invoices' 
      AND constraint_type = 'FOREIGN KEY'
    `)
    
    const existingFKs = fkCheckResult.rows.map(row => row.constraint_name)
    
    if (!existingFKs.includes('invoices_orderId_fkey')) {
      await pool.query(`
        ALTER TABLE invoices 
        ADD CONSTRAINT "invoices_orderId_fkey" 
        FOREIGN KEY ("orderId") REFERENCES orders(id) ON DELETE SET NULL
      `)
    }
    
    if (!existingFKs.includes('invoices_customerId_fkey')) {
      await pool.query(`
        ALTER TABLE invoices 
        ADD CONSTRAINT "invoices_customerId_fkey" 
        FOREIGN KEY ("customerId") REFERENCES customers(id) ON DELETE SET NULL
      `)
    }
    
    if (!existingFKs.includes('invoices_storeId_fkey')) {
      await pool.query(`
        ALTER TABLE invoices 
        ADD CONSTRAINT "invoices_storeId_fkey" 
        FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE RESTRICT
      `)
    }
    
    // Create indexes
    console.log('  ✓ Creating invoices indexes...')
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "invoices_invoiceNumber_idx" ON invoices("invoiceNumber")
    `)
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "invoices_orderId_idx" ON invoices("orderId")
    `)
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "invoices_customerId_idx" ON invoices("customerId")
    `)
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "invoices_storeId_idx" ON invoices("storeId")
    `)
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "invoices_status_idx" ON invoices("status")
    `)
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "invoices_paymentStatus_idx" ON invoices("paymentStatus")
    `)
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "invoices_invoiceDate_idx" ON invoices("invoiceDate")
    `)
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "invoices_dueDate_idx" ON invoices("dueDate")
    `)
    
    // ====================================
    // 3. CREATE INVOICE_ITEMS TABLE
    // ====================================
    
    console.log('  ✓ Creating invoice_items table...')
    
    await pool.query(`
      CREATE TABLE IF NOT EXISTS invoice_items (
        id TEXT PRIMARY KEY,
        "invoiceId" TEXT NOT NULL,
        "productId" TEXT,
        "variantCombinationId" TEXT,
        description TEXT NOT NULL,
        sku TEXT,
        quantity DECIMAL(10, 3) NOT NULL,
        "unitPrice" DECIMAL(10, 2) NOT NULL,
        "taxAmount" DECIMAL(10, 2) NOT NULL DEFAULT 0,
        "discountAmount" DECIMAL(10, 2) NOT NULL DEFAULT 0,
        total DECIMAL(10, 2) NOT NULL,
        "lineNumber" INTEGER NOT NULL,
        notes TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `)
    
    // Add foreign key constraints if they don't exist
    const itemsFkCheckResult = await pool.query(`
      SELECT constraint_name 
      FROM information_schema.table_constraints 
      WHERE table_name = 'invoice_items' 
      AND constraint_type = 'FOREIGN KEY'
    `)
    
    const existingItemsFKs = itemsFkCheckResult.rows.map(row => row.constraint_name)
    
    if (!existingItemsFKs.includes('invoice_items_invoiceId_fkey')) {
      await pool.query(`
        ALTER TABLE invoice_items 
        ADD CONSTRAINT "invoice_items_invoiceId_fkey" 
        FOREIGN KEY ("invoiceId") REFERENCES invoices(id) ON DELETE CASCADE
      `)
    }
    
    if (!existingItemsFKs.includes('invoice_items_productId_fkey')) {
      await pool.query(`
        ALTER TABLE invoice_items 
        ADD CONSTRAINT "invoice_items_productId_fkey" 
        FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE SET NULL
      `)
    }
    
    if (!existingItemsFKs.includes('invoice_items_variantCombinationId_fkey')) {
      await pool.query(`
        ALTER TABLE invoice_items 
        ADD CONSTRAINT "invoice_items_variantCombinationId_fkey" 
        FOREIGN KEY ("variantCombinationId") REFERENCES product_variant_combinations(id) ON DELETE SET NULL
      `)
    }
    
    // Create indexes
    console.log('  ✓ Creating invoice_items indexes...')
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "invoice_items_invoiceId_idx" ON invoice_items("invoiceId")
    `)
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "invoice_items_productId_idx" ON invoice_items("productId")
    `)
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "invoice_items_variantCombinationId_idx" ON invoice_items("variantCombinationId")
    `)
    
    // ====================================
    // 4. CREATE INVOICE_PAYMENTS TABLE
    // ====================================
    
    console.log('  ✓ Creating invoice_payments table...')
    
    await pool.query(`
      CREATE TABLE IF NOT EXISTS invoice_payments (
        id TEXT PRIMARY KEY,
        "invoiceId" TEXT NOT NULL,
        amount DECIMAL(10, 2) NOT NULL,
        "paymentMethodId" TEXT,
        "paymentMethod" TEXT NOT NULL,
        "paymentDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "transactionId" TEXT,
        reference TEXT,
        notes TEXT,
        status "PaymentStatus" NOT NULL DEFAULT 'COMPLETED',
        "createdBy" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `)
    
    // Add foreign key constraints if they don't exist
    const paymentsFkCheckResult = await pool.query(`
      SELECT constraint_name 
      FROM information_schema.table_constraints 
      WHERE table_name = 'invoice_payments' 
      AND constraint_type = 'FOREIGN KEY'
    `)
    
    const existingPaymentsFKs = paymentsFkCheckResult.rows.map(row => row.constraint_name)
    
    if (!existingPaymentsFKs.includes('invoice_payments_invoiceId_fkey')) {
      await pool.query(`
        ALTER TABLE invoice_payments 
        ADD CONSTRAINT "invoice_payments_invoiceId_fkey" 
        FOREIGN KEY ("invoiceId") REFERENCES invoices(id) ON DELETE CASCADE
      `)
    }
    
    if (!existingPaymentsFKs.includes('invoice_payments_paymentMethodId_fkey')) {
      await pool.query(`
        ALTER TABLE invoice_payments 
        ADD CONSTRAINT "invoice_payments_paymentMethodId_fkey" 
        FOREIGN KEY ("paymentMethodId") REFERENCES payment_methods(id) ON DELETE SET NULL
      `)
    }
    
    // Create indexes
    console.log('  ✓ Creating invoice_payments indexes...')
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "invoice_payments_invoiceId_idx" ON invoice_payments("invoiceId")
    `)
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "invoice_payments_paymentMethodId_idx" ON invoice_payments("paymentMethodId")
    `)
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "invoice_payments_paymentDate_idx" ON invoice_payments("paymentDate")
    `)
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "invoice_payments_status_idx" ON invoice_payments("status")
    `)
    
    // ====================================
    // 5. ADD INVOICES MODULE
    // ====================================
    
    console.log('  ✓ Adding invoices module...')
    
    // Check if invoices module already exists
    const moduleCheck = await pool.query(`
      SELECT id FROM modules WHERE name = 'invoices'
    `)
    
    if (moduleCheck.rows.length === 0) {
      await pool.query(`
        INSERT INTO modules (id, name, "displayName", description, category, "sortOrder", "isActive", "createdAt", "updatedAt")
        VALUES (
          gen_random_uuid()::text,
          'invoices',
          'Invoices',
          'Invoice and billing management',
          'sales',
          12,
          true,
          CURRENT_TIMESTAMP,
          CURRENT_TIMESTAMP
        )
      `)
      
      // Update sortOrder for modules after invoices
      await pool.query(`
        UPDATE modules 
        SET "sortOrder" = 13 
        WHERE name = 'promotions'
      `)
      
      await pool.query(`
        UPDATE modules 
        SET "sortOrder" = 14 
        WHERE name = 'sync'
      `)
      
      // ====================================
      // 6. ADD ROLE PERMISSIONS FOR INVOICES
      // ====================================
      
      console.log('  ✓ Adding role permissions for invoices...')
      
      // Get invoices module id
      const invoicesModule = await pool.query(`
        SELECT id FROM modules WHERE name = 'invoices'
      `)
      const invoicesModuleId = invoicesModule.rows[0].id
      
      // Add permissions for Administrator (full access)
      await pool.query(`
        INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin", "createdAt", "updatedAt")
        SELECT 
          gen_random_uuid()::text,
          r.id,
          $1,
          true,
          true,
          true,
          true,
          CURRENT_TIMESTAMP,
          CURRENT_TIMESTAMP
        FROM roles r
        WHERE r.name = 'Administrator'
        ON CONFLICT ("roleId", "moduleId") DO NOTHING
      `, [invoicesModuleId])
      
      // Add permissions for Store Manager (full access except admin)
      await pool.query(`
        INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin", "createdAt", "updatedAt")
        SELECT 
          gen_random_uuid()::text,
          r.id,
          $1,
          true,
          true,
          true,
          false,
          CURRENT_TIMESTAMP,
          CURRENT_TIMESTAMP
        FROM roles r
        WHERE r.name = 'Store Manager'
        ON CONFLICT ("roleId", "moduleId") DO NOTHING
      `, [invoicesModuleId])
      
      // Add permissions for Cashier (read + write)
      await pool.query(`
        INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin", "createdAt", "updatedAt")
        SELECT 
          gen_random_uuid()::text,
          r.id,
          $1,
          true,
          true,
          false,
          false,
          CURRENT_TIMESTAMP,
          CURRENT_TIMESTAMP
        FROM roles r
        WHERE r.name = 'Cashier'
        ON CONFLICT ("roleId", "moduleId") DO NOTHING
      `, [invoicesModuleId])
      
      // Add permissions for Sales Associate (read + write)
      await pool.query(`
        INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin", "createdAt", "updatedAt")
        SELECT 
          gen_random_uuid()::text,
          r.id,
          $1,
          true,
          true,
          false,
          false,
          CURRENT_TIMESTAMP,
          CURRENT_TIMESTAMP
        FROM roles r
        WHERE r.name = 'Sales Associate'
        ON CONFLICT ("roleId", "moduleId") DO NOTHING
      `, [invoicesModuleId])
      
      console.log('  ✓ Role permissions added successfully')
    } else {
      console.log('  ℹ Invoices module already exists, skipping...')
    }
    
    await pool.query('COMMIT')
    console.log(`✅ Migration completed successfully for ${tenant.name}`)
    
  } catch (error: any) {
    await pool.query('ROLLBACK')
    console.error(`❌ Migration failed for ${tenant.name}:`)
    console.error('Error:', error.message)
    if (error.position) {
      console.error('Position:', error.position)
    }
    console.error('Full error:', error)
    throw error
  } finally {
    await pool.end()
  }
}

async function main() {
  console.log('🚀 Starting invoice tables migration for all tenants...\n')
  
  try {
    // Fetch all active tenants
    const tenants = await mainPrisma.tenant.findMany({
      where: {
        status: 'ACTIVE',
      },
      select: {
        id: true,
        name: true,
        databaseUrl: true,
      },
    })
    
    console.log(`📊 Found ${tenants.length} active tenants\n`)
    
    if (tenants.length === 0) {
      console.log('⚠️  No active tenants found. Exiting...')
      return
    }
    
    let successCount = 0
    let failureCount = 0
    
    // Migrate each tenant
    for (const tenant of tenants) {
      try {
        await migrateInvoiceTables(tenant)
        successCount++
        
        // Add a small delay between migrations to avoid overwhelming the database
        await new Promise(resolve => setTimeout(resolve, 500))
      } catch (error) {
        console.error(`Failed to migrate tenant ${tenant.name}:`, error)
        failureCount++
        // Continue with next tenant
      }
    }
    
    // Summary
    console.log('\n' + '='.repeat(60))
    console.log('📈 MIGRATION SUMMARY')
    console.log('='.repeat(60))
    console.log(`✅ Successful: ${successCount}`)
    console.log(`❌ Failed: ${failureCount}`)
    console.log(`📊 Total: ${tenants.length}`)
    console.log('='.repeat(60))
    
    if (failureCount > 0) {
      console.log('\n⚠️  Some migrations failed. Please check the errors above.')
      process.exit(1)
    } else {
      console.log('\n🎉 All migrations completed successfully!')
    }
    
  } catch (error) {
    console.error('❌ Fatal error:', error)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

// Run the migration
main()
  .then(() => {
    console.log('\n✨ Migration script finished')
    process.exit(0)
  })
  .catch((error) => {
    console.error('\n💥 Migration script failed:', error)
    process.exit(1)
  })
