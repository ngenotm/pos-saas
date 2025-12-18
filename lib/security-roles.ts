/**
 * Security roles and permissions system for POS SaaS
 * Administrator role (Owner) has full access, other roles have restricted access
 */

// Define all available modules/permissions
export const MODULES = {
  DASHBOARD: 'dashboard',
  PRODUCTS: 'products',
  INVENTORY: 'inventory', 
  ORDERS: 'orders',
  CUSTOMERS: 'customers',
  SUPPLIERS: 'suppliers',
  REPORTS: 'reports',
  SETTINGS: 'settings',
  USER_MANAGEMENT: 'user_management',
  FINANCIAL: 'financial',
  PROMOTIONS: 'promotions',
  SYNC: 'sync',
} as const

// Define permission types
export const PERMISSIONS = {
  READ: 'read',
  WRITE: 'write', 
  DELETE: 'delete',
  ADMIN: 'admin',
} as const

// Define employee roles (matching your form)
export const EMPLOYEE_ROLES = {
  ADMINISTRATOR: 'Administrator',
  STORE_MANAGER: 'Store Manager',
  ASSISTANT_MANAGER: 'Assistant Manager',
  INVENTORY_MANAGER: 'Inventory Manager',
  CASHIER: 'Cashier',
  SALES_ASSOCIATE: 'Sales Associate',
  CUSTOMER_SERVICE: 'Customer Service',
  SECURITY: 'Security',
  MAINTENANCE: 'Maintenance',
} as const

type Module = typeof MODULES[keyof typeof MODULES]
type Permission = typeof PERMISSIONS[keyof typeof PERMISSIONS]
type EmployeeRole = typeof EMPLOYEE_ROLES[keyof typeof EMPLOYEE_ROLES]

