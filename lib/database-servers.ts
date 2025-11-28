/**
 * Multi-PostgreSQL Server Configuration
 * Route tenants to different database servers based on subscription plan
 */

import mainPrisma from './prisma-main'

export type DatabaseServerConfig = {
  id: string
  dbId?: string // The actual database ID (primary key from database_servers table)
  name: string
  host: string
  port: number
  user: string
  password: string
  maxDatabases?: number
  plans: string[] // Which plans can use this server
  description?: string
}


/**
 * Get the appropriate database server for a subscription plan
 * Now fetches from database instead of hardcoded config
 */
export async function getDatabaseServerForPlan(plan: string): Promise<DatabaseServerConfig> {
  try {
    // Try to fetch from database first
    const servers = await mainPrisma.databaseServer.findMany({
      where: {
        isActive: true,
        allowedPlans: {
          has: plan, // PostgreSQL array contains operator
        },
      },
      orderBy: [
        { currentDatabases: 'asc' }, // Prefer servers with fewer databases (load balancing)
        { isDefault: 'desc' },        // Prefer default servers
      ],
    })

    if (servers.length > 0) {
      const server = servers[0]
      
      // Check capacity
      if (server.maxDatabases && server.currentDatabases >= server.maxDatabases) {
        // Try next server if available
        const nextServer = servers[1]
        if (nextServer) {
          console.log(`⚠️  Server ${server.identifier} at capacity, using ${nextServer.identifier}`)
          return {
            id: nextServer.identifier,
            dbId: nextServer.id, // Include the numeric database ID
            name: nextServer.name,
            host: nextServer.host,
            port: nextServer.port,
            user: nextServer.username,
            password: nextServer.password,
            maxDatabases: nextServer.maxDatabases || undefined,
            plans: nextServer.allowedPlans,
            description: nextServer.description || undefined,
          }
        }
      }

      // Use the first (best) server
      return {
        id: server.identifier,
        dbId: server.id, // Include the numeric database ID
        name: server.name,
        host: server.host,
        port: server.port,
        user: server.username,
        password: server.password,
        maxDatabases: server.maxDatabases || undefined,
        plans: server.allowedPlans,
        description: server.description || undefined,
      }
    }
  } catch (error) {
    console.error('⚠️  Error fetching database server from database:', error)
    throw new Error('No database server found for plan: ' + plan + '. Please run: npx tsx scripts/seed-database-servers.ts')
  }

  // No server found in database
  throw new Error('No active database server found for plan: ' + plan + '. Please run: npx tsx scripts/seed-database-servers.ts')
}

/**
 * Build database URL for a tenant
 * Supports both database identifier and direct server config
 */
export async function buildDatabaseUrl(
  serverId: string,
  databaseName: string
): Promise<string> {
  // Try to fetch from database first
  try {
    const server = await mainPrisma.databaseServer.findUnique({
      where: { identifier: serverId }
    })
    
    if (server) {
      return `postgresql://${server.username}:${server.password}@${server.host}:${server.port}/${databaseName}?schema=public`
    }
  } catch (error) {
    console.error('⚠️  Error fetching server from database:', error)
  }

  // Server not found
  throw new Error(`Database server ${serverId} not found. Please run: npx tsx scripts/seed-database-servers.ts`)
}

/**
 * Increment database usage counter for a server after successful tenant creation
 */
export async function incrementServerUsage(serverIdentifier: string): Promise<void> {
  try {
    await mainPrisma.databaseServer.update({
      where: { identifier: serverIdentifier },
      data: {
        currentDatabases: {
          increment: 1
        }
      }
    })
    console.log(`📊 Incremented usage for server: ${serverIdentifier}`)
  } catch (error) {
    console.error('⚠️  Error incrementing server usage:', error)
    // Don't throw - this is not critical
  }
}

/**
 * Decrement database usage counter for a server after tenant deletion
 */
export async function decrementServerUsage(serverIdentifier: string): Promise<void> {
  try {
    await mainPrisma.databaseServer.update({
      where: { identifier: serverIdentifier },
      data: {
        currentDatabases: {
          decrement: 1
        }
      }
    })
    console.log(`📊 Decremented usage for server: ${serverIdentifier}`)
  } catch (error) {
    console.error('⚠️  Error decrementing server usage:', error)
    // Don't throw - this is not critical
  }
}

/**
 * Check if a server has capacity for new databases
 */
export async function hasServerCapacity(serverId: string): Promise<boolean> {
  try {
    const server = await mainPrisma.databaseServer.findUnique({
      where: { identifier: serverId }
    })
    
    if (!server || !server.maxDatabases) {
      return true // No limit set
    }
    
    return server.currentDatabases < server.maxDatabases
  } catch (error) {
    console.error('⚠️  Error checking server capacity:', error)
    return false
  }
}

/**
 * Get server statistics (useful for admin dashboard)
 */
export async function getServerStats() {
  try {
    const servers = await mainPrisma.databaseServer.findMany({
      orderBy: { name: 'asc' }
    })
    
    return servers.map((server) => ({
      id: server.identifier,
      name: server.name,
      host: server.host,
      port: server.port,
      plans: server.allowedPlans,
      maxDatabases: server.maxDatabases || undefined,
      currentDatabases: server.currentDatabases,
      description: server.description || undefined,
      isActive: server.isActive,
      isDefault: server.isDefault,
    }))
  } catch (error) {
    console.error('⚠️  Error fetching server stats:', error)
    return []
  }
}
