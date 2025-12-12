/**
 * Database-driven role and permission management
 * 
 * To use this system:
 * 1. Update your Prisma schema with the new Role, Module, and RoleModule models
 * 2. Run: npx prisma generate
 * 3. Run: npx prisma db push (or create a migration)
 * 4. Run the SQL migration script to populate default data
 * 5. Update your employee form to use role IDs instead of role strings
 */

export interface Role {
  id: string
  name: string
  description: string | null
  isActive: boolean
  isDefault: boolean
  createdAt: Date
  updatedAt: Date
}

export interface Module {
  id: string
  name: string
  displayName: string
  description: string | null
  category: string | null
  isActive: boolean
  sortOrder: number
  createdAt: Date
  updatedAt: Date
}

export interface RoleModulePermission {
  id: string
  roleId: string
  moduleId: string
  canRead: boolean
  canWrite: boolean
  canDelete: boolean
  canAdmin: boolean
  createdAt: Date
  updatedAt: Date
}

export interface RolePermissions {
  roleId: string
  roleName: string
  modules: {
    moduleId: string
    moduleName: string
    displayName: string
    canRead: boolean
    canWrite: boolean
    canDelete: boolean
    canAdmin: boolean
  }[]
}

/**
 * Default module definitions
 * These will be created when initializing the system
 */
export const DEFAULT_MODULES = [
  { name: 'dashboard', displayName: 'Dashboard', description: 'Main dashboard and overview', category: 'core', sortOrder: 1 },
  { name: 'products', displayName: 'Products', description: 'Product management', category: 'inventory', sortOrder: 2 },
  { name: 'inventory', displayName: 'Inventory', description: 'Stock and inventory tracking', category: 'inventory', sortOrder: 3 },
  { name: 'orders', displayName: 'Orders', description: 'Order management and processing', category: 'sales', sortOrder: 4 },
  { name: 'customers', displayName: 'Customers', description: 'Customer management', category: 'sales', sortOrder: 5 },
  { name: 'suppliers', displayName: 'Suppliers', description: 'Supplier management', category: 'inventory', sortOrder: 6 },
  { name: 'reports', displayName: 'Reports', description: 'Analytics and reporting', category: 'management', sortOrder: 7 },
  { name: 'settings', displayName: 'Settings', description: 'System settings and configuration', category: 'management', sortOrder: 8 },
  { name: 'user_management', displayName: 'User Management', description: 'Employee and user management', category: 'management', sortOrder: 9 },
  { name: 'employees', displayName: 'Employees', description: 'Employee management and records', category: 'management', sortOrder: 10 },
  { name: 'financial', displayName: 'Financial', description: 'Financial management and accounting', category: 'management', sortOrder: 11 },
  { name: 'invoices', displayName: 'Invoices', description: 'Invoice and billing management', category: 'sales', sortOrder: 12 },
  { name: 'promotions', displayName: 'Promotions', description: 'Discount and promotion management', category: 'sales', sortOrder: 13 },
  { name: 'sync', displayName: 'Data Sync', description: 'Data synchronization', category: 'core', sortOrder: 14 }
] as const

/**
 * Default role definitions
 */
export const DEFAULT_ROLES = [
  { name: 'Administrator', description: 'Full system access', isDefault: false },
  { name: 'Store Manager', description: 'Store management and operations', isDefault: false },
  { name: 'Assistant Manager', description: 'Assistant management role', isDefault: false },
  { name: 'Inventory Manager', description: 'Inventory and product management', isDefault: false },
  { name: 'Cashier', description: 'Point of sale operations', isDefault: true },
  { name: 'Sales Associate', description: 'Sales and customer service', isDefault: false },
  { name: 'Customer Service', description: 'Customer support and service', isDefault: false },
  { name: 'Security', description: 'Security and monitoring', isDefault: false },
  { name: 'Maintenance', description: 'System maintenance', isDefault: false }
] as const

/**
 * Module categories for organization
 */
export const MODULE_CATEGORIES = {
  CORE: 'core',
  SALES: 'sales', 
  INVENTORY: 'inventory',
  MANAGEMENT: 'management'
} as const

/**
 * Permission types
 */
export const PERMISSIONS = {
  READ: 'read',
  WRITE: 'write',
  DELETE: 'delete', 
  ADMIN: 'admin'
} as const

/**
 * Helper functions for role-based access control
 * These will work after you implement the Prisma client integration
 */