// Role permissions mapping
const ROLE_PERMISSIONS: Record<EmployeeRole, Record<Module, Permission[]>> = {
  [EMPLOYEE_ROLES.ADMINISTRATOR]: {
    // Administrator has full access to everything
    [MODULES.DASHBOARD]: [PERMISSIONS.READ, PERMISSIONS.WRITE, PERMISSIONS.DELETE, PERMISSIONS.ADMIN],
    [MODULES.PRODUCTS]: [PERMISSIONS.READ, PERMISSIONS.WRITE, PERMISSIONS.DELETE, PERMISSIONS.ADMIN],
    [MODULES.INVENTORY]: [PERMISSIONS.READ, PERMISSIONS.WRITE, PERMISSIONS.DELETE, PERMISSIONS.ADMIN],
    [MODULES.ORDERS]: [PERMISSIONS.READ, PERMISSIONS.WRITE, PERMISSIONS.DELETE, PERMISSIONS.ADMIN],
    [MODULES.CUSTOMERS]: [PERMISSIONS.READ, PERMISSIONS.WRITE, PERMISSIONS.DELETE, PERMISSIONS.ADMIN],
    [MODULES.SUPPLIERS]: [PERMISSIONS.READ, PERMISSIONS.WRITE, PERMISSIONS.DELETE, PERMISSIONS.ADMIN],
    [MODULES.REPORTS]: [PERMISSIONS.READ, PERMISSIONS.WRITE, PERMISSIONS.DELETE, PERMISSIONS.ADMIN],
    [MODULES.SETTINGS]: [PERMISSIONS.READ, PERMISSIONS.WRITE, PERMISSIONS.DELETE, PERMISSIONS.ADMIN],
    [MODULES.USER_MANAGEMENT]: [PERMISSIONS.READ, PERMISSIONS.WRITE, PERMISSIONS.DELETE, PERMISSIONS.ADMIN],
    [MODULES.FINANCIAL]: [PERMISSIONS.READ, PERMISSIONS.WRITE, PERMISSIONS.DELETE, PERMISSIONS.ADMIN],
    [MODULES.PROMOTIONS]: [PERMISSIONS.READ, PERMISSIONS.WRITE, PERMISSIONS.DELETE, PERMISSIONS.ADMIN],
    [MODULES.SYNC]: [PERMISSIONS.READ, PERMISSIONS.WRITE, PERMISSIONS.DELETE, PERMISSIONS.ADMIN],
  },
  
  [EMPLOYEE_ROLES.STORE_MANAGER]: {
    [MODULES.DASHBOARD]: [PERMISSIONS.READ, PERMISSIONS.WRITE],
    [MODULES.PRODUCTS]: [PERMISSIONS.READ, PERMISSIONS.WRITE, PERMISSIONS.DELETE],
    [MODULES.INVENTORY]: [PERMISSIONS.READ, PERMISSIONS.WRITE],
    [MODULES.ORDERS]: [PERMISSIONS.READ, PERMISSIONS.WRITE, PERMISSIONS.DELETE],
    [MODULES.CUSTOMERS]: [PERMISSIONS.READ, PERMISSIONS.WRITE, PERMISSIONS.DELETE],
    [MODULES.SUPPLIERS]: [PERMISSIONS.READ, PERMISSIONS.WRITE],
    [MODULES.REPORTS]: [PERMISSIONS.READ, PERMISSIONS.WRITE],
    [MODULES.SETTINGS]: [PERMISSIONS.READ], // Limited settings access
    [MODULES.USER_MANAGEMENT]: [PERMISSIONS.READ, PERMISSIONS.WRITE], // Can manage employees but not admin settings
    [MODULES.FINANCIAL]: [PERMISSIONS.READ],
    [MODULES.PROMOTIONS]: [PERMISSIONS.READ, PERMISSIONS.WRITE, PERMISSIONS.DELETE],
    [MODULES.SYNC]: [PERMISSIONS.READ],
  },

  [EMPLOYEE_ROLES.ASSISTANT_MANAGER]: {
    [MODULES.DASHBOARD]: [PERMISSIONS.READ, PERMISSIONS.WRITE],
    [MODULES.PRODUCTS]: [PERMISSIONS.READ, PERMISSIONS.WRITE],
    [MODULES.INVENTORY]: [PERMISSIONS.READ, PERMISSIONS.WRITE],
    [MODULES.ORDERS]: [PERMISSIONS.READ, PERMISSIONS.WRITE, PERMISSIONS.DELETE],
    [MODULES.CUSTOMERS]: [PERMISSIONS.READ, PERMISSIONS.WRITE, PERMISSIONS.DELETE],
    [MODULES.SUPPLIERS]: [PERMISSIONS.READ],
    [MODULES.REPORTS]: [PERMISSIONS.READ],
    [MODULES.SETTINGS]: [], // No access
    [MODULES.USER_MANAGEMENT]: [PERMISSIONS.READ], // Can view employees
    [MODULES.FINANCIAL]: [], // No access
    [MODULES.PROMOTIONS]: [PERMISSIONS.READ, PERMISSIONS.WRITE],
    [MODULES.SYNC]: [], // No access
  },

  [EMPLOYEE_ROLES.INVENTORY_MANAGER]: {
    [MODULES.DASHBOARD]: [PERMISSIONS.READ],
    [MODULES.PRODUCTS]: [PERMISSIONS.READ, PERMISSIONS.WRITE, PERMISSIONS.DELETE],
    [MODULES.INVENTORY]: [PERMISSIONS.READ, PERMISSIONS.WRITE, PERMISSIONS.DELETE],
    [MODULES.ORDERS]: [PERMISSIONS.READ], // Can view orders for inventory tracking
    [MODULES.CUSTOMERS]: [PERMISSIONS.READ],
    [MODULES.SUPPLIERS]: [PERMISSIONS.READ, PERMISSIONS.WRITE],
    [MODULES.REPORTS]: [PERMISSIONS.READ], // Inventory reports
    [MODULES.SETTINGS]: [], // No access
    [MODULES.USER_MANAGEMENT]: [], // No access
    [MODULES.FINANCIAL]: [], // No access
    [MODULES.PROMOTIONS]: [PERMISSIONS.READ],
    [MODULES.SYNC]: [PERMISSIONS.READ],
  },

  [EMPLOYEE_ROLES.CASHIER]: {
    [MODULES.DASHBOARD]: [PERMISSIONS.READ],
    [MODULES.PRODUCTS]: [PERMISSIONS.READ],
    [MODULES.INVENTORY]: [PERMISSIONS.READ],
    [MODULES.ORDERS]: [PERMISSIONS.READ, PERMISSIONS.WRITE], // Can create/process orders
    [MODULES.CUSTOMERS]: [PERMISSIONS.READ, PERMISSIONS.WRITE], // Can add customers
    [MODULES.SUPPLIERS]: [], // No access
    [MODULES.REPORTS]: [PERMISSIONS.READ], // Limited reports
    [MODULES.SETTINGS]: [], // No access
    [MODULES.USER_MANAGEMENT]: [], // No access
    [MODULES.FINANCIAL]: [], // No access
    [MODULES.PROMOTIONS]: [PERMISSIONS.READ], // Can view and apply promotions
    [MODULES.SYNC]: [], // No access
  },

  [EMPLOYEE_ROLES.SALES_ASSOCIATE]: {
    [MODULES.DASHBOARD]: [PERMISSIONS.READ],
    [MODULES.PRODUCTS]: [PERMISSIONS.READ],
    [MODULES.INVENTORY]: [PERMISSIONS.READ],
    [MODULES.ORDERS]: [PERMISSIONS.READ, PERMISSIONS.WRITE],
    [MODULES.CUSTOMERS]: [PERMISSIONS.READ, PERMISSIONS.WRITE, PERMISSIONS.DELETE],
    [MODULES.SUPPLIERS]: [], // No access
    [MODULES.REPORTS]: [PERMISSIONS.READ], // Sales reports only
    [MODULES.SETTINGS]: [], // No access
    [MODULES.USER_MANAGEMENT]: [], // No access
    [MODULES.FINANCIAL]: [], // No access
    [MODULES.PROMOTIONS]: [PERMISSIONS.READ, PERMISSIONS.WRITE],
    [MODULES.SYNC]: [], // No access
  },

  [EMPLOYEE_ROLES.CUSTOMER_SERVICE]: {
    [MODULES.DASHBOARD]: [PERMISSIONS.READ],
    [MODULES.PRODUCTS]: [PERMISSIONS.READ],
    [MODULES.INVENTORY]: [PERMISSIONS.READ],
    [MODULES.ORDERS]: [PERMISSIONS.READ, PERMISSIONS.WRITE], // Can handle order issues
    [MODULES.CUSTOMERS]: [PERMISSIONS.READ, PERMISSIONS.WRITE, PERMISSIONS.DELETE],
    [MODULES.SUPPLIERS]: [], // No access
    [MODULES.REPORTS]: [PERMISSIONS.READ], // Customer reports
    [MODULES.SETTINGS]: [], // No access
    [MODULES.USER_MANAGEMENT]: [], // No access
    [MODULES.FINANCIAL]: [], // No access
    [MODULES.PROMOTIONS]: [PERMISSIONS.READ, PERMISSIONS.WRITE], // Can apply promotions for customer service
    [MODULES.SYNC]: [], // No access
  },

  [EMPLOYEE_ROLES.SECURITY]: {
    [MODULES.DASHBOARD]: [PERMISSIONS.READ],
    [MODULES.PRODUCTS]: [PERMISSIONS.READ],
    [MODULES.INVENTORY]: [PERMISSIONS.READ],
    [MODULES.ORDERS]: [PERMISSIONS.READ], // Can view for security purposes
    [MODULES.CUSTOMERS]: [PERMISSIONS.READ],
    [MODULES.SUPPLIERS]: [], // No access
    [MODULES.REPORTS]: [PERMISSIONS.READ], // Security reports
    [MODULES.SETTINGS]: [], // No access
    [MODULES.USER_MANAGEMENT]: [PERMISSIONS.READ], // Can view for security
    [MODULES.FINANCIAL]: [], // No access
    [MODULES.PROMOTIONS]: [], // No access
    [MODULES.SYNC]: [], // No access
  },

  [EMPLOYEE_ROLES.MAINTENANCE]: {
    [MODULES.DASHBOARD]: [PERMISSIONS.READ],
    [MODULES.PRODUCTS]: [PERMISSIONS.READ],
    [MODULES.INVENTORY]: [PERMISSIONS.READ], // For maintenance scheduling
    [MODULES.ORDERS]: [], // No access
    [MODULES.CUSTOMERS]: [], // No access
    [MODULES.SUPPLIERS]: [], // No access
    [MODULES.REPORTS]: [PERMISSIONS.READ], // Maintenance reports
    [MODULES.SETTINGS]: [PERMISSIONS.READ], // System settings for maintenance
    [MODULES.USER_MANAGEMENT]: [], // No access
    [MODULES.FINANCIAL]: [], // No access
    [MODULES.PROMOTIONS]: [], // No access
    [MODULES.SYNC]: [], // No access
  },
}

