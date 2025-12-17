import mainPrisma from './prisma-main'
import { TenantDatabaseManager } from './tenant-database-manager'

/**
 * Check if user is an admin (ADMIN or SUPER_ADMIN)
 */
export async function checkAdminAccess(userId: string): Promise<boolean> {
  try {
    const user = await mainPrisma.user.findUnique({
      where: { id: userId },
      select: { role: true, isActive: true },
    })

    return !!(user?.isActive && (user.role === 'ADMIN' || user.role === 'SUPER_ADMIN'))
  } catch (error) {
    console.error('Error checking admin access:', error)
    return false
  }
}

/**
 * Get all tenants that a user has access to
 */
export async function getUserTenants(userId: string) {
  try {
    // Get user's tenant memberships
    const memberships = await mainPrisma.tenantMember.findMany({
      where: {
        userId,
        status: 'ACTIVE',
      },
      include: {
        tenant: {
          include: {
            subscriptions: {
              where: {
                status: {
                  in: ['ACTIVE', 'PAST_DUE'],
                },
              },
              orderBy: {
                createdAt: 'desc',
              },
              take: 1,
            },
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    })

    return memberships.map((membership) => {
      const activeSubscription = membership.tenant.subscriptions[0]
      
      return {
        id: membership.tenant.id,
        name: membership.tenant.name,
        slug: membership.tenant.slug,
        plan: membership.tenant.plan, // Add tenant plan field
        role: membership.role,
        status: membership.tenant.status,
        subscription: activeSubscription
          ? {
              plan: activeSubscription.plan,
              status: activeSubscription.status,
              nextBillingDate: activeSubscription.nextBillingDate,
            }
          : null,
      }
    })
  } catch (error) {
    console.error('Error getting user tenants:', error)
    throw error
  }
}

/**
 * Get a specific tenant for a user
 */
export async function getUserTenant(userId: string, tenantId: string) {
  try {
    const membership = await mainPrisma.tenantMember.findFirst({
      where: {
        userId,
        tenantId,
        status: 'ACTIVE',
      },
      include: {
        tenant: {
          include: {
            subscriptions: {
              where: {
                status: {
                  in: ['ACTIVE', 'PAST_DUE'],
                },
              },
              orderBy: {
                createdAt: 'desc',
              },
              take: 1,
            },
          },
        },
      },
    })

    if (!membership) {
      return null
    }

    const activeSubscription = membership.tenant.subscriptions[0]

    return {
      id: membership.tenant.id,
      name: membership.tenant.name,
      slug: membership.tenant.slug,
      plan: membership.tenant.plan, // Add tenant plan field
      role: membership.role,
      databaseUrl: membership.tenant.databaseUrl,
      status: membership.tenant.status,
      subscription: activeSubscription || null,
    }
  } catch (error) {
    console.error('Error getting user tenant:', error)
    throw error
  }
}

/**
 * Check if user has access to a tenant
 */
export async function checkTenantAccess(
  userId: string,
  tenantId: string
): Promise<boolean> {
  try {
    const membership = await mainPrisma.tenantMember.findFirst({
      where: {
        userId,
        tenantId,
        status: 'ACTIVE',
        tenant: {
          status: {
            in: ['TRIAL', 'ACTIVE'],
          },
        },
      },
    })

    return !!membership
  } catch (error) {
    console.error('Error checking tenant access:', error)
    return false
  }
}

/**
 * Get user's role in a tenant
 */
export async function getUserTenantRole(
  userId: string,
  tenantId: string
): Promise<string | null> {
  try {
    const membership = await mainPrisma.tenantMember.findFirst({
      where: {
        userId,
        tenantId,
        status: 'ACTIVE',
      },
      select: {
        role: true,
      },
    })

    return membership?.role ?? null
  } catch (error) {
    console.error('Error getting user tenant role:', error)
    return null
  }
}

/**
 * Get tenant database client
 */
export async function getTenantClient(userId: string, tenantId: string) {
  try {
    const tenant = await getUserTenant(userId, tenantId)

    if (!tenant) {
      throw new Error('Tenant not found or user does not have access')
    }

    if (!tenant.databaseUrl) {
      throw new Error('Tenant database URL not configured')
    }

    return TenantDatabaseManager.getTenantClient(tenant.databaseUrl, tenantId)
  } catch (error) {
    console.error('Error getting tenant client:', error)
    throw error
  }
}

/**
 * Get tenant database client for POS device (no userId required)
 * Used for POS API endpoints that authenticate via API key instead of user session
 */
export async function getTenantClientForPOS(tenantId: string) {
  try {
    const tenant = await mainPrisma.tenant.findUnique({
      where: { 
        id: tenantId,
        status: {
          in: ['TRIAL', 'ACTIVE'],
        },
      },
      select: {
        id: true,
        databaseUrl: true,
        status: true,
      },
    })

    if (!tenant) {
      throw new Error('Tenant not found or inactive')
    }

    if (!tenant.databaseUrl) {
      throw new Error('Tenant database URL not configured')
    }

    return TenantDatabaseManager.getTenantClient(tenant.databaseUrl, tenantId)
  } catch (error) {
    console.error('Error getting tenant client for POS:', error)
    throw error
  }
}

/**
 * Verify POS device belongs to tenant (for additional security check)
 */
export async function verifyPOSDeviceTenant(deviceId: string, tenantId: string): Promise<boolean> {
  try {
    const tenantDb = await getTenantClientForPOS(tenantId)
    
    const device = await tenantDb.posDevice.findFirst({
      where: {
        id: deviceId,
        isActive: true,
      },
      select: {
        id: true,
      },
    })

    return !!device
  } catch (error) {
    console.error('Error verifying POS device tenant:', error)
    return false
  }
}

/**
 * Switch to a tenant context
 */
export async function switchTenant(userId: string, tenantId: string) {
  try {
    const hasAccess = await checkTenantAccess(userId, tenantId)

    if (!hasAccess) {
      throw new Error('User does not have access to this tenant')
    }

    const tenant = await getUserTenant(userId, tenantId)

    if (!tenant) {
      throw new Error('Tenant not found')
    }

    return {
      tenantId: tenant.id,
      tenantName: tenant.name,
      tenantSlug: tenant.slug,
      tenantRole: tenant.role,
      databaseUrl: tenant.databaseUrl,
    }
  } catch (error) {
    console.error('Error switching tenant:', error)
    throw error
  }
}

/**
 * Create audit log for tenant actions
 */
export async function createAuditLog(
  tenantId: string,
  userId: string,
  action: string,
  entity: string,
  entityId?: string,
  changes?: Record<string, unknown>,
  ipAddress?: string
) {
  try {
    await mainPrisma.auditLog.create({
      data: {
        tenantId,
        userId,
        action,
        entity,
        entityId,
        changes: changes as any || undefined,
        ipAddress,
      },
    })
  } catch (error) {
    console.error('Error creating audit log:', error)
    // Don't throw - audit logs shouldn't break the main flow
  }
}
