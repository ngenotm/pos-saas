import { getTenantClient } from "@/lib/tenant-context"
import { mainPrisma } from "@/lib/prisma-main"

/**
 * Check and mark devices as offline if they haven't sent heartbeat
 * Run this periodically via cron job (every 1-5 minutes)
 * 
 * @param tenantId - The tenant ID to check devices for
 * @param offlineThresholdMinutes - Minutes of inactivity before marking offline (default: 5)
 * @returns Number of devices marked as offline
 */
export async function checkDeviceHeartbeats(
  tenantId: string,
  offlineThresholdMinutes: number = 5
): Promise<number> {
  try {
    const tenantDb = await getTenantClient("system", tenantId)
    
    // Calculate threshold timestamp
    const offlineThreshold = new Date(
      Date.now() - offlineThresholdMinutes * 60 * 1000
    )
    
    // Mark devices offline if no heartbeat within threshold
    const result = await tenantDb.posDevice.updateMany({
      where: {
        isOnline: true,
        OR: [
          { lastHeartbeatAt: { lt: offlineThreshold } },
          { lastHeartbeatAt: null },
        ],
      },
      data: {
        isOnline: false,
      },
    })

    if (result.count > 0) {
      console.log(
        `[Heartbeat Monitor] Marked ${result.count} device(s) as offline for tenant ${tenantId}`
      )
    }

    return result.count
  } catch (error) {
    console.error(
      `[Heartbeat Monitor] Error checking device heartbeats for tenant ${tenantId}:`,
      error
    )
    throw error
  }
}

/**
 * Check heartbeats for all active tenants
 * 
 * @param offlineThresholdMinutes - Minutes of inactivity before marking offline
 * @returns Array of results per tenant
 */
export async function checkAllTenantsHeartbeats(
  offlineThresholdMinutes: number = 5
): Promise<Array<{
  tenantId: string
  tenantName: string
  devicesMarkedOffline: number
  error?: string
}>> {
  try {
    // Get all active tenants (not suspended, cancelled, or expired)
    const tenants = await mainPrisma.tenant.findMany({
      where: {
        status: {
          in: ['TRIAL', 'ACTIVE'], // Exclude CANCELLED, SUSPENDED, and EXPIRED
        },
      },
      select: { id: true, name: true },
    })

    console.log(
      `[Heartbeat Monitor] Checking heartbeats for ${tenants.length} tenant(s)`
    )

    const results = []
    for (const tenant of tenants) {
      try {
        const count = await checkDeviceHeartbeats(
          tenant.id,
          offlineThresholdMinutes
        )
        results.push({
          tenantId: tenant.id,
          tenantName: tenant.name,
          devicesMarkedOffline: count,
        })
      } catch (error: any) {
        console.error(
          `[Heartbeat Monitor] Error for tenant ${tenant.id}:`,
          error
        )
        results.push({
          tenantId: tenant.id,
          tenantName: tenant.name,
          devicesMarkedOffline: 0,
          error: error.message || "Failed to check heartbeats",
        })
      }
    }

    return results
  } catch (error) {
    console.error("[Heartbeat Monitor] Error checking all tenants:", error)
    throw error
  }
}

/**
 * Get online/offline device statistics for a tenant
 * 
 * @param tenantId - The tenant ID
 * @returns Statistics object with counts
 */
export async function getDeviceStats(tenantId: string): Promise<{
  total: number
  online: number
  offline: number
  active: number
  inactive: number
}> {
  try {
    const tenantDb = await getTenantClient("system", tenantId)
    
    const [total, online, offline, active, inactive] = await Promise.all([
      tenantDb.posDevice.count(),
      tenantDb.posDevice.count({ where: { isOnline: true } }),
      tenantDb.posDevice.count({ where: { isOnline: false } }),
      tenantDb.posDevice.count({ where: { isActive: true } }),
      tenantDb.posDevice.count({ where: { isActive: false } }),
    ])

    return {
      total,
      online,
      offline,
      active,
      inactive,
    }
  } catch (error) {
    console.error(
      `[Heartbeat Monitor] Error getting device stats for tenant ${tenantId}:`,
      error
    )
    throw error
  }
}

/**
 * Get devices that are offline for a tenant
 * 
 * @param tenantId - The tenant ID
 * @returns Array of offline devices
 */
export async function getOfflineDevices(tenantId: string) {
  try {
    const tenantDb = await getTenantClient("system", tenantId)
    
    const devices = await tenantDb.posDevice.findMany({
      where: {
        isActive: true,
        isOnline: false,
      },
      select: {
        id: true,
        deviceCode: true,
        deviceName: true,
        lastHeartbeatAt: true,
        lastActiveAt: true,
        store: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: {
        lastHeartbeatAt: "desc",
      },
    })

    return devices
  } catch (error) {
    console.error(
      `[Heartbeat Monitor] Error getting offline devices for tenant ${tenantId}:`,
      error
    )
    throw error
  }
}
