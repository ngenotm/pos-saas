import { Pool } from "pg";
import * as dotenv from "dotenv";
import { execSync } from "child_process";

// Load environment variables
dotenv.config();

// Define tenant type based on actual schema
interface Tenant {
  id: string;
  name: string;
  databaseName: string;
  databaseUrl: string;
}

async function migrateInventoryVariants() {
  // Connect to main database to get tenant list
  const mainPool = new Pool({
    connectionString: process.env.MAIN_DATABASE_URL,
  });

  try {
    console.log("🔍 Fetching all tenants...");
    const tenantsResult = await mainPool.query<Tenant>(`
      SELECT id, name, "databaseName", "databaseUrl"
      FROM tenants
    `);
    
    const tenants = tenantsResult.rows;
    console.log(`✅ Found ${tenants.length} tenants\n`);

    for (const tenant of tenants) {
      console.log(`\n${"=".repeat(60)}`);
      console.log(`📦 Processing Tenant: ${tenant.name} (ID: ${tenant.id})`);
      console.log(`${"=".repeat(60)}`);

      // Create connection pool for this tenant using databaseUrl
      const tenantPool = new Pool({
        connectionString: tenant.databaseUrl,
      });

      try {
        console.log(`🔗 Connected to: ${tenant.databaseName}`);

        // Execute migration SQL
        await tenantPool.query(`
          DO $$
          BEGIN
            -- Add variantCombinationId column if it doesn't exist
            IF NOT EXISTS (
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'inventory_transactions' 
              AND column_name = 'variant_combination_id'
            ) THEN
              ALTER TABLE "inventory_transactions" 
              ADD COLUMN "variant_combination_id" TEXT;
              
              RAISE NOTICE 'Added variant_combination_id column';
            ELSE
              RAISE NOTICE 'variant_combination_id column already exists';
            END IF;

            -- Create index on variantCombinationId if it doesn't exist
            IF NOT EXISTS (
              SELECT 1 FROM pg_indexes 
              WHERE tablename = 'inventory_transactions' 
              AND indexname = 'inventory_transactions_variant_combination_id_idx'
            ) THEN
              CREATE INDEX "inventory_transactions_variant_combination_id_idx" 
              ON "inventory_transactions"("variant_combination_id");
              
              RAISE NOTICE 'Created index on variant_combination_id';
            ELSE
              RAISE NOTICE 'Index on variant_combination_id already exists';
            END IF;

            -- Add foreign key constraint if it doesn't exist
            IF NOT EXISTS (
              SELECT 1 FROM information_schema.table_constraints 
              WHERE constraint_name = 'inventory_transactions_variant_combination_id_fkey'
              AND table_name = 'inventory_transactions'
            ) THEN
              ALTER TABLE "inventory_transactions"
              ADD CONSTRAINT "inventory_transactions_variant_combination_id_fkey"
              FOREIGN KEY ("variant_combination_id")
              REFERENCES "product_variant_combinations"("id")
              ON DELETE CASCADE
              ON UPDATE CASCADE;
              
              RAISE NOTICE 'Added foreign key constraint';
            ELSE
              RAISE NOTICE 'Foreign key constraint already exists';
            END IF;
          END $$;
        `);

        // Verify the changes
        const verifyResult = await tenantPool.query<{ column_exists: boolean }>(`
          SELECT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'inventory_transactions' 
            AND column_name = 'variant_combination_id'
          ) as column_exists
        `);

        if (verifyResult.rows[0].column_exists) {
          console.log("✅ Migration successful for tenant:", tenant.name);
        } else {
          console.log("❌ Migration verification failed for tenant:", tenant.name);
        }

      } catch (error) {
        console.error(`❌ Error migrating tenant ${tenant.name}:`, error);
      } finally {
        await tenantPool.end();
      }
    }

    console.log("\n" + "=".repeat(60));
    console.log("🎉 All tenant migrations completed!");
    console.log("=".repeat(60) + "\n");
    
    // Regenerate Prisma Client to pick up schema changes
    console.log("🔄 Regenerating Prisma Client...");
    try {
      execSync("npx prisma generate --schema=./prisma/schema-tenant.prisma", { 
        stdio: "inherit" 
      });
      console.log("✅ Prisma Client regenerated successfully");
    } catch (error) {
      console.error("❌ Error regenerating Prisma Client:", error);
    }

  } catch (error) {
    console.error("❌ Fatal error:", error);
    process.exit(1);
  } finally {
    await mainPool.end();
  }
}

// Run the migration
migrateInventoryVariants()
  .then(() => {
    console.log("✨ Migration script completed");
    process.exit(0);
  })
  .catch((error) => {
    console.error("💥 Migration script failed:", error);
    process.exit(1);
  });
