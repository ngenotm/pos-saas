/**
 * Migrate tenant databases from enum-based payment methods to FK-based PaymentMethod table
 * This handles the data migration safely
 */
import { config } from 'dotenv'
import { resolve } from 'path'
import { Pool } from 'pg'

// Load environment
config({ path: resolve(process.cwd(), '.env.local') })
config({ path: resolve(process.cwd(), '.env') })

interface PaymentMethodMapping {
  enum: string
  id: string
  name: string
  source: string
  isCash: boolean
}

const paymentMethodMappings: PaymentMethodMapping[] = [
  { enum: 'CASH', id: 'cash_001', name: 'Cash', source: 'INTERNAL', isCash: true },
  { enum: 'CREDIT_CARD', id: 'cc_001', name: 'Credit Card', source: 'INTERNAL', isCash: false },
  { enum: 'DEBIT_CARD', id: 'dc_001', name: 'Debit Card', source: 'INTERNAL', isCash: false },
  { enum: 'MOBILE_PAYMENT', id: 'mp_001', name: 'Mobile Payment', source: 'INTERNAL', isCash: false },
  { enum: 'BANK_TRANSFER', id: 'bt_001', name: 'Bank Transfer', source: 'INTERNAL', isCash: false },
  { enum: 'CHECK', id: 'check_001', name: 'Check', source: 'INTERNAL', isCash: false },
  { enum: 'OTHER', id: 'other_001', name: 'Other', source: 'INTERNAL', isCash: false }
]

async function migrateTenantPaymentSystem(tenantDbUrl: string, tenantName: string): Promise<boolean> {
  const pool = new Pool({ connectionString: tenantDbUrl })
  
  try {
    console.log(`🔄 Migrating ${tenantName}...`)
    
    await pool.query('BEGIN')
    
    // 1. Create PaymentMethodSource enum if not exists
    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "PaymentMethodSource" AS ENUM ('INTERNAL', 'MIDTRANS', 'STRIPE', 'PAYPAL');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `)
    
    // 2. Create CashRoundMethod enum if not exists
    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "CashRoundMethod" AS ENUM ('up', 'down', 'nearest');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `)
    
    // 3. Create payment_methods table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS "payment_methods" (
        "id" TEXT NOT NULL,
        "name" TEXT NOT NULL,
        "source" "PaymentMethodSource" NOT NULL,
        "isCash" BOOLEAN NOT NULL DEFAULT false,
        "isCashRounded" BOOLEAN NOT NULL DEFAULT false,
        "cashRoundPrecision" DECIMAL(3,2) NOT NULL DEFAULT 0,
        "cashRoundMethod" "CashRoundMethod" NOT NULL DEFAULT 'nearest',
        "isVoucher" BOOLEAN NOT NULL DEFAULT false,
        "isRounded" BOOLEAN NOT NULL DEFAULT false,
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        
        CONSTRAINT "payment_methods_pkey" PRIMARY KEY ("id")
      );
    `)
    
    // 4. Insert default payment methods
    for (const method of paymentMethodMappings) {
      await pool.query(`
        INSERT INTO "payment_methods" ("id", "name", "source", "isCash", "isActive")
        VALUES ($1, $2, $3, $4, true)
        ON CONFLICT ("id") DO NOTHING;
      `, [method.id, method.name, method.source, method.isCash])
    }
    
    // 5. Add paymentMethodId column to payments table
    await pool.query(`
      ALTER TABLE "payments" 
      ADD COLUMN IF NOT EXISTS "paymentMethodId" TEXT;
    `)
    
    // 6. Migrate existing payment data
    for (const method of paymentMethodMappings) {
      await pool.query(`
        UPDATE "payments" 
        SET "paymentMethodId" = $1 
        WHERE "paymentMethod"::text = $2 AND "paymentMethodId" IS NULL;
      `, [method.id, method.enum])
    }
    
    // 7. Check if any payments don't have paymentMethodId set
    const unmappedResult = await pool.query(`
      SELECT COUNT(*) as count, "paymentMethod"::text as method
      FROM "payments" 
      WHERE "paymentMethodId" IS NULL
      GROUP BY "paymentMethod"::text;
    `)
    
    if (unmappedResult.rows.length > 0) {
      console.log(`⚠️  Found unmapped payment methods in ${tenantName}:`, unmappedResult.rows)
      // Set them to 'other' as fallback
      await pool.query(`
        UPDATE "payments" 
        SET "paymentMethodId" = 'other_001'
        WHERE "paymentMethodId" IS NULL;
      `)
    }
    
    // 8. Add NOT NULL constraint and foreign key
    await pool.query(`
      ALTER TABLE "payments" 
      ALTER COLUMN "paymentMethodId" SET NOT NULL;
    `)
    
    await pool.query(`
      ALTER TABLE "payments" 
      ADD CONSTRAINT "payments_paymentMethodId_fkey" 
      FOREIGN KEY ("paymentMethodId") REFERENCES "payment_methods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    `)
    
    // 9. Add indexes
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "payments_paymentMethodId_idx" ON "payments"("paymentMethodId");
    `)
    
    // 10. Drop old paymentMethod column
    await pool.query(`
      ALTER TABLE "payments" DROP COLUMN IF EXISTS "paymentMethod";
    `)
    
    // 11. Also handle Orders table if it has paymentMethod column
    const orderColumnsResult = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'orders' AND column_name = 'paymentMethod';
    `)
    
    if (orderColumnsResult.rows.length > 0) {
      console.log(`   🔄 Removing paymentMethod from orders table`)
      await pool.query(`
        ALTER TABLE "orders" DROP COLUMN "paymentMethod";
      `)
    }
    
    await pool.query('COMMIT')
    console.log(`   ✅ ${tenantName} migration completed`)
    return true
    
  } catch (error: any) {
    await pool.query('ROLLBACK')
    console.error(`   ❌ ${tenantName} migration failed:`, error.message)
    return false
  } finally {
    await pool.end()
  }
}

async function main() {
  try {
    // Import after env loaded
    const mainPrisma = (await import('../lib/prisma-main')).default

    console.log('🔄 Starting payment system migration...\n')

    const allTenants = await mainPrisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        databaseName: true,
      }
    })
    
    const tenants = allTenants.filter(t => t.databaseName !== null)

    console.log(`📦 Found ${tenants.length} tenant(s) to migrate\n`)
    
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
      
      const success = await migrateTenantPaymentSystem(tenantDbUrl, tenant.name)
      if (success) {
        successCount++
      } else {
        failCount++
      }
    }

    console.log(`\n📊 Migration Summary:`)
    console.log(`   ✅ Successful: ${successCount}`)
    console.log(`   ❌ Failed: ${failCount}`)
    console.log(`   📊 Total: ${tenants.length}`)

    await mainPrisma.$disconnect()
    process.exit(failCount > 0 ? 1 : 0)

  } catch (error) {
    console.error('❌ Fatal error:', error)
    process.exit(1)
  }
}

if (require.main === module) {
  main()
}

export { migrateTenantPaymentSystem }