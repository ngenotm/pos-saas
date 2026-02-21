import { PrismaClient as TenantPrismaClient } from "@prisma/client-tenant";

// Cache for tenant database connections
const tenantClients = new Map<string, any>();

export class TenantRbacClient {
  /**
   * Get or create a Prisma client for a specific tenant database with RBAC models
   */
  static async getTenantClient(databaseUrl: string, tenantId: string): Promise<any> {
    if (tenantClients.has(tenantId)) {
      return tenantClients.get(tenantId)!;
    }

    // Create new tenant client with datasources override
    const client = new TenantPrismaClient({
      datasources: { db: { url: databaseUrl } },
      log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
    });

    tenantClients.set(tenantId, client);
    return client;
  }

  /**
   * Disconnect a specific tenant client
   */
  static async disconnectTenant(tenantId: string): Promise<void> {
    const client = tenantClients.get(tenantId);
    if (client) {
      try {
        await client.$disconnect();
      } catch (error) {
        console.error("Error disconnecting tenant client:", error);
      }
      tenantClients.delete(tenantId);
    }
  }

  /**
   * Disconnect all tenant clients
   */
  static async disconnectAll(): Promise<void> {
    const disconnectPromises = Array.from(tenantClients.keys()).map((tenantId) =>
      this.disconnectTenant(tenantId)
    );
    await Promise.all(disconnectPromises);
  }
}
