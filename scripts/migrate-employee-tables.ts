import { Pool } from "pg";
import * as dotenv from "dotenv";

// Load environment variables
dotenv.config();

interface Tenant {
  id: string;
  name: string;
  databaseName: string;
  databaseUrl: string;
}

async function migrateEmployeeTables() {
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

        // Create Employee and EmployeeAttendance tables
        await tenantPool.query(`
          -- Create AttendanceStatus enum if it doesn't exist
          DO $$ BEGIN
            CREATE TYPE "AttendanceStatus" AS ENUM ('PRESENT', 'ABSENT', 'LATE', 'HALF_DAY', 'LEAVE');
          EXCEPTION
            WHEN duplicate_object THEN null;
          END $$;

          -- Create employees table
          CREATE TABLE IF NOT EXISTS "employees" (
            "id" TEXT NOT NULL,
            "userId" TEXT,
            "firstName" TEXT NOT NULL,
            "lastName" TEXT NOT NULL,
            "email" TEXT,
            "phone" TEXT,
            "role" TEXT NOT NULL,
            "hourlyRate" DECIMAL(10,2),
            "isActive" BOOLEAN NOT NULL DEFAULT true,
            "hiredAt" TIMESTAMP(3),
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT "employees_pkey" PRIMARY KEY ("id")
          );

          -- Create unique constraints for employees (if they don't exist)
          DO $$ BEGIN
            ALTER TABLE "employees" ADD CONSTRAINT "employees_userId_key" UNIQUE ("userId");
          EXCEPTION
            WHEN duplicate_table THEN null;
          END $$;

          DO $$ BEGIN
            ALTER TABLE "employees" ADD CONSTRAINT "employees_email_key" UNIQUE ("email");
          EXCEPTION
            WHEN duplicate_table THEN null;
          END $$;

          -- Create employee_attendances table
          CREATE TABLE IF NOT EXISTS "employee_attendances" (
            "id" TEXT NOT NULL,
            "employeeId" TEXT NOT NULL,
            "storeId" TEXT,
            "clockIn" TIMESTAMP(3) NOT NULL,
            "clockOut" TIMESTAMP(3),
            "status" "AttendanceStatus" NOT NULL DEFAULT 'PRESENT',
            "workHours" DECIMAL(5,2),
            "notes" TEXT,
            "approvedBy" TEXT,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT "employee_attendances_pkey" PRIMARY KEY ("id")
          );

          -- Add foreign key constraints
          DO $$ BEGIN
            ALTER TABLE "employee_attendances" 
            ADD CONSTRAINT "employee_attendances_employeeId_fkey" 
            FOREIGN KEY ("employeeId") REFERENCES "employees"("id") 
            ON DELETE CASCADE ON UPDATE CASCADE;
          EXCEPTION
            WHEN duplicate_object THEN null;
          END $$;

          DO $$ BEGIN
            ALTER TABLE "employee_attendances" 
            ADD CONSTRAINT "employee_attendances_storeId_fkey" 
            FOREIGN KEY ("storeId") REFERENCES "stores"("id") 
            ON DELETE SET NULL ON UPDATE CASCADE;
          EXCEPTION
            WHEN duplicate_object THEN null;
          END $$;

          -- Create indexes for employee_attendances
          CREATE INDEX IF NOT EXISTS "employee_attendances_employeeId_idx" ON "employee_attendances"("employeeId");
          CREATE INDEX IF NOT EXISTS "employee_attendances_storeId_idx" ON "employee_attendances"("storeId");
          CREATE INDEX IF NOT EXISTS "employee_attendances_clockIn_idx" ON "employee_attendances"("clockIn");
          CREATE INDEX IF NOT EXISTS "employee_attendances_status_idx" ON "employee_attendances"("status");

          -- Add employeeId to orders table if it doesn't exist
          DO $$ BEGIN
            ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "employeeId" TEXT;
          EXCEPTION
            WHEN duplicate_column THEN null;
          END $$;

          -- Add foreign key for orders.employeeId
          DO $$ BEGIN
            ALTER TABLE "orders" 
            ADD CONSTRAINT "orders_employeeId_fkey" 
            FOREIGN KEY ("employeeId") REFERENCES "employees"("id") 
            ON DELETE SET NULL ON UPDATE CASCADE;
          EXCEPTION
            WHEN duplicate_object THEN null;
          END $$;

          -- Create index for orders.employeeId
          CREATE INDEX IF NOT EXISTS "orders_employeeId_idx" ON "orders"("employeeId");
        `);

        console.log("✅ Employee tables created successfully for tenant:", tenant.name);

      } catch (error) {
        console.error(`❌ Error migrating tenant ${tenant.name}:`, error);
      } finally {
        await tenantPool.end();
      }
    }

    console.log("\n" + "=".repeat(60));
    console.log("🎉 All tenant migrations completed!");
    console.log("=".repeat(60) + "\n");

  } catch (error) {
    console.error("❌ Fatal error:", error);
    process.exit(1);
  } finally {
    await mainPool.end();
  }
}

// Run the migration
migrateEmployeeTables()
  .then(() => {
    console.log("✨ Migration script completed");
    process.exit(0);
  })
  .catch((error) => {
    console.error("💥 Migration script failed:", error);
    process.exit(1);
  });
