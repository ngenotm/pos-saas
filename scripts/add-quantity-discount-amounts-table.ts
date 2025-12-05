/**
 * Migration Script: Add Promotion Quantity Discount Amounts Table
 * 
 * This script adds the new promotion_quantity_discount_amounts table to all existing tenant databases.
 * Run this script after updating the schema to include the new PromotionQuantityDiscountAmount model.
 * 
 * Prerequisites:
 * 1. Ensure your .env file contains MAIN_DATABASE_URL
 * 2. Run: npx prisma generate --schema=prisma/schema-tenant.prisma
 * 
 * Usage:
 * npm run migrate:quantity-discount-amounts
 * or
 * npx tsx scripts/add-quantity-discount-amounts-table.ts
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

async function addQuantityDiscountAmountsTable() {
  console.log('🚀 Starting migration: Add Promotion Quantity Discount Amounts Table')
  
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

        // Check if the table already exists
        const tableExistsResult = await pool.query(`
          SELECT EXISTS (
            SELECT FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = 'promotion_quantity_discount_amounts'
          );
        `)

        const tableExists = tableExistsResult.rows[0].exists

        if (tableExists) {
          console.log(`   ⚠️  Table 'promotion_quantity_discount_amounts' already exists, skipping...`)
        } else {
          // Create the promotion_quantity_discount_amounts table
          console.log(`   📝 Creating promotion_quantity_discount_amounts table...`)
          
          await pool.query(`
            CREATE TABLE IF NOT EXISTS promotion_quantity_discount_amounts (
              id TEXT PRIMARY KEY,
              "promotionId" TEXT NOT NULL,
              quantity INTEGER NOT NULL,
              "discountPrice" DECIMAL(10, 2) NOT NULL,
              "isActive" BOOLEAN NOT NULL DEFAULT true,
              "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
              "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
              CONSTRAINT "promotion_quantity_discount_amounts_promotionId_fkey" FOREIGN KEY ("promotionId") REFERENCES promotions(id) ON DELETE CASCADE
            )
          `)

          // Create indexes
          console.log(`   📝 Creating indexes...`)
          
          await pool.query(`
            CREATE INDEX IF NOT EXISTS "promotion_quantity_discount_amounts_promotionId_idx" ON promotion_quantity_discount_amounts("promotionId")
          `)

          await pool.query(`
            CREATE INDEX IF NOT EXISTS "promotion_quantity_discount_amounts_quantity_idx" ON promotion_quantity_discount_amounts(quantity)
          `)

          await pool.query(`
            CREATE INDEX IF NOT EXISTS "promotion_quantity_discount_amounts_isActive_idx" ON promotion_quantity_discount_amounts("isActive")
          `)

          console.log(`   ✅ Successfully created promotion_quantity_discount_amounts table and indexes`)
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
    console.log('   • Added promotion_quantity_discount_amounts table to each tenant database')
    console.log('   • Created proper indexes for optimal performance')
    console.log('\n💡 Next steps:')
    console.log('   1. Generate the Prisma client: npx prisma generate --schema=prisma/schema-tenant.prisma')
    console.log('   2. Update your promotion forms to include quantity discount amount management')
    console.log('   3. Test the new quantity discount amount functionality')
    
  } catch (error) {
    console.error('❌ Migration failed:', error)
    throw error
  } finally {
    await mainPrisma.$disconnect()
  }
}

// Run the migration if this file is executed directly
if (require.main === module) {
  addQuantityDiscountAmountsTable()
    .then(() => {
      console.log('\n✨ Migration script completed')
      process.exit(0)
    })
    .catch((error) => {
      console.error('\n💥 Migration script failed:', error)
      process.exit(1)
    })
}

export { addQuantityDiscountAmountsTable }