import { Pool } from "pg";
import * as dotenv from "dotenv";

dotenv.config();

interface Tenant {
  id: string;
  name: string;
  databaseName: string;
  databaseUrl: string;
}

async function addMissingUserId() {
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

        // Check if userId column exists
        const checkColumnResult = await tenantPool.query(`
          SELECT column_name 
          FROM information_schema.columns 
          WHERE table_name = 'employees' AND column_name = 'userId'
        `);

        if (checkColumnResult.rows.length === 0) {
          console.log("➕ Adding userId column...");
          
          await tenantPool.query(`
            ALTER TABLE "employees" ADD COLUMN "userId" TEXT;
          `);
          
          console.log("✅ userId column added");
          
          // Now add the unique constraint
          await tenantPool.query(`
            ALTER TABLE "employees" ADD CONSTRAINT "employees_userId_key" UNIQUE ("userId");
          `);
          
          console.log("✅ Unique constraint added");
        } else {
          console.log("✅ userId column already exists");
        }

      } catch (error: any) {
        console.error(`❌ Error for tenant ${tenant.name}:`, error.message);
      } finally {
        await tenantPool.end();
      }
    }

    console.log("\n" + "=".repeat(60));
    console.log("🎉 All tenants updated!");
    console.log("=".repeat(60) + "\n");

  } catch (error) {
    console.error("❌ Fatal error:", error);
    process.exit(1);
  } finally {
    await mainPool.end();
  }
}

addMissingUserId()
  .then(() => {
    console.log("✨ Update script completed");
    process.exit(0);
  })
  .catch((error) => {
    console.error("💥 Update script failed:", error);
    process.exit(1);
  });
