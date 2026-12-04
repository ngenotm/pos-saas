-- Migration to add roleId column to employees table and populate it
-- This migration adds the roleId foreign key to link employees to the roles table

-- Step 1: Add the roleId column (nullable initially) - drop and recreate if exists
ALTER TABLE "employees" ADD COLUMN "roleId" TEXT;

-- Step 2: Create roles table
CREATE TABLE "roles" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "name" TEXT NOT NULL UNIQUE,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Step 3: Create modules table
CREATE TABLE "modules" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "name" TEXT NOT NULL UNIQUE,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Step 4: Create role_modules junction table for many-to-many relationship
CREATE TABLE "role_modules" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "roleId" TEXT NOT NULL,
    "moduleId" TEXT NOT NULL,
    "permissions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE("roleId", "moduleId")
);

-- Step 5: Insert default roles
INSERT INTO "roles" ("id", "name", "description", "isActive", "isDefault") VALUES 
('role-manager', 'Manager', 'Full access to manage store operations, staff, and inventory', true, false),
('role-cashier', 'Cashier', 'Can process sales, handle cash transactions, and serve customers', true, true),
('role-staff', 'Staff', 'Basic access to assist with operations and customer service', true, false);

-- Step 6: Insert default modules
INSERT INTO "modules" ("id", "name", "description") VALUES 
('module-sales', 'Sales', 'Point of sale and transaction management'),
('module-inventory', 'Inventory', 'Product and stock management'),
('module-reports', 'Reports', 'Analytics and reporting features'),
('module-staff', 'Staff Management', 'Employee and user management'),
('module-settings', 'Settings', 'System configuration and preferences');

-- Step 7: Set up role-module permissions
-- Manager gets all modules with full permissions
INSERT INTO "role_modules" ("roleId", "moduleId", "permissions") VALUES
('role-manager', 'module-sales', ARRAY['create', 'read', 'update', 'delete']),
('role-manager', 'module-inventory', ARRAY['create', 'read', 'update', 'delete']),
('role-manager', 'module-reports', ARRAY['create', 'read', 'update', 'delete']),
('role-manager', 'module-staff', ARRAY['create', 'read', 'update', 'delete']),
('role-manager', 'module-settings', ARRAY['create', 'read', 'update', 'delete']);

-- Cashier gets sales and limited inventory access
INSERT INTO "role_modules" ("roleId", "moduleId", "permissions") VALUES
('role-cashier', 'module-sales', ARRAY['create', 'read', 'update']),
('role-cashier', 'module-inventory', ARRAY['read']),
('role-cashier', 'module-reports', ARRAY['read']);

-- Staff gets basic read access
INSERT INTO "role_modules" ("roleId", "moduleId", "permissions") VALUES
('role-staff', 'module-sales', ARRAY['read']),
('role-staff', 'module-inventory', ARRAY['read']);

-- Step 8: Create foreign key constraints
ALTER TABLE "role_modules" ADD CONSTRAINT "role_modules_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "role_modules" ADD CONSTRAINT "role_modules_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "modules"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "employees" ADD CONSTRAINT "employees_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Step 9: Migrate existing employee role data
-- Update employees with existing role strings to use roleId references
UPDATE "employees" SET "roleId" = 'role-manager' WHERE "role" = 'manager';
UPDATE "employees" SET "roleId" = 'role-cashier' WHERE "role" = 'cashier';
UPDATE "employees" SET "roleId" = 'role-staff' WHERE "role" = 'staff';

-- Step 10: Set default roleId for employees without roles
UPDATE "employees" SET "roleId" = 'role-cashier' WHERE "roleId" IS NULL;

-- Step 11: Create indexes for better performance
CREATE INDEX "idx_employees_roleId" ON "employees"("roleId");
CREATE INDEX "idx_role_modules_roleId" ON "role_modules"("roleId");
CREATE INDEX "idx_role_modules_moduleId" ON "role_modules"("moduleId");