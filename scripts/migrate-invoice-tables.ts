/**
 * Migrate tenant databases to add Invoice, InvoiceItem, and InvoicePayment tables
 * This script adds the complete invoice and billing system to tenant databases
 */
import { config } from 'dotenv'
import { resolve } from 'path'
import { Pool } from 'pg'

// Load environment
config({ path: resolve(process.cwd(), '.env.local') })
config({ path: resolve(process.cwd(), '.env') })

async function migrateTenantInvoiceTables(tenantDbUrl: string, tenantName: string): Promise<boolean> {
  const pool = new Pool({ connectionString: tenantDbUrl })
  
  try {
    console.log(`🔄 Migrating ${tenantName}...`)
    
    await pool.query('BEGIN')
    
    // 1. Create InvoiceStatus enum
    console.log(`   📝 Creating InvoiceStatus enum...`)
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
    
    // 2. Create InvoicePaymentStatus enum
    console.log(`   📝 Creating InvoicePaymentStatus enum...`)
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
    
    // 3. Create invoices table
    console.log(`   📝 Creating invoices table...`)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS "invoices" (
        "id" TEXT NOT NULL,
        "invoiceNumber" TEXT NOT NULL,
        "invoiceDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "dueDate" TIMESTAMP(3),
        
        -- Relations
        "customerId" TEXT,
        "orderId" TEXT,
        "storeId" TEXT NOT NULL,
        
        -- Billing Address
        "billTo" TEXT,
        "billToEmail" TEXT,
        "billToPhone" TEXT,
        "billToAddress" TEXT,
        "billToCity" TEXT,
        "billToState" TEXT,
        "billToZipCode" TEXT,
        "billToCountry" TEXT,
        
        -- Business/From Address
        "billFrom" TEXT,
        "billFromEmail" TEXT,
        "billFromPhone" TEXT,
        "billFromAddress" TEXT,
        "billFromCity" TEXT,
        "billFromState" TEXT,
        "billFromZipCode" TEXT,
        "billFromCountry" TEXT,
        
        -- Amounts
        "subtotal" DECIMAL(10,2) NOT NULL,
        "taxAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
        "discountAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
        "shippingAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
        "tipAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
        "total" DECIMAL(10,2) NOT NULL,
        "amountPaid" DECIMAL(10,2) NOT NULL DEFAULT 0,
        "amountDue" DECIMAL(10,2) NOT NULL,
        
        -- Status
        "status" "InvoiceStatus" NOT NULL DEFAULT 'DRAFT',
        "paymentStatus" "InvoicePaymentStatus" NOT NULL DEFAULT 'UNPAID',
        
        -- Additional Info
        "notes" TEXT,
        "terms" TEXT,
        "footer" TEXT,
        
        -- Metadata
        "issuedBy" TEXT,
        "sentAt" TIMESTAMP(3),
        "paidAt" TIMESTAMP(3),
        "voidedAt" TIMESTAMP(3),
        "voidedBy" TEXT,
        "voidReason" TEXT,
        
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        
        CONSTRAINT "invoices_pkey" PRIMARY KEY ("id")
      );
    `)
    
    // 4. Create invoice_items table
    console.log(`   📝 Creating invoice_items table...`)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS "invoice_items" (
        "id" TEXT NOT NULL,
        "invoiceId" TEXT NOT NULL,
        "lineNumber" INTEGER NOT NULL,
        
        -- Product Information
        "productId" TEXT,
        "variantCombinationId" TEXT,
        "description" TEXT NOT NULL,
        "sku" TEXT,
        
        -- Pricing
        "quantity" DECIMAL(10,3) NOT NULL,
        "unitPrice" DECIMAL(10,2) NOT NULL,
        "taxAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
        "discountAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
        "total" DECIMAL(10,2) NOT NULL,
        
        -- Metadata
        "notes" TEXT,
        
        -- Timestamps
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        
        CONSTRAINT "invoice_items_pkey" PRIMARY KEY ("id")
      );
    `)
    
    // 5. Create invoice_payments table
    console.log(`   📝 Creating invoice_payments table...`)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS "invoice_payments" (
        "id" TEXT NOT NULL,
        "invoiceId" TEXT NOT NULL,
        
        -- Payment Details
        "amount" DECIMAL(10,2) NOT NULL,
        "paymentDate" TIMESTAMP(3) NOT NULL,
        
        -- Payment Method
        "paymentMethodId" TEXT,
        "transactionId" TEXT,
        "referenceNumber" TEXT,
        "notes" TEXT,
        
        -- Timestamps
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        
        CONSTRAINT "invoice_payments_pkey" PRIMARY KEY ("id")
      );
    `)
    
    // 6. Add unique constraints
    console.log(`   📝 Adding unique constraints...`)
    
    // Check and add invoiceNumber unique constraint
    const invoiceNumberConstraintExists = await pool.query(`
      SELECT constraint_name 
      FROM information_schema.table_constraints 
      WHERE table_name = 'invoices' 
      AND constraint_name = 'invoices_invoiceNumber_key'
    `)
    
    if (invoiceNumberConstraintExists.rows.length === 0) {
      await pool.query(`
        ALTER TABLE "invoices" ADD CONSTRAINT "invoices_invoiceNumber_key" UNIQUE ("invoiceNumber");
      `)
    }
    
    // Check and add orderId unique constraint
    const orderIdConstraintExists = await pool.query(`
      SELECT constraint_name 
      FROM information_schema.table_constraints 
      WHERE table_name = 'invoices' 
      AND constraint_name = 'invoices_orderId_key'
    `)
    
    if (orderIdConstraintExists.rows.length === 0) {
      await pool.query(`
        ALTER TABLE "invoices" ADD CONSTRAINT "invoices_orderId_key" UNIQUE ("orderId");
      `)
    }
    
    // 6.5. Ensure storeId column exists (for tables created before this field was added)
    console.log(`   📝 Checking if storeId column exists...`)
    const storeIdColumnExists = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'invoices' 
      AND column_name = 'storeId'
    `)
    
    if (storeIdColumnExists.rows.length === 0) {
      console.log(`   ➕ Adding storeId column to invoices table...`)
      await pool.query(`
        ALTER TABLE "invoices" 
        ADD COLUMN "storeId" TEXT NOT NULL DEFAULT 'default-store-id';
      `)
      console.log(`   ⚠️  Note: Existing invoices will have storeId set to 'default-store-id'. Please update manually.`)
    }
    
    // 6.6. Add missing columns if table exists but is missing new fields
    console.log(`   📝 Checking and adding missing invoice columns...`)
    
    const columnChecks = [
      { name: 'billFrom', type: 'TEXT' },
      { name: 'billFromEmail', type: 'TEXT' },
      { name: 'billFromPhone', type: 'TEXT' },
      { name: 'billFromAddress', type: 'TEXT' },
      { name: 'billFromCity', type: 'TEXT' },
      { name: 'billFromState', type: 'TEXT' },
      { name: 'billFromZipCode', type: 'TEXT' },
      { name: 'billFromCountry', type: 'TEXT' },
      { name: 'billToZipCode', type: 'TEXT' },
      { name: 'shippingAmount', type: 'DECIMAL(10,2) NOT NULL DEFAULT 0' },
      { name: 'tipAmount', type: 'DECIMAL(10,2) NOT NULL DEFAULT 0' },
      { name: 'footer', type: 'TEXT' },
      { name: 'issuedBy', type: 'TEXT' },
    ]
    
    for (const column of columnChecks) {
      const columnExists = await pool.query(`
        SELECT column_name 
        FROM information_schema.columns 
        WHERE table_name = 'invoices' 
        AND column_name = $1
      `, [column.name])
      
      if (columnExists.rows.length === 0) {
        console.log(`   ➕ Adding ${column.name} column...`)
        await pool.query(`
          ALTER TABLE "invoices" 
          ADD COLUMN "${column.name}" ${column.type};
        `)
      }
    }
    
    // 6.7. Add missing columns to invoice_items table
    console.log(`   📝 Checking and adding missing invoice_items columns...`)
    
    const itemColumnChecks = [
      { name: 'sku', type: 'TEXT' },
      { name: 'notes', type: 'TEXT' },
    ]
    
    for (const column of itemColumnChecks) {
      const columnExists = await pool.query(`
        SELECT column_name 
        FROM information_schema.columns 
        WHERE table_name = 'invoice_items' 
        AND column_name = $1
      `, [column.name])
      
      if (columnExists.rows.length === 0) {
        console.log(`   ➕ Adding ${column.name} column to invoice_items...`)
        await pool.query(`
          ALTER TABLE "invoice_items" 
          ADD COLUMN "${column.name}" ${column.type};
        `)
      }
    }
    
    // 6.8. Handle legacy productName and description fields
    const productNameExists = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'invoice_items' 
      AND column_name = 'productName'
    `)
    
    const descriptionExists = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'invoice_items' 
      AND column_name = 'description'
    `)
    
    // If productName exists, migrate data to description and drop productName
    if (productNameExists.rows.length > 0) {
      if (descriptionExists.rows.length === 0) {
        console.log(`   🔄 Migrating productName to description...`)
        // Add description column (NOT NULL requires a default initially)
        await pool.query(`
          ALTER TABLE "invoice_items" 
          ADD COLUMN "description" TEXT NOT NULL DEFAULT '';
        `)
        
        // Copy data from productName to description
        await pool.query(`
          UPDATE "invoice_items" 
          SET "description" = "productName";
        `)
      } else {
        console.log(`   🔄 Syncing productName to description for existing rows...`)
        // Update description from productName where description is empty
        await pool.query(`
          UPDATE "invoice_items" 
          SET "description" = "productName" 
          WHERE ("description" IS NULL OR "description" = '') AND "productName" IS NOT NULL;
        `)
      }
      
      console.log(`   🗑️ Dropping legacy productName column...`)
      await pool.query(`
        ALTER TABLE "invoice_items" 
        DROP COLUMN IF EXISTS "productName";
      `)
    } else if (descriptionExists.rows.length === 0) {
      // Neither exists, add description as required
      console.log(`   ➕ Adding description column to invoice_items...`)
      await pool.query(`
        ALTER TABLE "invoice_items" 
        ADD COLUMN "description" TEXT NOT NULL DEFAULT '';
      `)
    }
    
    // 6.9. Drop legacy taxRate column if it exists
    const taxRateExists = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'invoice_items' 
      AND column_name = 'taxRate'
    `)
    
    if (taxRateExists.rows.length > 0) {
      console.log(`   🗑️ Dropping legacy taxRate column...`)
      await pool.query(`
        ALTER TABLE "invoice_items" 
        DROP COLUMN "taxRate";
      `)
    }
    
    // 6.10. Ensure quantity has correct precision (10,3 not 10,2)
    const quantityType = await pool.query(`
      SELECT data_type, numeric_precision, numeric_scale
      FROM information_schema.columns 
      WHERE table_name = 'invoice_items' 
      AND column_name = 'quantity'
    `)
    
    if (quantityType.rows.length > 0 && quantityType.rows[0].numeric_scale === 2) {
      console.log(`   🔄 Updating quantity precision from (10,2) to (10,3)...`)
      await pool.query(`
        ALTER TABLE "invoice_items" 
        ALTER COLUMN "quantity" TYPE DECIMAL(10,3);
      `)
    }
    
    // 6.11. Ensure total has no default (should be calculated)
    const totalDefault = await pool.query(`
      SELECT column_default
      FROM information_schema.columns 
      WHERE table_name = 'invoice_items' 
      AND column_name = 'total'
    `)
    
    if (totalDefault.rows.length > 0 && totalDefault.rows[0].column_default === '0') {
      console.log(`   🔄 Removing default value from total column...`)
      await pool.query(`
        ALTER TABLE "invoice_items" 
        ALTER COLUMN "total" DROP DEFAULT;
      `)
    }
    
    // 7. Add foreign key constraints
    console.log(`   📝 Adding foreign key constraints...`)
    
    // Helper function to check if constraint exists
    const constraintExists = async (constraintName: string) => {
      const result = await pool.query(`
        SELECT constraint_name 
        FROM information_schema.table_constraints 
        WHERE constraint_name = $1
      `, [constraintName])
      return result.rows.length > 0
    }
    
    // Invoice -> Customer
    if (!await constraintExists('invoices_customerId_fkey')) {
      await pool.query(`
        ALTER TABLE "invoices" 
        ADD CONSTRAINT "invoices_customerId_fkey" 
        FOREIGN KEY ("customerId") 
        REFERENCES "customers"("id") 
        ON DELETE SET NULL ON UPDATE CASCADE;
      `)
    }
    
    // Invoice -> Order
    if (!await constraintExists('invoices_orderId_fkey')) {
      await pool.query(`
        ALTER TABLE "invoices" 
        ADD CONSTRAINT "invoices_orderId_fkey" 
        FOREIGN KEY ("orderId") 
        REFERENCES "orders"("id") 
        ON DELETE SET NULL ON UPDATE CASCADE;
      `)
    }
    
    // Invoice -> Store
    if (!await constraintExists('invoices_storeId_fkey')) {
      await pool.query(`
        ALTER TABLE "invoices" 
        ADD CONSTRAINT "invoices_storeId_fkey" 
        FOREIGN KEY ("storeId") 
        REFERENCES "stores"("id") 
        ON DELETE RESTRICT ON UPDATE CASCADE;
      `)
    }
    
    // InvoiceItem -> Invoice
    if (!await constraintExists('invoice_items_invoiceId_fkey')) {
      await pool.query(`
        ALTER TABLE "invoice_items" 
        ADD CONSTRAINT "invoice_items_invoiceId_fkey" 
        FOREIGN KEY ("invoiceId") 
        REFERENCES "invoices"("id") 
        ON DELETE CASCADE ON UPDATE CASCADE;
      `)
    }
    
    // InvoiceItem -> Product
    if (!await constraintExists('invoice_items_productId_fkey')) {
      await pool.query(`
        ALTER TABLE "invoice_items" 
        ADD CONSTRAINT "invoice_items_productId_fkey" 
        FOREIGN KEY ("productId") 
        REFERENCES "products"("id") 
        ON DELETE SET NULL ON UPDATE CASCADE;
      `)
    }
    
    // InvoiceItem -> ProductVariantCombination
    if (!await constraintExists('invoice_items_variantCombinationId_fkey')) {
      await pool.query(`
        ALTER TABLE "invoice_items" 
        ADD CONSTRAINT "invoice_items_variantCombinationId_fkey" 
        FOREIGN KEY ("variantCombinationId") 
        REFERENCES "product_variant_combinations"("id") 
        ON DELETE SET NULL ON UPDATE CASCADE;
      `)
    }
    
    // InvoicePayment -> Invoice
    if (!await constraintExists('invoice_payments_invoiceId_fkey')) {
      await pool.query(`
        ALTER TABLE "invoice_payments" 
        ADD CONSTRAINT "invoice_payments_invoiceId_fkey" 
        FOREIGN KEY ("invoiceId") 
        REFERENCES "invoices"("id") 
        ON DELETE CASCADE ON UPDATE CASCADE;
      `)
    }
    
    // InvoicePayment -> PaymentMethod
    if (!await constraintExists('invoice_payments_paymentMethodId_fkey')) {
      await pool.query(`
        ALTER TABLE "invoice_payments" 
        ADD CONSTRAINT "invoice_payments_paymentMethodId_fkey" 
        FOREIGN KEY ("paymentMethodId") 
        REFERENCES "payment_methods"("id") 
        ON DELETE SET NULL ON UPDATE CASCADE;
      `)
    }
    
    // 8. Create indexes for performance
    console.log(`   📝 Creating indexes...`)
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "invoices_customerId_idx" ON "invoices"("customerId");
    `)
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "invoices_orderId_idx" ON "invoices"("orderId");
    `)
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "invoices_storeId_idx" ON "invoices"("storeId");
    `)
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "invoices_status_idx" ON "invoices"("status");
    `)
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "invoices_paymentStatus_idx" ON "invoices"("paymentStatus");
    `)
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "invoices_invoiceDate_idx" ON "invoices"("invoiceDate");
    `)
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "invoices_dueDate_idx" ON "invoices"("dueDate");
    `)
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "invoice_items_invoiceId_idx" ON "invoice_items"("invoiceId");
    `)
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "invoice_items_productId_idx" ON "invoice_items"("productId");
    `)
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "invoice_items_variantCombinationId_idx" ON "invoice_items"("variantCombinationId");
    `)
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "invoice_payments_invoiceId_idx" ON "invoice_payments"("invoiceId");
    `)
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "invoice_payments_paymentMethodId_idx" ON "invoice_payments"("paymentMethodId");
    `)
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "invoice_payments_paymentDate_idx" ON "invoice_payments"("paymentDate");
    `)
    
    await pool.query('COMMIT')
    console.log(`   ✅ ${tenantName} migration completed successfully`)
    return true
    
  } catch (error: any) {
    await pool.query('ROLLBACK')
    console.error(`   ❌ ${tenantName} migration failed:`, error.message)
    console.error(`   Details:`, error.stack)
    return false
  } finally {
    await pool.end()
  }
}

