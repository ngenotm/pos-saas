import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'

// Cache for tenant database connections
const tenantClients = new Map<string, any>()
const tenantPools = new Map<string, Pool>()

export class TenantRbacClient {
  /**
   * Get or create a Prisma client for a specific tenant database with RBAC models
   */
  static async getTenantClient(databaseUrl: string, tenantId: string): Promise<any> {
    // Check if we already have a client for this tenant
    if (tenantClients.has(tenantId)) {
      return tenantClients.get(tenantId)!
    }

    try {
      // Dynamically import the tenant client
      const { PrismaClient: TenantPrismaClient } = await import('@prisma/client-tenant')
      
      // Create connection pool for this tenant
      const pool = new Pool({
        connectionString: databaseUrl,
      })
      tenantPools.set(tenantId, pool)

      // Create adapter
      const adapter = new PrismaPg(pool)

      // Create new client for this tenant
      const client = new TenantPrismaClient({
        adapter,
      })

      // Cache the client
      tenantClients.set(tenantId, client)

      return client
    } catch (error) {
      console.error('Failed to create tenant client with RBAC models:', error)
      // Fallback to regular client if tenant client fails
      const { PrismaClient } = await import('@prisma/client-tenant')
      
      const pool = new Pool({
        connectionString: databaseUrl,
      })
      tenantPools.set(tenantId, pool)

      const adapter = new PrismaPg(pool)
      
      const client = new PrismaClient({
        adapter,
      })

      tenantClients.set(tenantId, client)
      return client
    }
  }

  /**
   * Disconnect a specific tenant client
   */
  static async disconnectTenant(tenantId: string): Promise<void> {
    const client = tenantClients.get(tenantId)
    const pool = tenantPools.get(tenantId)
    
    if (client) {
      try {
        await client.$disconnect()
      } catch (error) {
        console.error('Error disconnecting tenant client:', error)
      }
      tenantClients.delete(tenantId)
    }
    
    if (pool) {
      try {
        await pool.end()
      } catch (error) {
        console.error('Error closing tenant pool:', error)
      }
      tenantPools.delete(tenantId)
    }
  }

  /**
   * Disconnect all tenant clients
   */
  static async disconnectAll(): Promise<void> {
    const disconnectPromises = Array.from(tenantClients.keys()).map(tenantId =>
      this.disconnectTenant(tenantId)
    )
    await Promise.all(disconnectPromises)
  }
}