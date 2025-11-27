/**
 * Migration Script: Add Product Variants Tables
 * 
 * This script adds product_variants and product_variant_items tables
 * to support product variations (size, color, material, etc.)
 * 
 * Run with: npx tsx scripts/migrate-add-product-variants.ts
 */

import './load-env'
import mainPrisma from '../lib/prisma-main'
import { Pool } from 'pg'

interface Tenant {
  id: string
  name: string
  databaseUrl: string
}

async function migrateTenantDatabase(tenant: Tenant) {
  console.log(`\n🔄 Migrating tenant: ${tenant.name} (${tenant.id})`)

  const pool = new Pool({
    connectionString: tenant.databaseUrl,
  })

  try {
    // Check if tables already exist
    const checkTablesQuery = `
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_name IN ('product_variants', 'product_variant_items')
        AND table_schema = 'public'
    `
    const existingTables = await pool.query(checkTablesQuery)
    const existingTableNames = existingTables.rows.map((row) => row.table_name)

    console.log(`   📋 Existing tables: ${existingTableNames.join(', ') || 'none'}`)

    // Create product_variants table if it doesn't exist
    if (!existingTableNames.includes('product_variants')) {
      console.log('   ➕ Creating product_variants table...')
      await pool.query(`
        CREATE TABLE product_variants (
          id TEXT PRIMARY KEY,
          "productId" TEXT NOT NULL,
          name TEXT NOT NULL,
          "displayOrder" INTEGER NOT NULL DEFAULT 0,
          "isRequired" BOOLEAN NOT NULL DEFAULT false,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "product_variants_productId_fkey" 
            FOREIGN KEY ("productId") 
            REFERENCES products(id) 
            ON DELETE CASCADE
        )
      `)

      console.log('   📇 Creating index on productId...')
      await pool.query(`
        CREATE INDEX "product_variants_productId_idx" 
        ON product_variants("productId")
      `)

      console.log('   ✅ product_variants table created successfully')
    } else {
      console.log('   ⏭️  product_variants table already exists')
    }

    // Create product_variant_items table if it doesn't exist
    if (!existingTableNames.includes('product_variant_items')) {
      console.log('   ➕ Creating product_variant_items table...')
      await pool.query(`
        CREATE TABLE product_variant_items (
          id TEXT PRIMARY KEY,
          "variantId" TEXT NOT NULL,
          value TEXT NOT NULL,
          "priceAdjustment" DECIMAL(10, 2) NOT NULL DEFAULT 0,
          sku TEXT,
          stock INTEGER,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "displayOrder" INTEGER NOT NULL DEFAULT 0,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "product_variant_items_variantId_fkey" 
            FOREIGN KEY ("variantId") 
            REFERENCES product_variants(id) 
            ON DELETE CASCADE
        )
      `)

      console.log('   📇 Creating index on variantId...')
      await pool.query(`
        CREATE INDEX "product_variant_items_variantId_idx" 
        ON product_variant_items("variantId")
      `)

      console.log('   ✅ product_variant_items table created successfully')
    } else {
      console.log('   ⏭️  product_variant_items table already exists')
    }

    // Verify the migration
    const verifyQuery = `
      SELECT 
        table_name,
        column_name,
        data_type,
        is_nullable
      FROM information_schema.columns
      WHERE table_name IN ('product_variants', 'product_variant_items')
        AND table_schema = 'public'
      ORDER BY table_name, ordinal_position
    `
    const verification = await pool.query(verifyQuery)

    console.log('   📊 Verification:')
    let currentTable = ''
    verification.rows.forEach((row) => {
      if (row.table_name !== currentTable) {
        currentTable = row.table_name
        console.log(`      ${currentTable}:`)
      }
      console.log(`        - ${row.column_name}: ${row.data_type}`)
    })

    console.log(`   ✅ Migration completed for ${tenant.name}`)
  } catch (error) {
    console.error(`   ❌ Error migrating ${tenant.name}:`, error)
    throw error
  } finally {
    await pool.end()
  }
}

async function main() {
  console.log('🚀 Starting migration: Add Product Variants Tables')
  console.log('=' .repeat(80))

  try {
    // Fetch all tenants
    const tenants = await mainPrisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        databaseUrl: true,
      },
    })

    console.log(`\n📦 Found ${tenants.length} tenant(s) to migrate`)

    if (tenants.length === 0) {
      console.log('\n⚠️  No tenants found. Nothing to migrate.')
      return
    }

    // Migrate each tenant database
    let successCount = 0
    let errorCount = 0

    for (const tenant of tenants) {
      try {
        await migrateTenantDatabase(tenant)
        successCount++
      } catch (error) {
        errorCount++
        console.error(`\n❌ Failed to migrate tenant ${tenant.name}:`, error)
      }
    }

    console.log('\n' + '='.repeat(80))
    console.log('📊 Migration Summary:')
    console.log(`   ✅ Successful: ${successCount}`)
    console.log(`   ❌ Failed: ${errorCount}`)
    console.log(`   📦 Total: ${tenants.length}`)
    console.log('=' .repeat(80))

    if (errorCount === 0) {
      console.log('\n🎉 All tenant databases migrated successfully!')
      console.log('\n📝 Next steps:')
      console.log('   1. Regenerate Prisma client: npx prisma generate --schema=prisma/schema-tenant.prisma')
      console.log('   2. Create UI for managing product variants')
      console.log('   3. Update product creation/edit forms')
      console.log('   4. Update order creation to support variant selection')
    } else {
      console.log('\n⚠️  Some migrations failed. Please check the errors above.')
      process.exit(1)
    }
  } catch (error) {
    console.error('\n❌ Migration failed:', error)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

// Run the migration
main()
  .catch((error) => {
    console.error('Fatal error:', error)
    process.exit(1)
  })
