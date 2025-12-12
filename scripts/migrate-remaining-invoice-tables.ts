import { Pool } from 'pg'
import prisma from '../lib/prisma-main'

interface Tenant {
  id: string
  name: string
  databaseUrl: string
}

// Tenants that need migration (from verification script)
const TENANTS_TO_MIGRATE = [
  'Store 23',
  'Store 27',
  'Store 28',
  'Store 31',
  'Store 34',
  'Store 45',
  'Store 46',
  'Store 47',
  'Store 48',
  'Store 49',
  'Store 50',
  'Store 51',
  'Store 56',
  'Store 57',
  'Store 58'
]

async function migrateInvoiceTables(tenant: Tenant, pool: Pool): Promise<void> {
  console.log(`\n📦 Migrating tenant: ${tenant.name} (${tenant.id})`)

  try {
    await pool.query('BEGIN')

    // Drop existing tables if they exist (cleanup from any partial migrations)
    console.log('  🧹 Cleaning up any existing invoice tables...')
    await pool.query(`DROP TABLE IF EXISTS invoice_payments CASCADE`)
    await pool.query(`DROP TABLE IF EXISTS invoice_items CASCADE`)
    await pool.query(`DROP TABLE IF EXISTS invoices CASCADE`)

    // Check if enum types exist, create if not
    console.log('  ✓ Creating enum types...')
    
    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "InvoiceStatus" AS ENUM (
          'DRAFT',
          'PENDING',
          'SENT',
          'VIEWED',
          'PARTIALLY_PAID',
          'PAID',
          'OVERDUE',
          'CANCELLED'
        );
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `)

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

    // Create invoices table
    console.log('  ✓ Creating invoices table...')
    await pool.query(`
      CREATE TABLE IF NOT EXISTS invoices (
        id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
        "invoiceNumber" TEXT NOT NULL UNIQUE,
        "customerId" TEXT,
        "storeId" TEXT NOT NULL,
        "orderId" TEXT,
        "invoiceDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "dueDate" TIMESTAMP(3) NOT NULL,
        status "InvoiceStatus" NOT NULL DEFAULT 'DRAFT',
        "paymentStatus" "InvoicePaymentStatus" NOT NULL DEFAULT 'UNPAID',
        "subtotal" DECIMAL(10,2) NOT NULL DEFAULT 0,
        tax DECIMAL(10,2) NOT NULL DEFAULT 0,
        "taxRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
        discount DECIMAL(10,2) NOT NULL DEFAULT 0,
        "discountType" TEXT,
        "shippingCost" DECIMAL(10,2) NOT NULL DEFAULT 0,
        total DECIMAL(10,2) NOT NULL DEFAULT 0,
        "amountPaid" DECIMAL(10,2) NOT NULL DEFAULT 0,
        "amountDue" DECIMAL(10,2) NOT NULL DEFAULT 0,
        currency TEXT NOT NULL DEFAULT 'IDR',
        notes TEXT,
        terms TEXT,
        "paymentTerms" TEXT,
        "billingName" TEXT,
        "billingEmail" TEXT,
        "billingPhone" TEXT,
        "billingAddress" TEXT,
        "billingCity" TEXT,
        "billingState" TEXT,
        "billingCountry" TEXT,
        "billingPostalCode" TEXT,
        "shippingName" TEXT,
        "shippingEmail" TEXT,
        "shippingPhone" TEXT,
        "shippingAddress" TEXT,
        "shippingCity" TEXT,
        "shippingState" TEXT,
        "shippingCountry" TEXT,
        "shippingPostalCode" TEXT,
        "createdBy" TEXT,
        "updatedBy" TEXT,
        "sentAt" TIMESTAMP(3),
        "sentBy" TEXT,
        "viewedAt" TIMESTAMP(3),
        "paidAt" TIMESTAMP(3),
        "cancelledAt" TIMESTAMP(3),
        "cancelledBy" TEXT,
        "cancellationReason" TEXT,
        "reminderSentAt" TIMESTAMP(3),
        "reminderCount" INTEGER NOT NULL DEFAULT 0,
        "lastPaymentDate" TIMESTAMP(3),
        "paymentMethod" TEXT,
        "transactionId" TEXT,
        "paymentNotes" TEXT,
        "isRecurring" BOOLEAN NOT NULL DEFAULT false,
        "recurringFrequency" TEXT,
        "recurringEndDate" TIMESTAMP(3),
        "parentInvoiceId" TEXT,
        "templateId" TEXT,
        metadata JSONB,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "invoices_customerId_fkey" FOREIGN KEY ("customerId") 
          REFERENCES customers(id) ON DELETE SET NULL ON UPDATE CASCADE,
        CONSTRAINT "invoices_storeId_fkey" FOREIGN KEY ("storeId") 
          REFERENCES stores(id) ON DELETE RESTRICT ON UPDATE CASCADE,
        CONSTRAINT "invoices_orderId_fkey" FOREIGN KEY ("orderId") 
          REFERENCES orders(id) ON DELETE SET NULL ON UPDATE CASCADE
      )
    `)

    // Create indexes for invoices
    console.log('  ✓ Creating invoices indexes...')
    await pool.query(`CREATE INDEX IF NOT EXISTS "invoices_invoiceNumber_idx" ON invoices("invoiceNumber")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "invoices_customerId_idx" ON invoices("customerId")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "invoices_storeId_idx" ON invoices("storeId")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "invoices_orderId_idx" ON invoices("orderId")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "invoices_status_idx" ON invoices("status")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "invoices_paymentStatus_idx" ON invoices("paymentStatus")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "invoices_invoiceDate_idx" ON invoices("invoiceDate")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "invoices_dueDate_idx" ON invoices("dueDate")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "invoices_createdAt_idx" ON invoices("createdAt")`)

    // Create invoice_items table
    console.log('  ✓ Creating invoice_items table...')
    await pool.query(`
      CREATE TABLE IF NOT EXISTS invoice_items (
        id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
        "invoiceId" TEXT NOT NULL,
        "productId" TEXT,
        description TEXT NOT NULL,
        sku TEXT,
        quantity DECIMAL(10,2) NOT NULL,
        "unitPrice" DECIMAL(10,2) NOT NULL,
        tax DECIMAL(10,2) NOT NULL DEFAULT 0,
        "taxRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
        discount DECIMAL(10,2) NOT NULL DEFAULT 0,
        "discountType" TEXT,
        total DECIMAL(10,2) NOT NULL,
        "sortOrder" INTEGER NOT NULL DEFAULT 0,
        notes TEXT,
        metadata JSONB,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "invoice_items_invoiceId_fkey" FOREIGN KEY ("invoiceId") 
          REFERENCES invoices(id) ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "invoice_items_productId_fkey" FOREIGN KEY ("productId") 
          REFERENCES products(id) ON DELETE SET NULL ON UPDATE CASCADE
      )
    `)

    // Create indexes for invoice_items
    console.log('  ✓ Creating invoice_items indexes...')
    await pool.query(`CREATE INDEX IF NOT EXISTS "invoice_items_invoiceId_idx" ON invoice_items("invoiceId")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "invoice_items_productId_idx" ON invoice_items("productId")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "invoice_items_sku_idx" ON invoice_items(sku)`)

    // Create invoice_payments table
    console.log('  ✓ Creating invoice_payments table...')
    await pool.query(`
      CREATE TABLE IF NOT EXISTS invoice_payments (
        id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
        "invoiceId" TEXT NOT NULL,
        amount DECIMAL(10,2) NOT NULL,
        "paymentDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "paymentMethod" TEXT NOT NULL,
        "transactionId" TEXT,
        reference TEXT,
        status "PaymentStatus" NOT NULL DEFAULT 'COMPLETED',
        notes TEXT,
        "createdBy" TEXT,
        metadata JSONB,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "invoice_payments_invoiceId_fkey" FOREIGN KEY ("invoiceId") 
          REFERENCES invoices(id) ON DELETE CASCADE ON UPDATE CASCADE
      )
    `)

    // Create indexes for invoice_payments
    console.log('  ✓ Creating invoice_payments indexes...')
    await pool.query(`CREATE INDEX IF NOT EXISTS "invoice_payments_invoiceId_idx" ON invoice_payments("invoiceId")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "invoice_payments_paymentDate_idx" ON invoice_payments("paymentDate")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "invoice_payments_transactionId_idx" ON invoice_payments("transactionId")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "invoice_payments_status_idx" ON invoice_payments("status")`)

    // Add invoices module to modules table
    console.log('  ✓ Adding invoices module...')
    await pool.query(`
      INSERT INTO modules (id, name, "displayName", description, category, "sortOrder")
      VALUES (
        gen_random_uuid()::text,
        'invoices',
        'Invoices',
        'Invoice and billing management',
        'sales',
        12
      )
      ON CONFLICT (name) DO NOTHING
    `)

    // Add role permissions for invoices module
    console.log('  ✓ Adding role permissions for invoices...')

    // Administrator - full access
    await pool.query(`
      WITH admin_role AS (
        SELECT id FROM roles WHERE name = 'Administrator'
      ),
      invoices_module AS (
        SELECT id FROM modules WHERE name = 'invoices'
      )
      INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
      SELECT 
        gen_random_uuid()::text,
        admin_role.id,
        invoices_module.id,
        true,
        true,
        true,
        true
      FROM admin_role, invoices_module
      WHERE EXISTS (SELECT 1 FROM admin_role)
        AND EXISTS (SELECT 1 FROM invoices_module)
      ON CONFLICT ("roleId", "moduleId") DO NOTHING
    `)

    // Store Manager - read, write, delete
    await pool.query(`
      WITH manager_role AS (
        SELECT id FROM roles WHERE name = 'Store Manager'
      ),
      invoices_module AS (
        SELECT id FROM modules WHERE name = 'invoices'
      )
      INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
      SELECT 
        gen_random_uuid()::text,
        manager_role.id,
        invoices_module.id,
        true,
        true,
        true,
        false
      FROM manager_role, invoices_module
      WHERE EXISTS (SELECT 1 FROM manager_role)
        AND EXISTS (SELECT 1 FROM invoices_module)
      ON CONFLICT ("roleId", "moduleId") DO NOTHING
    `)

    // Cashier - read, write
    await pool.query(`
      WITH cashier_role AS (
        SELECT id FROM roles WHERE name = 'Cashier'
      ),
      invoices_module AS (
        SELECT id FROM modules WHERE name = 'invoices'
      )
      INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
      SELECT 
        gen_random_uuid()::text,
        cashier_role.id,
        invoices_module.id,
        true,
        true,
        false,
        false
      FROM cashier_role, invoices_module
      WHERE EXISTS (SELECT 1 FROM cashier_role)
        AND EXISTS (SELECT 1 FROM invoices_module)
      ON CONFLICT ("roleId", "moduleId") DO NOTHING
    `)

    // Sales Associate - read, write
    await pool.query(`
      WITH sales_role AS (
        SELECT id FROM roles WHERE name = 'Sales Associate'
      ),
      invoices_module AS (
        SELECT id FROM modules WHERE name = 'invoices'
      )
      INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
      SELECT 
        gen_random_uuid()::text,
        sales_role.id,
        invoices_module.id,
        true,
        true,
        false,
        false
      FROM sales_role, invoices_module
      WHERE EXISTS (SELECT 1 FROM sales_role)
        AND EXISTS (SELECT 1 FROM invoices_module)
      ON CONFLICT ("roleId", "moduleId") DO NOTHING
    `)

    console.log('  ✓ Role permissions added successfully')

    await pool.query('COMMIT')
    console.log(`✅ Migration completed successfully for ${tenant.name}`)
  } catch (error) {
    await pool.query('ROLLBACK')
    throw error
  }
}

async function main() {
  console.log('🚀 Starting invoice tables migration for remaining tenants...\n')

  try {
    // Get only the tenants that need migration
    const tenants = await prisma.tenant.findMany({
      where: {
        name: {
          in: TENANTS_TO_MIGRATE
        }
      },
      select: {
        id: true,
        name: true,
        databaseUrl: true,
      },
    })

    console.log(`📊 Found ${tenants.length} tenants to migrate`)
    console.log(`Expected: ${TENANTS_TO_MIGRATE.length} tenants`)
    
    if (tenants.length < TENANTS_TO_MIGRATE.length) {
      const foundNames = tenants.map(t => t.name)
      const missing = TENANTS_TO_MIGRATE.filter(name => !foundNames.includes(name))
      console.log(`⚠️  Missing tenants: ${missing.join(', ')}\n`)
    }

    let successCount = 0
    let failCount = 0
    const failedTenants: Array<{ name: string; error: string }> = []

    for (const tenant of tenants) {
      const pool = new Pool({
        connectionString: tenant.databaseUrl,
      })

      try {
        await migrateInvoiceTables(tenant, pool)
        successCount++
      } catch (error) {
        console.error(`❌ Failed to migrate ${tenant.name}:`, error)
        failedTenants.push({
          name: tenant.name,
          error: error instanceof Error ? error.message : String(error),
        })
        failCount++
      } finally {
        await pool.end()
      }
    }

    // Print summary
    console.log('\n' + '='.repeat(60))
    console.log('📈 MIGRATION SUMMARY')
    console.log('='.repeat(60))
    console.log(`✅ Successful: ${successCount}`)
    console.log(`❌ Failed: ${failCount}`)
    console.log(`📊 Total: ${tenants.length}`)
    console.log('='.repeat(60))

    if (failedTenants.length > 0) {
      console.log('\n❌ Failed tenants:')
      failedTenants.forEach(({ name, error }) => {
        console.log(`  - ${name}: ${error}`)
      })
    } else {
      console.log('\n🎉 All migrations completed successfully!')
    }
  } catch (error) {
    console.error('❌ Fatal error:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

main()
