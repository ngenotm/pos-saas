import { Pool } from "pg";
import * as dotenv from "dotenv";

dotenv.config();

interface Tenant {
  id: string;
  name: string;
  databaseName: string;
  databaseUrl: string;
}

async function fixEmployeeColumns() {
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

      const tenantPool = new Pool({
        connectionString: tenant.databaseUrl,
      });

      try {
        console.log(`🔗 Connected to: ${tenant.databaseName}`);

        // Check if employees table exists and what columns it has
        const checkTableResult = await tenantPool.query(`
          SELECT column_name, data_type 
          FROM information_schema.columns 
          WHERE table_name = 'employees'
          ORDER BY ordinal_position
        `);

        if (checkTableResult.rows.length === 0) {
          console.log("ℹ️  Employee table doesn't exist yet - skipping");
          continue;
        }

        console.log("📋 Existing columns:", checkTableResult.rows.map(r => r.column_name).join(", "));

        // Rename columns if they have wrong casing
        const hasLowercaseColumns = checkTableResult.rows.some(r => r.column_name === 'userid');
        
        if (hasLowercaseColumns) {
          console.log("🔧 Fixing column names...");
          
          await tenantPool.query(`
            -- Rename columns to match Prisma schema
            ALTER TABLE "employees" RENAME COLUMN "userid" TO "userId";
            ALTER TABLE "employees" RENAME COLUMN "firstname" TO "firstName";
            ALTER TABLE "employees" RENAME COLUMN "lastname" TO "lastName";
            ALTER TABLE "employees" RENAME COLUMN "hourlyrate" TO "hourlyRate";
            ALTER TABLE "employees" RENAME COLUMN "isactive" TO "isActive";
            ALTER TABLE "employees" RENAME COLUMN "hiredat" TO "hiredAt";
            ALTER TABLE "employees" RENAME COLUMN "createdat" TO "createdAt";
            ALTER TABLE "employees" RENAME COLUMN "updatedat" TO "updatedAt";
          `);
          
          console.log("✅ Column names fixed");
        } else {
          console.log("✅ Column names already correct");
        }

      } catch (error: any) {
        if (error.code === '42703') {
          console.log("✅ Columns already renamed or table structure is correct");
        } else {
          console.error(`❌ Error for tenant ${tenant.name}:`, error.message);
        }
      } finally {
        await tenantPool.end();
      }
    }

    console.log("\n" + "=".repeat(60));
    console.log("🎉 All tenants processed!");
    console.log("=".repeat(60) + "\n");

  } catch (error) {
    console.error("❌ Fatal error:", error);
    process.exit(1);
  } finally {
    await mainPool.end();
  }
}

fixEmployeeColumns()
  .then(() => {
    console.log("✨ Fix script completed");
    process.exit(0);
  })
  .catch((error) => {
    console.error("💥 Fix script failed:", error);
    process.exit(1);
  });
