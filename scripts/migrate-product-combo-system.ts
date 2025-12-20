/**
 * Migration Script: Product Combo/Bundle System
 * 
 * This script adds the product combo system to all tenant databases:
 * 1. Adds ProductType enum (SIMPLE, COMBO)
 * 2. Adds combo fields to products table
 * 3. Creates product_combo_items junction table
 * 4. Creates combo_selections table
 * 5. Creates combo_selection_items table
 * 6. Adds indexes for performance
 * 
 * Usage: tsx scripts/migrate-product-combo-system.ts
 */

// Load environment variables FIRST
import './load-env';

import mainPrisma from '../lib/prisma-main';
import { Pool } from 'pg';

interface MigrationResult {
  tenantId: string;
  tenantName: string;
  success: boolean;
  error?: string;
}

async function runMigrationSQL(databaseUrl: string): Promise<void> {
  const pool = new Pool({ connectionString: databaseUrl });
  
  try {
    // Start transaction
    await pool.query('BEGIN');
    
    // 1. Create ProductType enum if not exists
    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "ProductType" AS ENUM ('SIMPLE', 'COMBO');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);
    
    // 2. Add combo fields to products table
    await pool.query(`
      DO $$ BEGIN
        -- Add productType column
        ALTER TABLE products ADD COLUMN IF NOT EXISTS "productType" "ProductType" DEFAULT 'SIMPLE';
        
        -- Add allowComboCustomization column
        ALTER TABLE products ADD COLUMN IF NOT EXISTS "allowComboCustomization" BOOLEAN DEFAULT false;
        
        -- Add comboTrackInventory column
        ALTER TABLE products ADD COLUMN IF NOT EXISTS "comboTrackInventory" BOOLEAN DEFAULT true;
      END $$;
    `);
    
    // 3. Create product_combo_items table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS product_combo_items (
        id TEXT PRIMARY KEY,
        "comboProductId" TEXT NOT NULL,
        "componentProductId" TEXT NOT NULL,
        "variantCombinationId" TEXT,
        
        "groupId" TEXT,
        "groupName" TEXT,
        "groupDescription" TEXT,
        
        quantity INTEGER NOT NULL DEFAULT 1,
        "minQuantity" INTEGER NOT NULL DEFAULT 0,
        "maxQuantity" INTEGER,
        "isRequired" BOOLEAN NOT NULL DEFAULT false,
        
        "isDefault" BOOLEAN NOT NULL DEFAULT false,
        "allowSubstitution" BOOLEAN NOT NULL DEFAULT false,
        "priceAdjustment" DECIMAL(10,2) NOT NULL DEFAULT 0,
        
        "displayOrder" INTEGER NOT NULL DEFAULT 0,
        "isAvailable" BOOLEAN NOT NULL DEFAULT true,
        
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        
        CONSTRAINT "product_combo_items_comboProductId_fkey" 
          FOREIGN KEY ("comboProductId") REFERENCES products(id) ON DELETE CASCADE,
        CONSTRAINT "product_combo_items_componentProductId_fkey" 
          FOREIGN KEY ("componentProductId") REFERENCES products(id) ON DELETE CASCADE,
        CONSTRAINT "product_combo_items_variantCombinationId_fkey" 
          FOREIGN KEY ("variantCombinationId") REFERENCES product_variant_combinations(id) ON DELETE SET NULL
      );
    `);
    
    // 4. Create unique constraint for product_combo_items
    await pool.query(`
      DO $$ BEGIN
        CREATE UNIQUE INDEX IF NOT EXISTS "product_combo_items_combo_component_group_variant_key"
          ON product_combo_items ("comboProductId", "componentProductId", "groupId", "variantCombinationId");
      EXCEPTION
        WHEN duplicate_table THEN null;
      END $$;
    `);
    
    // 5. Create indexes for product_combo_items
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "product_combo_items_comboProductId_idx" ON product_combo_items ("comboProductId");
      CREATE INDEX IF NOT EXISTS "product_combo_items_componentProductId_idx" ON product_combo_items ("componentProductId");
      CREATE INDEX IF NOT EXISTS "product_combo_items_groupId_idx" ON product_combo_items ("groupId");
      CREATE INDEX IF NOT EXISTS "product_combo_items_isAvailable_idx" ON product_combo_items ("isAvailable");
      CREATE INDEX IF NOT EXISTS "product_combo_items_displayOrder_idx" ON product_combo_items ("displayOrder");
    `);
    
    // 6. Create combo_selections table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS combo_selections (
        id TEXT PRIMARY KEY,
        "orderItemId" TEXT NOT NULL UNIQUE,
        selections TEXT NOT NULL,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        
        CONSTRAINT "combo_selections_orderItemId_fkey" 
          FOREIGN KEY ("orderItemId") REFERENCES order_items(id) ON DELETE CASCADE
      );
    `);
    
    // 7. Create index for combo_selections
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "combo_selections_orderItemId_idx" ON combo_selections ("orderItemId");
    `);
    
    // 8. Create combo_selection_items table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS combo_selection_items (
        id TEXT PRIMARY KEY,
        "comboSelectionId" TEXT NOT NULL,
        "groupId" TEXT,
        "productId" TEXT NOT NULL,
        "variantCombinationId" TEXT,
        quantity INTEGER NOT NULL DEFAULT 1,
        "priceAdjustment" DECIMAL(10,2) NOT NULL DEFAULT 0,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        
        CONSTRAINT "combo_selection_items_comboSelectionId_fkey" 
          FOREIGN KEY ("comboSelectionId") REFERENCES combo_selections(id) ON DELETE CASCADE,
        CONSTRAINT "combo_selection_items_productId_fkey" 
          FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE RESTRICT,
        CONSTRAINT "combo_selection_items_variantCombinationId_fkey" 
          FOREIGN KEY ("variantCombinationId") REFERENCES product_variant_combinations(id) ON DELETE SET NULL
      );
    `);
    
    // 9. Create indexes for combo_selection_items
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "combo_selection_items_comboSelectionId_idx" ON combo_selection_items ("comboSelectionId");
      CREATE INDEX IF NOT EXISTS "combo_selection_items_productId_idx" ON combo_selection_items ("productId");
      CREATE INDEX IF NOT EXISTS "combo_selection_items_groupId_idx" ON combo_selection_items ("groupId");
      CREATE INDEX IF NOT EXISTS "combo_selection_items_variantCombinationId_idx" ON combo_selection_items ("variantCombinationId");
    `);
    
    // 10. Create index for productType on products table
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "products_productType_idx" ON products ("productType");
    `);
    
    // Commit transaction
    await pool.query('COMMIT');
    
    console.log('✅ Migration completed successfully');
    
  } catch (error) {
    await pool.query('ROLLBACK');
    throw error;
  } finally {
    await pool.end();
  }
}

async function migrateAllTenants(): Promise<void> {
  console.log('🚀 Starting Product Combo System Migration...\n');
  
  const results: MigrationResult[] = [];
  
  try {
    // Fetch all active tenants
    const tenants = await mainPrisma.tenant.findMany({
      where: {
        status: {
          in: ['ACTIVE', 'TRIAL']
        }
      },
      select: {
        id: true,
        name: true,
        databaseUrl: true,
      },
    });
    
    console.log(`📊 Found ${tenants.length} active tenants\n`);
    
    // Migrate each tenant
    for (const tenant of tenants) {
      console.log(`🔄 Migrating tenant: ${tenant.name} (${tenant.id})`);
      
      try {
        await runMigrationSQL(tenant.databaseUrl);
        
        results.push({
          tenantId: tenant.id,
          tenantName: tenant.name,
          success: true,
        });
        
        console.log(`✅ Successfully migrated: ${tenant.name}\n`);
        
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        
        results.push({
          tenantId: tenant.id,
          tenantName: tenant.name,
          success: false,
          error: errorMessage,
        });
        
        console.error(`❌ Failed to migrate ${tenant.name}:`, errorMessage, '\n');
      }
    }
    
    // Print summary
    console.log('\n' + '='.repeat(60));
    console.log('📈 MIGRATION SUMMARY');
    console.log('='.repeat(60));
    
    const successful = results.filter(r => r.success).length;
    const failed = results.filter(r => !r.success).length;
    
    console.log(`Total tenants: ${results.length}`);
    console.log(`✅ Successful: ${successful}`);
    console.log(`❌ Failed: ${failed}`);
    
    if (failed > 0) {
      console.log('\n❌ Failed Tenants:');
      results
        .filter(r => !r.success)
        .forEach(r => {
          console.log(`  - ${r.tenantName} (${r.tenantId})`);
          console.log(`    Error: ${r.error}`);
        });
    }
    
    console.log('='.repeat(60) + '\n');
    
  } catch (error) {
    console.error('💥 Fatal error during migration:', error);
    throw error;
  } finally {
    await mainPrisma.$disconnect();
  }
}

// Run migration
migrateAllTenants()
  .then(() => {
    console.log('✨ Migration process completed');
    process.exit(0);
  })
  .catch((error) => {
    console.error('💥 Migration process failed:', error);
    process.exit(1);
  });