/**
 * Check if a user has permission to access a module with specific permission
 */
export function hasPermission(
  userRole: EmployeeRole, 
  module: Module, 
  permission: Permission
): boolean {
  // Administrator always has access to everything
  if (userRole === EMPLOYEE_ROLES.ADMINISTRATOR) {
    return true
  }

  const rolePermissions = ROLE_PERMISSIONS[userRole]
  if (!rolePermissions) {
    return false
  }

  const modulePermissions = rolePermissions[module]
  if (!modulePermissions) {
    return false
  }

  return modulePermissions.includes(permission)
}

/**
 * Check if user has any access to a module (any permission)
 */
export function hasModuleAccess(userRole: EmployeeRole, module: Module): boolean {
  if (userRole === EMPLOYEE_ROLES.ADMINISTRATOR) {
    return true
  }

  const rolePermissions = ROLE_PERMISSIONS[userRole]
  if (!rolePermissions) {
    return false
  }

  const modulePermissions = rolePermissions[module]
  return modulePermissions && modulePermissions.length > 0
}

/**
 * Get all modules a user has access to
 */
export function getUserModules(userRole: EmployeeRole): Module[] {
  if (userRole === EMPLOYEE_ROLES.ADMINISTRATOR) {
    return Object.values(MODULES)
  }

  const rolePermissions = ROLE_PERMISSIONS[userRole]
  if (!rolePermissions) {
    return []
  }

  return Object.keys(rolePermissions).filter(module => 
    rolePermissions[module as Module].length > 0
  ) as Module[]
}