async function main() {
  try {
    // Import after env loaded
    const mainPrisma = (await import('../lib/prisma-main')).default

    console.log('🚀 Starting invoice system migration...\n')
    console.log('📦 This will create:')
    console.log('   - invoices table')
    console.log('   - invoice_items table')
    console.log('   - invoice_payments table')
    console.log('   - InvoiceStatus enum')
    console.log('   - InvoicePaymentStatus enum')
    console.log('   - All necessary indexes and constraints\n')

    const allTenants = await mainPrisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        databaseName: true,
      }
    })
    
    const tenants = allTenants.filter(t => t.databaseName !== null)

    console.log(`📊 Found ${tenants.length} tenant(s) to migrate\n`)
    
    let successCount = 0
    let failCount = 0

    for (const tenant of tenants) {
      const baseUrl = process.env.MAIN_DATABASE_URL
      const tenantDbUrl = baseUrl?.replace(/\/[^\/]*$/, `/${tenant.databaseName}`)
      
      if (!tenantDbUrl) {
        console.error(`❌ Could not build database URL for ${tenant.name}`)
        failCount++
        continue
      }
      
      const success = await migrateTenantInvoiceTables(tenantDbUrl, tenant.name)
      if (success) {
        successCount++
      } else {
        failCount++
      }
      
      // Add a small delay between migrations to avoid overwhelming the database
      await new Promise(resolve => setTimeout(resolve, 500))
    }

    console.log(`\n`)
    console.log(`========================================`)
    console.log(`📊 Invoice System Migration Summary:`)
    console.log(`========================================`)
    console.log(`   ✅ Successful: ${successCount}`)
    console.log(`   ❌ Failed: ${failCount}`)
    console.log(`   📊 Total: ${tenants.length}`)
    console.log(`========================================\n`)

    if (successCount > 0) {
      console.log('✨ Invoice system tables created successfully!')
      console.log('📝 Next steps:')
      console.log('   1. Generate Prisma Client: npx prisma generate --schema=.\\prisma\\schema-tenant.prisma')
      console.log('   2. Test invoice creation at /dashboard/invoices')
      console.log('   3. Verify all features are working\n')
    }

    await mainPrisma.$disconnect()
    process.exit(failCount > 0 ? 1 : 0)

  } catch (error: any) {
    console.error('❌ Fatal error:', error.message)
    console.error('Stack:', error.stack)
    process.exit(1)
  }
}

if (require.main === module) {
  main()
}

export { migrateTenantInvoiceTables }
