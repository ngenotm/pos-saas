-- Migration to add role-based access control tables
-- Run this migration after updating your Prisma schema

-- Create the roles table
CREATE TABLE IF NOT EXISTS "roles" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "name" TEXT NOT NULL UNIQUE,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create the modules table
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

-- Create the role_modules junction table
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

-- Add unique constraint for role-module combination
CREATE UNIQUE INDEX IF NOT EXISTS "role_modules_roleId_moduleId_key" ON "role_modules"("roleId", "moduleId");

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS "role_modules_roleId_idx" ON "role_modules"("roleId");
CREATE INDEX IF NOT EXISTS "role_modules_moduleId_idx" ON "role_modules"("moduleId");

-- Add roleId column to employees table (keeping role column for backward compatibility)
ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "roleId" TEXT;

-- Add foreign key constraint
ALTER TABLE "employees" ADD CONSTRAINT "employees_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "roles" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Add index on roleId
CREATE INDEX IF NOT EXISTS "employees_roleId_idx" ON "employees"("roleId");

-- Insert default modules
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

-- Insert default roles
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

-- Set up default permissions for Administrator role (full access)
WITH admin_role AS (
    SELECT id FROM "roles" WHERE name = 'Administrator'
)
INSERT INTO "role_modules" ("roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
SELECT 
    admin_role.id,
    modules.id,
    true,
    true,
    true,
    true
FROM admin_role, "modules"
ON CONFLICT ("roleId", "moduleId") DO NOTHING;

-- Set up default permissions for Store Manager role
WITH manager_role AS (
    SELECT id FROM "roles" WHERE name = 'Store Manager'
)
INSERT INTO "role_modules" ("roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
SELECT 
    manager_role.id,
    modules.id,
    true,
    CASE 
        WHEN modules.name IN ('settings', 'user_management', 'sync') THEN false 
        ELSE true 
    END,
    CASE 
        WHEN modules.name IN ('financial', 'settings', 'user_management', 'sync') THEN false 
        ELSE true 
    END,
    false
FROM manager_role, "modules"
ON CONFLICT ("roleId", "moduleId") DO NOTHING;

-- Set up default permissions for Cashier role
WITH cashier_role AS (
    SELECT id FROM "roles" WHERE name = 'Cashier'
),
cashier_modules AS (
    SELECT id FROM "modules" 
    WHERE name IN ('dashboard', 'products', 'inventory', 'orders', 'customers', 'promotions')
)
INSERT INTO "role_modules" ("roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
SELECT 
    cashier_role.id,
    cashier_modules.id,
    true,
    CASE 
        WHEN modules.name IN ('orders', 'customers') THEN true 
        ELSE false 
    END,
    false,
    false
FROM cashier_role, cashier_modules
JOIN "modules" ON cashier_modules.id = modules.id
ON CONFLICT ("roleId", "moduleId") DO NOTHING;