/**
 * Check if a role name has a specific permission for a module
 * This is a helper for the hardcoded role system while transitioning
 */
export function hasRoleBasedPermission(
  roleName: string,
  moduleName: string, 
  permission: 'read' | 'write' | 'delete' | 'admin'
): boolean {
  // Administrator has full access
  if (roleName === 'Administrator') {
    return true
  }

  // Define permissions based on role
  const rolePermissions: Record<string, Record<string, string[]>> = {
    'Store Manager': {
      dashboard: ['read', 'write'],
      products: ['read', 'write', 'delete'],
      inventory: ['read', 'write'],
      orders: ['read', 'write', 'delete'],
      customers: ['read', 'write', 'delete'],
      suppliers: ['read', 'write'],
      reports: ['read', 'write'],
      settings: ['read'],
      user_management: ['read', 'write'],
      financial: ['read'],
      promotions: ['read', 'write', 'delete'],
      sync: ['read']
    },
    'Cashier': {
      dashboard: ['read'],
      products: ['read'],
      inventory: ['read'],
      orders: ['read', 'write'],
      customers: ['read', 'write'],
      promotions: ['read']
    },
    'Sales Associate': {
      dashboard: ['read'],
      products: ['read'],
      inventory: ['read'],
      orders: ['read', 'write'],
      customers: ['read', 'write', 'delete'],
      reports: ['read'],
      promotions: ['read', 'write']
    },
    'Inventory Manager': {
      dashboard: ['read'],
      products: ['read', 'write', 'delete'],
      inventory: ['read', 'write', 'delete'],
      orders: ['read'],
      customers: ['read'],
      suppliers: ['read', 'write'],
      reports: ['read'],
      promotions: ['read'],
      sync: ['read']
    }
  }

  const modulePermissions = rolePermissions[roleName]?.[moduleName]
  return modulePermissions?.includes(permission) || false
}

/**
 * Get all modules a role has access to
 */
export function getRoleModules(roleName: string): string[] {
  if (roleName === 'Administrator') {
    return DEFAULT_MODULES.map(m => m.name)
  }

  const modules: string[] = []
  for (const module of DEFAULT_MODULES) {
    if (hasRoleBasedPermission(roleName, module.name, 'read')) {
      modules.push(module.name)
    }
  }
  return modules
}

/**
 * Get display name for a module
 */
export function getModuleDisplayName(moduleName: string): string {
  const module = DEFAULT_MODULES.find(m => m.name === moduleName)
  return module?.displayName || moduleName
}

/**
 * Validate if a role name exists
 */
export function isValidRoleName(roleName: string): boolean {
  return DEFAULT_ROLES.some(role => role.name === roleName)
}

/**
 * Get all available role names
 */
export function getAllRoleNames(): string[] {
  return DEFAULT_ROLES.map(role => role.name)
}

/**
 * Database-driven role and permission management
 * This replaces the hardcoded security-roles.ts with database-driven permissions
 */

export interface RolePermissions {
  roleId: string
  roleName: string
  modules: {
    moduleId: string
    moduleName: string
    displayName: string
    canRead: boolean
    canWrite: boolean
    canDelete: boolean
    canAdmin: boolean
  }[]
}

export interface ModulePermission {
  canRead: boolean
  canWrite: boolean
  canDelete: boolean
  canAdmin: boolean
}

/**
 * Database functions for role-based access control
 * 
 * These functions will work once the tenant database migration is run
 * and the Prisma client is regenerated with the new schema
 */

import { TenantDatabaseManager } from '@/lib/tenant-database-manager'

/**
 * Get tenant-specific Prisma client using the TenantDatabaseManager
 */
function getTenantPrisma(tenantId: string, databaseUrl: string) {
  return TenantDatabaseManager.getTenantClient(databaseUrl, tenantId)
}

/**
 * Database-driven role permission checking
 * This will replace the hardcoded permission checking once implemented
 */
