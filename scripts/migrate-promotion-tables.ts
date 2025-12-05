#!/usr/bin/env ts-node
/**
 * Migration script to add promotion tables to existing tenant databases
 * This script will:
 * 1. Fetch all tenants from the main database
 * 2. Connect to each tenant database
 * 3. Create promotion tables if they don't exist
 * 4. Add necessary indexes
 * 
 * Usage:
 * npm run migrate:promotions
 * or
 * npx ts-node scripts/migrate-promotion-tables.ts
 */

import { Pool } from 'pg'
import dotenv from 'dotenv'

// Load environment variables
dotenv.config()

// Note: You may need to generate the main Prisma client or use direct database queries
// const mainPrisma = new PrismaClient()

interface Tenant {
  id: string
  name: string
  databaseUrl: string
  databaseName: string
}

async function createPromotionTables(pool: Pool, tenantName: string): Promise<void> {
  console.log(`📦 Creating promotion tables for tenant: ${tenantName}`)

  try {
    // Check if promotions table already exists
    const tableExists = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'promotions'
      );
    `)

    if (tableExists.rows[0].exists) {
      console.log(`✅ Promotions table already exists for ${tenantName}`)
      return
    }

    // Create promotions table
    await pool.query(`
      CREATE TABLE promotions (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT,
        "promotionType" TEXT NOT NULL,
        "discountValue" DECIMAL(10, 2) NOT NULL,
        "discountType" TEXT NOT NULL,
        "minQuantity" INTEGER,
        "maxQuantity" INTEGER,
        "minAmount" DECIMAL(10, 2),
        "maxAmount" DECIMAL(10, 2),
        "startDate" TIMESTAMP(3) NOT NULL,
        "endDate" TIMESTAMP(3) NOT NULL,
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        "maxUses" INTEGER,
        "usageCount" INTEGER NOT NULL DEFAULT 0,
        "storeId" TEXT NOT NULL,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "promotions_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE
      )
    `)

    // Create indexes for promotions table
    await pool.query(`
      CREATE INDEX "promotions_storeId_idx" ON promotions("storeId")
    `)

    await pool.query(`
      CREATE INDEX "promotions_promotionType_idx" ON promotions("promotionType")
    `)

    await pool.query(`
      CREATE INDEX "promotions_startDate_endDate_idx" ON promotions("startDate", "endDate")
    `)

    await pool.query(`
      CREATE INDEX "promotions_isActive_idx" ON promotions("isActive")
    `)

    // Create promotion_products table
    await pool.query(`
      CREATE TABLE promotion_products (
        id TEXT PRIMARY KEY,
        "promotionId" TEXT NOT NULL,
        "productId" TEXT NOT NULL,
        quantity INTEGER,
        "isRequired" BOOLEAN NOT NULL DEFAULT false,
        "isFree" BOOLEAN NOT NULL DEFAULT false,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "promotion_products_promotionId_fkey" FOREIGN KEY ("promotionId") REFERENCES promotions(id) ON DELETE CASCADE,
        CONSTRAINT "promotion_products_productId_fkey" FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE CASCADE
      )
    `)

    // Create indexes and unique constraint for promotion_products
    await pool.query(`
      CREATE UNIQUE INDEX "promotion_products_promotionId_productId_key" ON promotion_products("promotionId", "productId")
    `)

    await pool.query(`
      CREATE INDEX "promotion_products_promotionId_idx" ON promotion_products("promotionId")
    `)

    await pool.query(`
      CREATE INDEX "promotion_products_productId_idx" ON promotion_products("productId")
    `)

    // Create promotion_categories table
    await pool.query(`
      CREATE TABLE promotion_categories (
        id TEXT PRIMARY KEY,
        "promotionId" TEXT NOT NULL,
        "categoryId" TEXT NOT NULL,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "promotion_categories_promotionId_fkey" FOREIGN KEY ("promotionId") REFERENCES promotions(id) ON DELETE CASCADE,
        CONSTRAINT "promotion_categories_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES categories(id) ON DELETE CASCADE
      )
    `)

    // Create indexes and unique constraint for promotion_categories
    await pool.query(`
      CREATE UNIQUE INDEX "promotion_categories_promotionId_categoryId_key" ON promotion_categories("promotionId", "categoryId")
    `)

    await pool.query(`
      CREATE INDEX "promotion_categories_promotionId_idx" ON promotion_categories("promotionId")
    `)

    await pool.query(`
      CREATE INDEX "promotion_categories_categoryId_idx" ON promotion_categories("categoryId")
    `)

    // Create promotion_usages table
    await pool.query(`
      CREATE TABLE promotion_usages (
        id TEXT PRIMARY KEY,
        "promotionId" TEXT NOT NULL,
        "orderId" TEXT,
        "customerId" TEXT,
        "discountAmount" DECIMAL(10, 2) NOT NULL,
        "usedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "promotion_usages_promotionId_fkey" FOREIGN KEY ("promotionId") REFERENCES promotions(id) ON DELETE CASCADE,
        CONSTRAINT "promotion_usages_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES orders(id) ON DELETE SET NULL,
        CONSTRAINT "promotion_usages_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES customers(id) ON DELETE SET NULL
      )
    `)

    // Create indexes for promotion_usages
    await pool.query(`
      CREATE INDEX "promotion_usages_promotionId_idx" ON promotion_usages("promotionId")
    `)

    await pool.query(`
      CREATE INDEX "promotion_usages_orderId_idx" ON promotion_usages("orderId")
    `)

    await pool.query(`
      CREATE INDEX "promotion_usages_customerId_idx" ON promotion_usages("customerId")
    `)

    await pool.query(`
      CREATE INDEX "promotion_usages_usedAt_idx" ON promotion_usages("usedAt")
    `)

    console.log(`✅ Successfully created promotion tables for ${tenantName}`)

  } catch (error) {
    console.error(`❌ Error creating promotion tables for ${tenantName}:`, error)
    throw error
  }
}

async function migrateTenant(tenant: Tenant): Promise<void> {
  const pool = new Pool({
    connectionString: tenant.databaseUrl,
  })

  try {
    await createPromotionTables(pool, tenant.name)
  } catch (error) {
    console.error(`❌ Failed to migrate tenant ${tenant.name}:`, error)
    throw error
  } finally {
    await pool.end()
  }
}

async function main(): Promise<void> {
  console.log('🚀 Starting promotion tables migration...')

  // Get main database URL from environment
  const mainDatabaseUrl = process.env.DATABASE_URL
  if (!mainDatabaseUrl) {
    console.error('❌ DATABASE_URL environment variable is not set')
    process.exit(1)
  }

  const mainPool = new Pool({
    connectionString: mainDatabaseUrl,
  })

  try {
    // Fetch all tenants using raw SQL
    console.log('📋 Fetching all tenants...')
    const result = await mainPool.query(`
      SELECT id, name, "databaseUrl", "databaseName"
      FROM tenants
      WHERE "isActive" = true
    `)

    const tenants: Tenant[] = result.rows

    console.log(`📊 Found ${tenants.length} tenants to migrate`)

    if (tenants.length === 0) {
      console.log('ℹ️  No tenants found. Migration completed.')
      return
    }

    // Migrate each tenant
    let successCount = 0
    let failureCount = 0

    for (const tenant of tenants) {
      try {
        console.log(`\n🔄 Migrating tenant: ${tenant.name} (${tenant.id})`)
        await migrateTenant(tenant)
        successCount++
      } catch (error) {
        console.error(`❌ Failed to migrate tenant ${tenant.name}:`, error)
        failureCount++
      }
    }

    // Summary
    console.log('\n📊 Migration Summary:')
    console.log(`✅ Successfully migrated: ${successCount} tenants`)
    console.log(`❌ Failed migrations: ${failureCount} tenants`)
    console.log(`📈 Total tenants: ${tenants.length}`)

    if (failureCount > 0) {
      console.log('\n⚠️  Some migrations failed. Please check the errors above and retry if needed.')
      process.exit(1)
    } else {
      console.log('\n🎉 All tenant databases have been successfully updated with promotion tables!')
    }

  } catch (error) {
    console.error('❌ Critical error during migration:', error)
    process.exit(1)
  } finally {
    await mainPool.end()
  }
}

// Handle process termination gracefully
process.on('SIGINT', async () => {
  console.log('\n🛑 Migration interrupted by user')
  process.exit(1)
})

process.on('SIGTERM', async () => {
  console.log('\n🛑 Migration terminated')
  process.exit(1)
})

// Run the migration
if (require.main === module) {
  main().catch((error) => {
    console.error('❌ Unhandled error:', error)
    process.exit(1)
  })
}

export { main as migratePromotionTables }