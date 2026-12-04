-- Migration to add roleId column to employees table and populate it
-- This migration adds the roleId foreign key to link employees to the roles table

-- Step 1: Add the roleId column (nullable initially)
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='employees' AND column_name='roleId') THEN
        ALTER TABLE "employees" ADD COLUMN "roleId" TEXT;
    END IF;
END $$;

-- Step 2: Create roles table if it doesn't exist
CREATE TABLE IF NOT EXISTS "roles" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "name" TEXT NOT NULL UNIQUE,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Step 3: Create modules table if it doesn't exist
CREATE TABLE IF NOT EXISTS "modules" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "name" TEXT NOT NULL UNIQUE,
    "displayName" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Step 4: Create role_modules junction table if it doesn't exist
CREATE TABLE IF NOT EXISTS "role_modules" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "roleId" TEXT NOT NULL,
    "moduleId" TEXT NOT NULL,
    "canRead" BOOLEAN NOT NULL DEFAULT false,
    "canWrite" BOOLEAN NOT NULL DEFAULT false,
    "canDelete" BOOLEAN NOT NULL DEFAULT false,
    "canAdmin" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "role_modules_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "roles" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "role_modules_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "modules" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Add unique constraint for role-module combination if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'role_modules_roleId_moduleId_key'
    ) THEN
        ALTER TABLE "role_modules" ADD CONSTRAINT "role_modules_roleId_moduleId_key" UNIQUE ("roleId", "moduleId");
    END IF;
END $$;

-- Step 5: Insert default roles
INSERT INTO "roles" ("name", "description", "isDefault") VALUES
('Administrator', 'Full system access', false),
('Store Manager', 'Store management and operations', false),
('Assistant Manager', 'Assistant management role', false),
('Inventory Manager', 'Inventory and product management', false),
('Cashier', 'Point of sale operations', true),
('Sales Associate', 'Sales and customer service', false),
('Customer Service', 'Customer support and service', false),
('Security', 'Security and monitoring', false),
('Maintenance', 'System maintenance', false)
ON CONFLICT ("name") DO NOTHING;

-- Step 6: Insert default modules
INSERT INTO "modules" ("name", "displayName", "description", "category", "sortOrder") VALUES
('dashboard', 'Dashboard', 'Main dashboard and overview', 'core', 1),
('products', 'Products', 'Product management', 'inventory', 2),
('inventory', 'Inventory', 'Stock and inventory tracking', 'inventory', 3),
('orders', 'Orders', 'Order management and processing', 'sales', 4),
('customers', 'Customers', 'Customer management', 'sales', 5),
('suppliers', 'Suppliers', 'Supplier management', 'inventory', 6),
('reports', 'Reports', 'Analytics and reporting', 'management', 7),
('settings', 'Settings', 'System settings and configuration', 'management', 8),
('user_management', 'User Management', 'Employee and user management', 'management', 9),
('financial', 'Financial', 'Financial management and accounting', 'management', 10),
('promotions', 'Promotions', 'Discount and promotion management', 'sales', 11),
('sync', 'Data Sync', 'Data synchronization', 'core', 12)
ON CONFLICT ("name") DO NOTHING;

-- Step 7: Populate roleId for existing employees based on their role string
-- This will match existing role strings to the new role records
UPDATE "employees" 
SET "roleId" = (
    SELECT "roles"."id" 
    FROM "roles" 
    WHERE "roles"."name" = "employees"."role"
)
WHERE "roleId" IS NULL AND "role" IS NOT NULL;

-- Step 8: For any employees with roles that don't exist in the roles table, create them
INSERT INTO "roles" ("name", "description", "isActive", "isDefault")
SELECT DISTINCT 
    "employees"."role",
    'Auto-created role from existing employee data',
    true,
    false
FROM "employees" 
WHERE "employees"."role" IS NOT NULL 
    AND "employees"."roleId" IS NULL
    AND NOT EXISTS (
        SELECT 1 FROM "roles" WHERE "roles"."name" = "employees"."role"
    );

-- Step 9: Update employees again to catch any newly created roles
UPDATE "employees" 
SET "roleId" = (
    SELECT "roles"."id" 
    FROM "roles" 
    WHERE "roles"."name" = "employees"."role"
)
WHERE "roleId" IS NULL AND "role" IS NOT NULL;

-- Step 10: Add the foreign key constraint
ALTER TABLE "employees" 
ADD CONSTRAINT IF NOT EXISTS "employees_roleId_fkey" 
FOREIGN KEY ("roleId") REFERENCES "roles" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Step 11: Add index on roleId for better performance
CREATE INDEX IF NOT EXISTS "employees_roleId_idx" ON "employees"("roleId");

-- Step 12: Add indexes for role_modules table
CREATE INDEX IF NOT EXISTS "role_modules_roleId_idx" ON "role_modules"("roleId");
CREATE INDEX IF NOT EXISTS "role_modules_moduleId_idx" ON "role_modules"("moduleId");

-- Step 13: Set up default permissions for Administrator role (full access)
INSERT INTO "role_modules" ("roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
SELECT 
    r.id,
    m.id,
    true,
    true,
    true,
    true
FROM "roles" r
CROSS JOIN "modules" m
WHERE r.name = 'Administrator'
ON CONFLICT ("roleId", "moduleId") DO NOTHING;

-- Step 14: Set up permissions for Cashier role (basic POS access)
INSERT INTO "role_modules" ("roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
SELECT 
    r.id,
    m.id,
    true,
    CASE WHEN m.name IN ('orders', 'customers') THEN true ELSE false END,
    false,
    false
FROM "roles" r
CROSS JOIN "modules" m
WHERE r.name = 'Cashier'
    AND m.name IN ('dashboard', 'orders', 'customers', 'products', 'inventory')
ON CONFLICT ("roleId", "moduleId") DO NOTHING;

-- Step 15: Set up permissions for Store Manager role (management access)
INSERT INTO "role_modules" ("roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
SELECT 
    r.id,
    m.id,
    true,
    true,
    CASE WHEN m.name NOT IN ('user_management', 'settings') THEN true ELSE false END,
    false
FROM "roles" r
CROSS JOIN "modules" m
WHERE r.name = 'Store Manager'
ON CONFLICT ("roleId", "moduleId") DO NOTHING;