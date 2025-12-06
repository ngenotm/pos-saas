/**
 * Plan limits utility
 * Enforces subscription plan restrictions for users, stores, products, and employees
 */

export const PLAN_LIMITS = {
  STARTER: {
    maxUsers: 2,
    maxStores: 1,
    maxProducts: 50,
    maxEmployees: 20,
  },
  PROFESSIONAL: {
    maxUsers: 10,
    maxStores: 5,
    maxProducts: 100,
    maxEmployees: 50,
  },
  ENTERPRISE: {
    maxUsers: 25,
    maxStores: 10, // Unlimited
    maxProducts: 2000, // Unlimited
    maxEmployees: 200, // Unlimited
  },
}

export interface PlanLimitCheck {
  allowed: boolean
  limit: number
  current: number
  message?: string
}

/**
 * Check if tenant can add more users based on their plan
 */
export function canAddUser(plan: string, currentUsers: number): PlanLimitCheck {
  const limits = PLAN_LIMITS[plan as keyof typeof PLAN_LIMITS]
  
  if (!limits) {
    return {
      allowed: false,
      limit: 0,
      current: currentUsers,
      message: "Invalid plan",
    }
  }

  const allowed = currentUsers < limits.maxUsers

  return {
    allowed,
    limit: limits.maxUsers,
    current: currentUsers,
    message: allowed
      ? undefined
      : `Your ${plan} plan allows a maximum of ${limits.maxUsers} users. Please upgrade to add more users.`,
  }
}

/**
 * Check if tenant can add more stores based on their plan
 */
export function canAddStore(plan: string, currentStores: number): PlanLimitCheck {
  const limits = PLAN_LIMITS[plan as keyof typeof PLAN_LIMITS]
  
  if (!limits) {
    return {
      allowed: false,
      limit: 0,
      current: currentStores,
      message: "Invalid plan",
    }
  }

  const allowed = currentStores < limits.maxStores

  return {
    allowed,
    limit: limits.maxStores,
    current: currentStores,
    message: allowed
      ? undefined
      : `Your ${plan} plan allows a maximum of ${limits.maxStores} store${limits.maxStores > 1 ? 's' : ''}. Please upgrade to add more stores.`,
  }
}

/**
 * Check if tenant can add more products based on their plan
 */
export function canAddProduct(plan: string, currentProducts: number): PlanLimitCheck {
  const limits = PLAN_LIMITS[plan as keyof typeof PLAN_LIMITS]
  
  if (!limits) {
    return {
      allowed: false,
      limit: 0,
      current: currentProducts,
      message: "Invalid plan",
    }
  }

  const allowed = currentProducts < limits.maxProducts

  return {
    allowed,
    limit: limits.maxProducts,
    current: currentProducts,
    message: allowed
      ? undefined
      : `Your ${plan} plan allows a maximum of ${limits.maxProducts} products. Please upgrade to add more products.`,
  }
}

/**
 * Check if tenant can add more employees based on their plan
 */
export function canAddEmployee(plan: string, currentEmployees: number): PlanLimitCheck {
  const limits = PLAN_LIMITS[plan as keyof typeof PLAN_LIMITS]
  
  if (!limits) {
    return {
      allowed: false,
      limit: 0,
      current: currentEmployees,
      message: "Invalid plan",
    }
  }

  const allowed = currentEmployees < limits.maxEmployees

  return {
    allowed,
    limit: limits.maxEmployees,
    current: currentEmployees,
    message: allowed
      ? undefined
      : `Your ${plan} plan allows a maximum of ${limits.maxEmployees} employees. Please upgrade to add more employees.`,
  }
}

/**
 * Get plan limits for display
 */
export function getPlanLimits(plan: string) {
  return PLAN_LIMITS[plan as keyof typeof PLAN_LIMITS] || PLAN_LIMITS.STARTER
}
