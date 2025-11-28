/**
 * Migration Script: Add Master Variant Templates Tables
 * 
 * This script adds variant_templates, variant_options, product_variant_configs,
 * and product_variant_options tables to support reusable variant templates
 * 
 * Run with: npx tsx scripts/migrate-add-master-variants.ts
 */

import './load-env'
import mainPrisma from '../lib/prisma-main'
import { Pool } from 'pg'

interface Tenant {
  id: string
  name: string
  databaseUrl: string
}

interface MigrationResult {
  tenantId: string
  tenantName: string
  success: boolean
  error?: string
  tablesCreated?: string[]
}

async function migrateTenantDatabase(tenant: Tenant): Promise<MigrationResult> {
  console.log(`\n🔄 Migrating tenant: ${tenant.name} (${tenant.id})`)

  const pool = new Pool({
    connectionString: tenant.databaseUrl,
  })

  try {
    const tablesCreated: string[] = []

    // Check if tables already exist
    const checkTablesQuery = `
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_name IN ('variant_templates', 'variant_options', 'product_variant_configs', 'product_variant_options')
        AND table_schema = 'public'
    `
    const existingTables = await pool.query(checkTablesQuery)
    const existingTableNames = existingTables.rows.map((row) => row.table_name)

    console.log(`   📋 Existing tables: ${existingTableNames.join(', ') || 'none'}`)

    // 1. Create variant_templates table
    if (!existingTableNames.includes('variant_templates')) {
      console.log('   ➕ Creating variant_templates table...')
      await pool.query(`
        CREATE TABLE variant_templates (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          description TEXT,
          "displayOrder" INTEGER NOT NULL DEFAULT 0,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
      `)
      console.log('   ✅ variant_templates table created')
      tablesCreated.push('variant_templates')
    } else {
      console.log('   ⏭️  variant_templates table already exists')
    }

    // 2. Create variant_options table
    if (!existingTableNames.includes('variant_options')) {
      console.log('   ➕ Creating variant_options table...')
      await pool.query(`
        CREATE TABLE variant_options (
          id TEXT PRIMARY KEY,
          "templateId" TEXT NOT NULL,
          value TEXT NOT NULL,
          "displayOrder" INTEGER NOT NULL DEFAULT 0,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "variant_options_templateId_fkey" FOREIGN KEY ("templateId") 
            REFERENCES variant_templates(id) ON DELETE CASCADE ON UPDATE CASCADE
        );
        
        CREATE INDEX "variant_options_templateId_idx" ON variant_options("templateId");
      `)
      console.log('   ✅ variant_options table created')
      tablesCreated.push('variant_options')
    } else {
      console.log('   ⏭️  variant_options table already exists')
    }

    // 3. Create product_variant_configs table
    if (!existingTableNames.includes('product_variant_configs')) {
      console.log('   ➕ Creating product_variant_configs table...')
      await pool.query(`
        CREATE TABLE product_variant_configs (
          id TEXT PRIMARY KEY,
          "productId" TEXT NOT NULL,
          "templateId" TEXT NOT NULL,
          "isRequired" BOOLEAN NOT NULL DEFAULT false,
          "displayOrder" INTEGER NOT NULL DEFAULT 0,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "product_variant_configs_productId_fkey" FOREIGN KEY ("productId") 
            REFERENCES products(id) ON DELETE CASCADE ON UPDATE CASCADE,
          CONSTRAINT "product_variant_configs_templateId_fkey" FOREIGN KEY ("templateId") 
            REFERENCES variant_templates(id) ON DELETE CASCADE ON UPDATE CASCADE
        );
        
        CREATE INDEX "product_variant_configs_productId_idx" ON product_variant_configs("productId");
        CREATE INDEX "product_variant_configs_templateId_idx" ON product_variant_configs("templateId");
      `)
      console.log('   ✅ product_variant_configs table created')
      tablesCreated.push('product_variant_configs')
    } else {
      console.log('   ⏭️  product_variant_configs table already exists')
    }

    // 4. Create product_variant_options table
    if (!existingTableNames.includes('product_variant_options')) {
      console.log('   ➕ Creating product_variant_options table...')
      await pool.query(`
        CREATE TABLE product_variant_options (
          id TEXT PRIMARY KEY,
          "configId" TEXT NOT NULL,
          "optionId" TEXT NOT NULL,
          price DECIMAL(10,2),
          "priceAdjustment" DECIMAL(10,2) NOT NULL DEFAULT 0,
          sku TEXT,
          barcode TEXT,
          stock INTEGER,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "displayOrder" INTEGER NOT NULL DEFAULT 0,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "product_variant_options_configId_fkey" FOREIGN KEY ("configId") 
            REFERENCES product_variant_configs(id) ON DELETE CASCADE ON UPDATE CASCADE,
          CONSTRAINT "product_variant_options_optionId_fkey" FOREIGN KEY ("optionId") 
            REFERENCES variant_options(id) ON DELETE CASCADE ON UPDATE CASCADE,
          CONSTRAINT "product_variant_options_configId_optionId_key" UNIQUE ("configId", "optionId")
        );
        
        CREATE INDEX "product_variant_options_configId_idx" ON product_variant_options("configId");
        CREATE INDEX "product_variant_options_optionId_idx" ON product_variant_options("optionId");
      `)
      console.log('   ✅ product_variant_options table created')
      tablesCreated.push('product_variant_options')
    } else {
      console.log('   ⏭️  product_variant_options table already exists')
    }

    // Verify all columns exist
    console.log('   🔍 Verifying table structure...')
    const verifyQuery = `
      SELECT table_name, column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name IN ('variant_templates', 'variant_options', 'product_variant_configs', 'product_variant_options')
        AND table_schema = 'public'
      ORDER BY table_name, ordinal_position
    `
    const columns = await pool.query(verifyQuery)
    console.log(`   ✅ Verified ${columns.rows.length} columns across ${tablesCreated.length || existingTableNames.length} tables`)

    await pool.end()

    return {
      tenantId: tenant.id,
      tenantName: tenant.name,
      success: true,
      tablesCreated
    }

  } catch (error: any) {
    await pool.end()
    console.error(`   ❌ Error: ${error.message}`)
    return {
      tenantId: tenant.id,
      tenantName: tenant.name,
      success: false,
      error: error.message
    }
  }
}

