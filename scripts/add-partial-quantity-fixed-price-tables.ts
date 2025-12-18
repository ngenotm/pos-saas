/**
 * Migration Script: Add Partial Quantity Fixed Price Tables
 * 
 * This script adds the new partial_quantity_fixed_prices and partial_quantity_fixed_price_products 
 * tables to all existing tenant databases.
 * 
 * Prerequisites:
 * 1. Ensure your .env file contains MAIN_DATABASE_URL
 * 2. Run: npx prisma generate --schema=prisma/schema-tenant.prisma
 * 
 * Usage:
 * npm run migrate:partial-quantity-fixed-price
 * or
 * npx tsx scripts/add-partial-quantity-fixed-price-tables.ts
 */

import { Pool } from 'pg'

// Import the prisma client with error handling
let mainPrisma: any
try {
  mainPrisma = require('../lib/prisma-main').default
} catch (error) {
  console.error('❌ Failed to load main Prisma client. Please ensure:')
  console.error('   1. MAIN_DATABASE_URL environment variable is set in your .env file')
  console.error('   2. The main database is running and accessible')
  console.error('   3. Run: npx prisma generate')
  process.exit(1)
}

async function addPartialQuantityFixedPriceTables() {
  console.log('🚀 Starting migration: Add Partial Quantity Fixed Price Tables')
  
  try {
    // Get all tenants from the main database
    const tenants = await mainPrisma.tenant.findMany({
      where: {
        status: 'ACTIVE'
      },
      select: {
        id: true,
        name: true,
        databaseUrl: true
      }
    })

    console.log(`📋 Found ${tenants.length} active tenant(s) to migrate`)

    // Process each tenant
    for (const tenant of tenants) {
      console.log(`\n🔄 Processing tenant: ${tenant.name} (${tenant.id})`)
      
      try {
        // Create connection pool for this tenant
        const pool = new Pool({
          connectionString: tenant.databaseUrl,
        })

        // Check if the main table already exists
        const tableExistsResult = await pool.query(`
          SELECT EXISTS (
            SELECT FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = 'partial_quantity_fixed_prices'
          );
        `)

        const tableExists = tableExistsResult.rows[0].exists

        if (tableExists) {
          console.log(`   ⚠️  Table 'partial_quantity_fixed_prices' already exists, skipping...`)
        } else {
          // Create the partial_quantity_fixed_prices table
          console.log(`   📝 Creating partial_quantity_fixed_prices table...`)
          
          await pool.query(`
            CREATE TABLE IF NOT EXISTS partial_quantity_fixed_prices (
              id TEXT PRIMARY KEY,
              "promotionId" TEXT NOT NULL,
              operator TEXT NOT NULL DEFAULT 'greater_than_or_eql',
              quantity INTEGER NOT NULL,
              "quantityAmt" INTEGER NOT NULL DEFAULT 0,
              "fixedPrice" DECIMAL(10, 2) NOT NULL,
              "isActive" BOOLEAN NOT NULL DEFAULT true,
              "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
              "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
              CONSTRAINT "partial_quantity_fixed_prices_promotionId_fkey" FOREIGN KEY ("promotionId") REFERENCES promotions(id) ON DELETE CASCADE
            )
          `)

          // Create indexes for main table
          console.log(`   📝 Creating indexes for partial_quantity_fixed_prices...`)
          
          await pool.query(`
            CREATE INDEX IF NOT EXISTS "partial_quantity_fixed_prices_promotionId_idx" ON partial_quantity_fixed_prices("promotionId")
          `)

          await pool.query(`
            CREATE INDEX IF NOT EXISTS "partial_quantity_fixed_prices_quantity_idx" ON partial_quantity_fixed_prices(quantity)
          `)

          await pool.query(`
            CREATE INDEX IF NOT EXISTS "partial_quantity_fixed_prices_isActive_idx" ON partial_quantity_fixed_prices("isActive")
          `)

          // Create the junction table
          console.log(`   📝 Creating partial_quantity_fixed_price_products table...`)
          
          await pool.query(`
            CREATE TABLE IF NOT EXISTS partial_quantity_fixed_price_products (
              id TEXT PRIMARY KEY,
              "partialQuantityFixedPriceId" TEXT NOT NULL,
              "productId" TEXT NOT NULL,
              "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
              CONSTRAINT "partial_quantity_fixed_price_products_partialQuantityFixedPriceId_fkey" FOREIGN KEY ("partialQuantityFixedPriceId") REFERENCES partial_quantity_fixed_prices(id) ON DELETE CASCADE,
              CONSTRAINT "partial_quantity_fixed_price_products_productId_fkey" FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE CASCADE
            )
          `)

          // Create indexes for junction table
          console.log(`   📝 Creating indexes for partial_quantity_fixed_price_products...`)
          
          await pool.query(`
            CREATE UNIQUE INDEX IF NOT EXISTS "partial_quantity_fixed_price_products_partialQuantityFixedPriceId_productId_key" ON partial_quantity_fixed_price_products("partialQuantityFixedPriceId", "productId")
          `)

          await pool.query(`
            CREATE INDEX IF NOT EXISTS "partial_quantity_fixed_price_products_partialQuantityFixedPriceId_idx" ON partial_quantity_fixed_price_products("partialQuantityFixedPriceId")
          `)

          await pool.query(`
            CREATE INDEX IF NOT EXISTS "partial_quantity_fixed_price_products_productId_idx" ON partial_quantity_fixed_price_products("productId")
          `)

          console.log(`   ✅ Successfully created partial quantity fixed price tables and indexes`)
        }

        // Close the pool connection
        await pool.end()
        
      } catch (tenantError) {
        console.error(`   ❌ Error processing tenant ${tenant.name}:`, tenantError)
        // Continue with other tenants even if one fails
      }
    }

    console.log('\n🎉 Migration completed successfully!')
    console.log('\n📋 Summary:')
    console.log(`   • Processed ${tenants.length} tenant(s)`)
    console.log('   • Added partial_quantity_fixed_prices table to each tenant database')
    console.log('   • Added partial_quantity_fixed_price_products junction table')
    console.log('   • Created proper indexes for optimal performance')
    console.log('\n💡 Next steps:')
    console.log('   1. Generate the Prisma client: npx prisma generate --schema=prisma/schema-tenant.prisma')
    console.log('   2. Update your promotion forms to include partial quantity fixed price management')
    console.log('   3. Test the new partial quantity fixed price functionality')
    
  } catch (error) {
    console.error('❌ Migration failed:', error)
    throw error
  } finally {
    await mainPrisma.$disconnect()
  }
}

// Run the migration if this file is executed directly
if (require.main === module) {
  addPartialQuantityFixedPriceTables()
    .then(() => {
      console.log('\n✨ Migration script completed')
      process.exit(0)
    })
    .catch((error) => {
      console.error('\n💥 Migration script failed:', error)
      process.exit(1)
    })
}

export { addPartialQuantityFixedPriceTables }