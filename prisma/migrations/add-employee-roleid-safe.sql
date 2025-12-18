-- Safe migration to add roleId column and RBAC tables
-- This migration checks if tables/columns exist before creating them

-- Step 1: Add the roleId column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='employees' AND column_name='roleId') THEN
        ALTER TABLE "employees" ADD COLUMN "roleId" TEXT;
    END IF;
END $$;

-- Step 2: Create roles table if it doesn't exist
CREATE TABLE IF NOT EXISTS "roles" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL UNIQUE,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Step 3: Create modules table if it doesn't exist
CREATE TABLE IF NOT EXISTS "modules" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL UNIQUE,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Step 4: Create role_modules junction table if it doesn't exist
CREATE TABLE IF NOT EXISTS "role_modules" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "roleId" TEXT NOT NULL,
    "moduleId" TEXT NOT NULL,
    "permissions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE("roleId", "moduleId")
);

-- Step 5: Insert default roles if they don't exist
INSERT INTO "roles" ("id", "name", "description", "isActive", "isDefault") 
SELECT * FROM (VALUES 
    ('role-manager', 'Manager', 'Full access to manage store operations, staff, and inventory', true, false),
    ('role-cashier', 'Cashier', 'Can process sales, handle cash transactions, and serve customers', true, true),
    ('role-staff', 'Staff', 'Basic access to assist with operations and customer service', true, false)
) AS new_roles(id, name, description, isActive, isDefault)
WHERE NOT EXISTS (SELECT 1 FROM "roles" WHERE "id" = new_roles.id);

-- Step 6: Insert default modules if they don't exist
INSERT INTO "modules" ("id", "name", "description") 
SELECT * FROM (VALUES 
    ('module-sales', 'Sales', 'Point of sale and transaction management'),
    ('module-inventory', 'Inventory', 'Product and stock management'),
    ('module-reports', 'Reports', 'Analytics and reporting features'),
    ('module-staff', 'Staff Management', 'Employee and user management'),
    ('module-settings', 'Settings', 'System configuration and preferences')
) AS new_modules(id, name, description)
WHERE NOT EXISTS (SELECT 1 FROM "modules" WHERE "id" = new_modules.id);

-- Step 7: Set up role-module permissions if they don't exist
-- Manager gets all modules with full permissions
INSERT INTO "role_modules" ("id", "roleId", "moduleId", "permissions") 
SELECT * FROM (VALUES
    ('rm-manager-sales', 'role-manager', 'module-sales', ARRAY['create', 'read', 'update', 'delete']),
    ('rm-manager-inventory', 'role-manager', 'module-inventory', ARRAY['create', 'read', 'update', 'delete']),
    ('rm-manager-reports', 'role-manager', 'module-reports', ARRAY['create', 'read', 'update', 'delete']),
    ('rm-manager-staff', 'role-manager', 'module-staff', ARRAY['create', 'read', 'update', 'delete']),
    ('rm-manager-settings', 'role-manager', 'module-settings', ARRAY['create', 'read', 'update', 'delete']),
    ('rm-cashier-sales', 'role-cashier', 'module-sales', ARRAY['create', 'read', 'update']),
    ('rm-cashier-inventory', 'role-cashier', 'module-inventory', ARRAY['read']),
    ('rm-cashier-reports', 'role-cashier', 'module-reports', ARRAY['read']),
    ('rm-staff-sales', 'role-staff', 'module-sales', ARRAY['read']),
    ('rm-staff-inventory', 'role-staff', 'module-inventory', ARRAY['read'])
) AS new_permissions(id, roleId, moduleId, permissions)
WHERE NOT EXISTS (SELECT 1 FROM "role_modules" WHERE "id" = new_permissions.id);

-- Step 8: Add foreign key constraints if they don't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'role_modules_roleId_fkey') THEN
        ALTER TABLE "role_modules" ADD CONSTRAINT "role_modules_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'role_modules_moduleId_fkey') THEN
        ALTER TABLE "role_modules" ADD CONSTRAINT "role_modules_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "modules"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'employees_roleId_fkey') THEN
        ALTER TABLE "employees" ADD CONSTRAINT "employees_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

-- Step 9: Migrate existing employee role data (only if roleId is null)
UPDATE "employees" SET "roleId" = 'role-manager' WHERE "role" = 'manager' AND "roleId" IS NULL;
UPDATE "employees" SET "roleId" = 'role-cashier' WHERE "role" = 'cashier' AND "roleId" IS NULL;
UPDATE "employees" SET "roleId" = 'role-staff' WHERE "role" = 'staff' AND "roleId" IS NULL;

-- Step 10: Set default roleId for employees without roles
UPDATE "employees" SET "roleId" = 'role-cashier' WHERE "roleId" IS NULL;

-- Step 11: Create indexes if they don't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_employees_roleId') THEN
        CREATE INDEX "idx_employees_roleId" ON "employees"("roleId");
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_role_modules_roleId') THEN
        CREATE INDEX "idx_role_modules_roleId" ON "role_modules"("roleId");
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_role_modules_moduleId') THEN
        CREATE INDEX "idx_role_modules_moduleId" ON "role_modules"("moduleId");
    END IF;
END $$;