export async function hasRolePermissionDb(
  tenantId: string,
  databaseUrl: string,
  roleName: string,
  moduleName: string,
  permission: 'read' | 'write' | 'delete' | 'admin'
): Promise<boolean> {
  try {
    const prisma = getTenantPrisma(tenantId, databaseUrl)
    
    // Query the database for role permissions
    // Note: This will work once Prisma client is regenerated
    const result = await prisma.$queryRaw<Array<{canRead: boolean, canWrite: boolean, canDelete: boolean, canAdmin: boolean}>>`
      SELECT rm."canRead", rm."canWrite", rm."canDelete", rm."canAdmin"
      FROM role_modules rm
      JOIN roles r ON r.id = rm."roleId"
      JOIN modules m ON m.id = rm."moduleId"
      WHERE r.name = ${roleName} 
      AND m.name = ${moduleName}
      AND r."isActive" = true
      AND m."isActive" = true
    `
    
    if (result.length === 0) return false
    
    const roleModule = result[0]
    
    switch (permission) {
      case 'read':
        return roleModule.canRead
      case 'write':
        return roleModule.canWrite
      case 'delete':
        return roleModule.canDelete
      case 'admin':
        return roleModule.canAdmin
      default:
        return false
    }
  } catch (error) {
    console.error('Error checking role permission:', error)
    // Fall back to hardcoded permissions
    return hasRoleBasedPermission(roleName, moduleName, permission)
  }
}

/**
 * Get all roles from database
 */
export async function getAllRolesFromDb(
  tenantId: string,
  databaseUrl: string
): Promise<Role[]> {
  try {
    const prisma = getTenantPrisma(tenantId, databaseUrl)
    
    const result = await prisma.$queryRaw<Role[]>`
      SELECT id, name, description, "isActive", "isDefault", "createdAt", "updatedAt"
      FROM roles
      WHERE "isActive" = true
      ORDER BY name
    `
    
    return result
  } catch (error) {
    console.error('Error getting roles from database:', error)
    // Fall back to default roles
    return DEFAULT_ROLES.map((role, index) => ({
      id: `role_${index}`,
      name: role.name,
      description: role.description,
      isActive: true,
      isDefault: role.isDefault,
      createdAt: new Date(),
      updatedAt: new Date()
    }))
  }
}

/**
 * Get role by name from database
 */
export async function getRoleByNameFromDb(
  tenantId: string,
  databaseUrl: string,
  roleName: string
): Promise<Role | null> {
  try {
    const prisma = getTenantPrisma(tenantId, databaseUrl)
    
    const result = await prisma.$queryRaw<Role[]>`
      SELECT id, name, description, "isActive", "isDefault", "createdAt", "updatedAt"
      FROM roles
      WHERE name = ${roleName} AND "isActive" = true
      LIMIT 1
    `
    
    return result.length > 0 ? result[0] : null
  } catch (error) {
    console.error('Error getting role by name:', error)
    return null
  }
}

/**
 * Update employee role by linking to role ID
 */
export async function updateEmployeeRole(
  tenantId: string,
  databaseUrl: string,
  employeeId: string,
  roleName: string
): Promise<boolean> {
  try {
    const prisma = getTenantPrisma(tenantId, databaseUrl)
    
    // Get role ID by name
    const role = await getRoleByNameFromDb(tenantId, databaseUrl, roleName)
    if (!role) return false
    
    // Update employee with role ID
    await prisma.$queryRaw`
      UPDATE employees 
      SET "roleId" = ${role.id}, role = ${roleName}, "updatedAt" = CURRENT_TIMESTAMP
      WHERE id = ${employeeId}
    `
    
    return true
  } catch (error) {
    console.error('Error updating employee role:', error)
    return false
  }
}

/**
 * Initialize roles for existing employees
 * This should be run after migration to link existing employees to roles
 */
export async function initializeEmployeeRoles(
  tenantId: string,
  databaseUrl: string
): Promise<void> {
  try {
    const prisma = getTenantPrisma(tenantId, databaseUrl)
    
    // Get all employees without roleId
    const employees = await prisma.$queryRaw<Array<{id: string, role: string}>>`
      SELECT id, role
      FROM employees
      WHERE "roleId" IS NULL AND "isActive" = true
    `
    
    // Update each employee with the corresponding role ID
    for (const employee of employees) {
      const role = await getRoleByNameFromDb(tenantId, databaseUrl, employee.role)
      if (role) {
        await prisma.$queryRaw`
          UPDATE employees 
          SET "roleId" = ${role.id}, "updatedAt" = CURRENT_TIMESTAMP
          WHERE id = ${employee.id}
        `
      }
    }
    
    console.log(`✅ Initialized role IDs for ${employees.length} employees`)
  } catch (error) {
    console.error('Error initializing employee roles:', error)
  }
}