async function migrateAllTenants() {
  console.log('🚀 Starting Master Variant Templates Migration...')
  console.log('='.repeat(60))

  try {
    // Get all tenants from main database
    const tenants = await mainPrisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        databaseUrl: true,
      },
    })

    if (tenants.length === 0) {
      console.log('⚠️  No tenants found in the database')
      return
    }

    console.log(`📊 Found ${tenants.length} tenant(s) to migrate\n`)

    const results: MigrationResult[] = []

    // Migrate each tenant database
    for (const tenant of tenants) {
      const result = await migrateTenantDatabase(tenant)
      results.push(result)
    }

    // Print summary
    console.log('\n' + '='.repeat(60))
    console.log('📊 MIGRATION SUMMARY')
    console.log('='.repeat(60))

    const successful = results.filter((r) => r.success)
    const failed = results.filter((r) => !r.success)

    console.log(`\n✅ Successful: ${successful.length}/${results.length}`)
    successful.forEach((r) => {
      const tablesCount = r.tablesCreated?.length || 0
      console.log(`   - ${r.tenantName} (${r.tenantId}): ${tablesCount} table(s) created`)
    })

    if (failed.length > 0) {
      console.log(`\n❌ Failed: ${failed.length}/${results.length}`)
      failed.forEach((r) => {
        console.log(`   - ${r.tenantName} (${r.tenantId}): ${r.error}`)
      })
    }

    console.log('\n' + '='.repeat(60))
    console.log('✨ Migration complete!')
    console.log('='.repeat(60))

  } catch (error: any) {
    console.error('❌ Migration failed:', error.message)
    throw error
  } finally {
    await mainPrisma.$disconnect()
  }
}

// Run migration
migrateAllTenants()
  .then(() => {
    console.log('\n🎉 All done!')
    process.exit(0)
  })
  .catch((error) => {
    console.error('\n💥 Migration script error:', error)
    process.exit(1)
  })
