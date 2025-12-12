/**
 * Migration Script: Add Product Store Pricing Tables to Existing Tenant Databases
 * 
 * This script adds the new product store pricing tables to all existing tenant databases.
 * It's safe to run multiple times (uses CREATE TABLE IF NOT EXISTS).
 * 
 * Usage:
 *   npx tsx scripts/migrate-product-store-pricing.ts
 * 
 * What it does:
 * 1. Connects to main database
 * 2. Gets all tenants with their database URLs
 * 3. For each tenant:
 *    - Creates product_store_prices table
 *    - Creates product_variant_store_prices table
 *    - Creates indexes and foreign key constraints
 * 4. Reports success/failure for each tenant
 * 
 * Related:
 * - Schema: prisma/schema-tenant.prisma (ProductStorePrice, ProductVariantStorePrice models)
 * - Documentation: docs/STORE_PRICING_FEATURE.md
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
    // CREATE PRODUCT_STORE_PRICES TABLE
    // ====================================
    
    console.log('  🔄 Creating product_store_prices table...')

    await pool.query(`
      CREATE TABLE IF NOT EXISTS product_store_prices (
        id TEXT PRIMARY KEY,
          "productId" TEXT NOT NULL,
          "storeId" TEXT NOT NULL,
          price DECIMAL(10, 2) NOT NULL,
          cost DECIMAL(10, 2),
          "compareAtPrice" DECIMAL(10, 2),
          "lowStockThreshold" INTEGER,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT product_store_prices_productId_storeId_key UNIQUE ("productId", "storeId"),
          CONSTRAINT product_store_prices_productId_fkey FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE CASCADE ON UPDATE CASCADE,
          CONSTRAINT product_store_prices_storeId_fkey FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE ON UPDATE CASCADE
        );
      `)

    console.log('  ✅ product_store_prices table created')

    // ====================================
    // CREATE INDEXES FOR PRODUCT_STORE_PRICES
    // ====================================
    
    console.log('  🔄 Creating indexes for product_store_prices...')

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "product_store_prices_productId_idx" ON product_store_prices ("productId");
    `)
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "product_store_prices_storeId_idx" ON product_store_prices ("storeId");
    `)
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "product_store_prices_isActive_idx" ON product_store_prices ("isActive");
    `)

    console.log('  ✅ Indexes created for product_store_prices')

    // ====================================
    // CREATE PRODUCT_VARIANT_STORE_PRICES TABLE
    // ====================================
    
    console.log('  🔄 Creating product_variant_store_prices table...')

    await pool.query(`
      CREATE TABLE IF NOT EXISTS product_variant_store_prices (
        id TEXT PRIMARY KEY,
          "variantCombinationId" TEXT NOT NULL,
          "storeId" TEXT NOT NULL,
          price DECIMAL(10, 2) NOT NULL,
          cost DECIMAL(10, 2),
          stock INTEGER,
          "lowStockThreshold" INTEGER,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT product_variant_store_prices_variantCombinationId_storeId_key UNIQUE ("variantCombinationId", "storeId"),
          CONSTRAINT product_variant_store_prices_variantCombinationId_fkey FOREIGN KEY ("variantCombinationId") REFERENCES product_variant_combinations(id) ON DELETE CASCADE ON UPDATE CASCADE,
          CONSTRAINT product_variant_store_prices_storeId_fkey FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE ON UPDATE CASCADE
        );
      `)

    console.log('  ✅ product_variant_store_prices table created')

    // ====================================
    // CREATE INDEXES FOR PRODUCT_VARIANT_STORE_PRICES
    // ====================================
    
    console.log('  🔄 Creating indexes for product_variant_store_prices...')

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "product_variant_store_prices_variantCombinationId_idx" ON product_variant_store_prices ("variantCombinationId");
    `)
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "product_variant_store_prices_storeId_idx" ON product_variant_store_prices ("storeId");
    `)
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "product_variant_store_prices_isActive_idx" ON product_variant_store_prices ("isActive");
    `)

    console.log('  ✅ Indexes created for product_variant_store_prices')

    console.log(`\n✅ Successfully migrated tenant: ${tenant.name}`)
    
  } catch (error) {
    console.error(`\n❌ Error migrating tenant ${tenant.name}:`, error)
    throw error
  } finally {
    await pool.end()
  }
}

async function main() {
  console.log('🚀 Starting Product Store Pricing Migration for All Tenants...\n')
  console.log('='.repeat(60))
  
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

    console.log(`\n� Found ${tenants.length} tenant(s) to migrate\n`)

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
    console.log('\n� MIGRATION SUMMARY')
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
