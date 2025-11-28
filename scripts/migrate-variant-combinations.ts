import './load-env'
import mainPrisma from '../lib/prisma-main'
import { Pool } from 'pg'

async function migrateToVariantCombinations() {
  console.log('🔄 Migrating to Variant Combinations System...\n')
  console.log('This will:')
  console.log('  1. Drop old product_variant_configs and product_variant_options tables')
  console.log('  2. Create new product_variant_dimensions table')
  console.log('  3. Create new product_variant_combinations table')
  console.log('  4. Create new product_variant_combination_options table')
  console.log('  5. Add variantCombinationId to order_items\n')

  try {
    // Get all tenants
    const tenants = await mainPrisma.tenant.findMany({
      select: { id: true, name: true, databaseUrl: true }
    })

    console.log(`📊 Found ${tenants.length} tenants\n`)

    let successCount = 0
    let errorCount = 0

    for (const tenant of tenants) {
      try {
        console.log(`🔧 Migrating ${tenant.name} (ID: ${tenant.id})...`)

        const pool = new Pool({ connectionString: tenant.databaseUrl })

        // Step 1: Drop old tables (if they exist)
        console.log('  ├─ Checking and dropping old tables...')
        await pool.query(`
          DROP TABLE IF EXISTS "product_variant_options" CASCADE;
          DROP TABLE IF EXISTS "product_variant_configs" CASCADE;
        `)
        console.log('  ├─ Old tables cleaned up (or didn\'t exist)')

        // Step 2: Create product_variant_dimensions table
        console.log('  ├─ Creating product_variant_dimensions table...')
        await pool.query(`
          CREATE TABLE IF NOT EXISTS "product_variant_dimensions" (
            "id" TEXT PRIMARY KEY,
            "productId" TEXT NOT NULL,
            "templateId" TEXT NOT NULL,
            "displayOrder" INTEGER NOT NULL DEFAULT 0,
            "isRequired" BOOLEAN NOT NULL DEFAULT true,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT "product_variant_dimensions_productId_fkey" 
              FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE,
            CONSTRAINT "product_variant_dimensions_templateId_fkey" 
              FOREIGN KEY ("templateId") REFERENCES "variant_templates"("id") ON DELETE CASCADE,
            CONSTRAINT "product_variant_dimensions_productId_templateId_key" 
              UNIQUE ("productId", "templateId")
          );

          CREATE INDEX IF NOT EXISTS "product_variant_dimensions_productId_idx" 
            ON "product_variant_dimensions"("productId");
          CREATE INDEX IF NOT EXISTS "product_variant_dimensions_templateId_idx" 
            ON "product_variant_dimensions"("templateId");
        `)

        // Step 3: Create product_variant_combinations table
        console.log('  ├─ Creating product_variant_combinations table...')
        await pool.query(`
          CREATE TABLE IF NOT EXISTS "product_variant_combinations" (
            "id" TEXT PRIMARY KEY,
            "productId" TEXT NOT NULL,
            "sku" TEXT NOT NULL UNIQUE,
            "barcode" TEXT UNIQUE,
            "price" DECIMAL(10,2) NOT NULL,
            "cost" DECIMAL(10,2),
            "stock" INTEGER NOT NULL DEFAULT 0,
            "lowStockThreshold" INTEGER DEFAULT 10,
            "isActive" BOOLEAN NOT NULL DEFAULT true,
            "image" TEXT,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT "product_variant_combinations_productId_fkey" 
              FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE
          );

          CREATE INDEX IF NOT EXISTS "product_variant_combinations_productId_idx" 
            ON "product_variant_combinations"("productId");
          CREATE INDEX IF NOT EXISTS "product_variant_combinations_sku_idx" 
            ON "product_variant_combinations"("sku");
          CREATE INDEX IF NOT EXISTS "product_variant_combinations_barcode_idx" 
            ON "product_variant_combinations"("barcode");
        `)

        // Step 4: Create product_variant_combination_options table
        console.log('  ├─ Creating product_variant_combination_options table...')
        await pool.query(`
          CREATE TABLE IF NOT EXISTS "product_variant_combination_options" (
            "id" TEXT PRIMARY KEY,
            "combinationId" TEXT NOT NULL,
            "optionId" TEXT NOT NULL,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT "product_variant_combination_options_combinationId_fkey" 
              FOREIGN KEY ("combinationId") REFERENCES "product_variant_combinations"("id") ON DELETE CASCADE,
            CONSTRAINT "product_variant_combination_options_optionId_fkey" 
              FOREIGN KEY ("optionId") REFERENCES "variant_options"("id") ON DELETE CASCADE,
            CONSTRAINT "product_variant_combination_options_combinationId_optionId_key" 
              UNIQUE ("combinationId", "optionId")
          );

          CREATE INDEX IF NOT EXISTS "product_variant_combination_options_combinationId_idx" 
            ON "product_variant_combination_options"("combinationId");
          CREATE INDEX IF NOT EXISTS "product_variant_combination_options_optionId_idx" 
            ON "product_variant_combination_options"("optionId");
        `)

        // Step 5: Add variantCombinationId to order_items
        console.log('  ├─ Adding variantCombinationId to order_items...')
        await pool.query(`
          -- Add column if it doesn't exist
          DO $$ 
          BEGIN
            IF NOT EXISTS (
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'order_items' AND column_name = 'variantCombinationId'
            ) THEN
              ALTER TABLE "order_items" ADD COLUMN "variantCombinationId" TEXT;
              
              -- Add foreign key constraint
              ALTER TABLE "order_items" 
                ADD CONSTRAINT "order_items_variantCombinationId_fkey" 
                FOREIGN KEY ("variantCombinationId") 
                REFERENCES "product_variant_combinations"("id");
              
              -- Add index
              CREATE INDEX "order_items_variantCombinationId_idx" 
                ON "order_items"("variantCombinationId");
            END IF;
          END $$;
        `)

        await pool.end()
        console.log(`  └─ ✅ ${tenant.name} migrated successfully\n`)
        successCount++
      } catch (error) {
        console.error(`  └─ ❌ Failed to migrate ${tenant.name}:`, error)
        errorCount++
      }
    }

    console.log('\n' + '='.repeat(60))
    console.log(`✅ Success: ${successCount}/${tenants.length}`)
    if (errorCount > 0) {
      console.log(`❌ Failed: ${errorCount}/${tenants.length}`)
    }
    console.log('='.repeat(60))
    console.log('\n📝 Next Steps:')
    console.log('  1. Update API routes to use new models')
    console.log('  2. Update UI to support variant combinations')
    console.log('  3. Test the new variant system')
  } catch (error) {
    console.error('❌ Fatal error:', error)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

migrateToVariantCombinations()