/**
 * Get user permissions for a specific module
 */
export function getUserPermissions(userRole: EmployeeRole, module: Module): Permission[] {
  if (userRole === EMPLOYEE_ROLES.ADMINISTRATOR) {
    return Object.values(PERMISSIONS)
  }

  const rolePermissions = ROLE_PERMISSIONS[userRole]
  if (!rolePermissions) {
    return []
  }

  return rolePermissions[module] || []
}

/**
 * Check if user is administrator
 */
export function isAdministrator(userRole: EmployeeRole): boolean {
  return userRole === EMPLOYEE_ROLES.ADMINISTRATOR
}

/**
 * Middleware helper to check permissions
 */
export function requirePermission(
  userRole: EmployeeRole, 
  module: Module, 
  permission: Permission
) {
  if (!hasPermission(userRole, module, permission)) {
    throw new Error(`Access denied. Required permission: ${permission} on ${module}`)
  }
}

/**
 * Get all available employee roles
 */
export function getAllEmployeeRoles(): EmployeeRole[] {
  return Object.values(EMPLOYEE_ROLES)
}

/**
 * Validate if a role exists
 */
export function isValidRole(role: string): role is EmployeeRole {
  return Object.values(EMPLOYEE_ROLES).includes(role as EmployeeRole)
}