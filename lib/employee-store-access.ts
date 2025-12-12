import { PrismaClient as TenantPrismaClient } from '@prisma/client-tenant'

/**
 * Get allowed stores for an employee
 * Returns all stores if allowedStoreIds is empty, otherwise returns only allowed stores
 */
export async function getAllowedStores(
  tenantPrisma: TenantPrismaClient,
  employeeId: string
) {
  const employee = await tenantPrisma.employee.findUnique({
    where: { id: employeeId },
    select: { allowedStoreIds: true }
  })

  // If allowedStoreIds is empty or null, return all active stores
  if (!employee?.allowedStoreIds || employee.allowedStoreIds.length === 0) {
    return await tenantPrisma.store.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' }
    })
  }

  // Return only allowed stores
  return await tenantPrisma.store.findMany({
    where: {
      id: { in: employee.allowedStoreIds },
      isActive: true
    },
    orderBy: { name: 'asc' }
  })
}

/**
 * Check if employee has access to a specific store
 */
export async function hasStoreAccess(
  tenantPrisma: TenantPrismaClient,
  employeeId: string,
  storeId: string
): Promise<boolean> {
  const employee = await tenantPrisma.employee.findUnique({
    where: { id: employeeId },
    select: { allowedStoreIds: true }
  })

  // If allowedStoreIds is empty, user has access to all stores
  if (!employee?.allowedStoreIds || employee.allowedStoreIds.length === 0) {
    return true
  }

  // Check if store is in allowed list
  return employee.allowedStoreIds.includes(storeId)
}

/**
 * Filter stores based on employee access
 * Returns where clause for Prisma query
 */
export function getStoreAccessFilter(allowedStoreIds: string[] | null | undefined) {
  // If allowedStoreIds is empty or null, no filter needed (access all stores)
  if (!allowedStoreIds || allowedStoreIds.length === 0) {
    return {}
  }

  // Filter to only allowed stores
  return {
    id: { in: allowedStoreIds }
  }
}
