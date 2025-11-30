#!/usr/bin/env tsx

/**
 * Migration Script: Add Tax and ProductTax tables to existing tenant databases
 * 
 * This script migrates existing tenant databases to include:
 * - TaxType enum (INCLUDE, EXCLUDE)
 * - taxes table
 * - product_taxes table (many-to-many relationship)
 * 
 * Usage:
 * npm run migrate:tax-tables
 * or
 * npx tsx scripts/migrate-tax-tables.ts
 */

import './load-env'
import mainPrisma from '../lib/prisma-main'
import { TenantDatabaseManager } from '../lib/tenant-database-manager'

async function migrateTaxTables() {
  console.log('🚀 Starting Tax Tables Migration...')
  console.log('='.repeat(50))

  try {
    // Get all tenants from the main database
    const tenants = await mainPrisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        databaseUrl: true,
      }
    })

    if (tenants.length === 0) {
      console.log('⚠️  No tenants found to migrate')
      return
    }

    console.log(`📊 Found ${tenants.length} tenant(s) to migrate:`)
    tenants.forEach((tenant, index) => {
      console.log(`   ${index + 1}. ${tenant.name} (${tenant.slug})`)
    })
    console.log()

    // Migrate each tenant database using TenantDatabaseManager
    // The migrateTenantDatabase method already includes the tax tables we added
    for (let i = 0; i < tenants.length; i++) {
      const tenant = tenants[i]
      console.log(`[${i + 1}/${tenants.length}] Migrating: ${tenant.name}`)
      
      try {
        await TenantDatabaseManager.migrateTenantDatabase(tenant.databaseUrl)
        console.log(`✅ Successfully migrated: ${tenant.name}`)
      } catch (error) {
        console.error(`❌ Failed to migrate: ${tenant.name}`)
        console.error(`   Error: ${error instanceof Error ? error.message : 'Unknown error'}`)
        // Continue with other tenants instead of stopping
      }
    }

    console.log('\n🎉 Tax Tables Migration completed!')
    console.log(`✅ Successfully processed ${tenants.length} tenant database(s)`)

  } catch (error) {
    console.error('❌ Migration failed:', error)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

// Run the migration
migrateTaxTables()