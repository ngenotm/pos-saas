/**
 * Migrate Variant Combination Tables
 * 
 * This script adds the new variant combination tables to all existing tenant databases:
 * - product_variant_dimensions
 * - product_variant_combinations
 * - product_variant_combination_options
 * 
 * Usage:
 *   npx tsx scripts/migrate-variant-combination-tables.ts
 */

import { Pool } from 'pg'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

interface Tenant {
  id: string
  name: string
  databaseName: string
  databaseUrl: string
}

async function migrateTenant(tenant: Tenant) {
  const pool = new Pool({
    connectionString: tenant.databaseUrl,
  })

  try {
    console.log(`\n📦 Migrating ${tenant.name} (${tenant.databaseName})...`)

    // Check if variant_templates already exists
    const templateCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_name = 'variant_templates'
      )
    `)

    if (!templateCheck.rows[0].exists) {
      console.log(`  📝 Creating variant_templates table...`)
      
      // Create variant_templates table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS variant_templates (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          description TEXT,
          "displayOrder" INTEGER NOT NULL DEFAULT 0,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `)

      console.log(`  ✅ Created variant_templates table`)
    }

    // Check if variant_options already exists
    const optionsCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_name = 'variant_options'
      )
    `)

    if (!optionsCheck.rows[0].exists) {
      console.log(`  � Creating variant_options table...`)
      
      // Create variant_options table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS variant_options (
          id TEXT PRIMARY KEY,
          "templateId" TEXT NOT NULL,
          value TEXT NOT NULL,
          "displayOrder" INTEGER NOT NULL DEFAULT 0,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "variant_options_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES variant_templates(id) ON DELETE CASCADE
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "variant_options_templateId_idx" ON variant_options("templateId")
      `)

      console.log(`  ✅ Created variant_options table`)
    }

    // Check if product_variant_dimensions already exists
    const dimensionsCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_name = 'product_variant_dimensions'
      )
    `)

    if (dimensionsCheck.rows[0].exists) {
      console.log(`  ⏭️  Product variant tables already exist, skipping...`)
      return
    }

    // Create product_variant_dimensions table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS product_variant_dimensions (
        id TEXT PRIMARY KEY,
        "productId" TEXT NOT NULL,
        "templateId" TEXT NOT NULL,
        "displayOrder" INTEGER NOT NULL DEFAULT 0,
        "isRequired" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "product_variant_dimensions_productId_fkey" FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE CASCADE,
        CONSTRAINT "product_variant_dimensions_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES variant_templates(id) ON DELETE CASCADE,
        CONSTRAINT "product_variant_dimensions_productId_templateId_key" UNIQUE ("productId", "templateId")
      )
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "product_variant_dimensions_productId_idx" ON product_variant_dimensions("productId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "product_variant_dimensions_templateId_idx" ON product_variant_dimensions("templateId")
    `)

    console.log(`  ✅ Created product_variant_dimensions table`)

    // Create product_variant_combinations table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS product_variant_combinations (
        id TEXT PRIMARY KEY,
        "productId" TEXT NOT NULL,
        sku TEXT UNIQUE NOT NULL,
        barcode TEXT UNIQUE,
        price DECIMAL(10, 2) NOT NULL,
        cost DECIMAL(10, 2),
        stock INTEGER NOT NULL DEFAULT 0,
        "lowStockThreshold" INTEGER DEFAULT 10,
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        image TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "product_variant_combinations_productId_fkey" FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE CASCADE
      )
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "product_variant_combinations_productId_idx" ON product_variant_combinations("productId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "product_variant_combinations_sku_idx" ON product_variant_combinations(sku)
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "product_variant_combinations_barcode_idx" ON product_variant_combinations(barcode)
    `)

    console.log(`  ✅ Created product_variant_combinations table`)

    // Create product_variant_combination_options table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS product_variant_combination_options (
        id TEXT PRIMARY KEY,
        "combinationId" TEXT NOT NULL,
        "optionId" TEXT NOT NULL,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "product_variant_combination_options_combinationId_fkey" FOREIGN KEY ("combinationId") REFERENCES product_variant_combinations(id) ON DELETE CASCADE,
        CONSTRAINT "product_variant_combination_options_optionId_fkey" FOREIGN KEY ("optionId") REFERENCES variant_options(id) ON DELETE CASCADE,
        CONSTRAINT "product_variant_combination_options_combinationId_optionId_key" UNIQUE ("combinationId", "optionId")
      )
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "product_variant_combination_options_combinationId_idx" ON product_variant_combination_options("combinationId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "product_variant_combination_options_optionId_idx" ON product_variant_combination_options("optionId")
    `)

    console.log(`  ✅ Created product_variant_combination_options table`)

    console.log(`✅ ${tenant.name} migration completed successfully`)

  } catch (error) {
    console.error(`❌ Error migrating ${tenant.name}:`, error)
    throw error
  } finally {
    await pool.end()
  }
}

async function main() {
  const mainDatabaseUrl = process.env.MAIN_DATABASE_URL
  
  if (!mainDatabaseUrl) {
    throw new Error('MAIN_DATABASE_URL environment variable is not set')
  }

  const mainPool = new Pool({
    connectionString: mainDatabaseUrl,
  })

  try {
    console.log('🚀 Starting variant combination tables migration...')
    
    // Fetch all tenants from main database
    console.log('🔍 Fetching all tenants from main database...')
    const tenantsResult = await mainPool.query<Tenant>(`
      SELECT id, name, "databaseName", "databaseUrl"
      FROM tenants
    `)
    
    const tenants = tenantsResult.rows
    console.log(`📊 Tenants to migrate: ${tenants.length}`)

    for (const tenant of tenants) {
      await migrateTenant(tenant)
    }

    console.log('\n✅ All tenants migrated successfully!')
    console.log('\n📝 Summary:')
    console.log('   - Added product_variant_dimensions table')
    console.log('   - Added product_variant_combinations table')
    console.log('   - Added product_variant_combination_options table')
    console.log('   - Created all necessary indexes and foreign keys')
    
  } finally {
    await mainPool.end()
  }
}

main()
  .then(() => {
    console.log('\n✨ Migration completed!')
    process.exit(0)
  })
  .catch((error) => {
    console.error('\n❌ Migration failed:', error)
    process.exit(1)
  })
