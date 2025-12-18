/**
 * Client-side role constants and utility functions
 * This file contains no server-side imports and is safe to use in React components
 */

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
 * Default module definitions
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
  { name: 'promotions', displayName: 'Promotions', description: 'Discount and promotion management', category: 'sales', sortOrder: 12 },
  { name: 'sync', displayName: 'Data Sync', description: 'Data synchronization', category: 'core', sortOrder: 13 }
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
 * Get display name for a module
 */
export function getModuleDisplayName(moduleName: string): string {
  const module = DEFAULT_MODULES.find(m => m.name === moduleName)
  return module?.displayName || moduleName
}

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