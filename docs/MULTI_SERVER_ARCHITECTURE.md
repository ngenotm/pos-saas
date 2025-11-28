# Multi-PostgreSQL Server Architecture

## Overview

Your POS SaaS application now supports **multiple PostgreSQL servers** to route tenants based on their subscription plan. This allows you to:

✅ **Segregate by Tier**: STARTER, PROFESSIONAL, and ENTERPRISE tenants on different servers  
✅ **Scale Horizontally**: Add more database servers as you grow  
✅ **Resource Isolation**: Give enterprise customers dedicated resources  
✅ **Cost Optimization**: Shared servers for lower tiers, dedicated for premium  

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Main Application Database                │
│              (Users, Tenants, Subscriptions)                │
│           postgresql://localhost:5432/pos_saas_main         │
└─────────────────────────────────────────────────────────────┘
                              │
                              │ Routes tenants to →
                              │
        ┌─────────────────────┼─────────────────────┐
        │                     │                     │
        ▼                     ▼                     ▼
┌───────────────┐     ┌───────────────┐     ┌───────────────┐
│ PG-STARTER    │     │ PG-PRO        │     │ PG-ENTERPRISE │
│ Port: 5432    │     │ Port: 5433    │     │ Port: 5434    │
│               │     │               │     │               │
│ STARTER Plan  │     │ PROFESSIONAL  │     │ ENTERPRISE    │
│ Shared Server │     │ Dedicated     │     │ High-Perf     │
│ Max: 100 DBs  │     │ Max: 50 DBs   │     │ Max: 10 DBs   │
│               │     │               │     │               │
│ tenant_1_db   │     │ tenant_101_db │     │ tenant_501_db │
│ tenant_2_db   │     │ tenant_102_db │     │ tenant_502_db │
│ tenant_3_db   │     │ tenant_103_db │     │ tenant_503_db │
│ ...           │     │ ...           │     │ ...           │
└───────────────┘     └───────────────┘     └───────────────┘
```

---

## Database Schema Changes

### New Fields in `Tenant` Model

```prisma
model Tenant {
  // ... existing fields ...
  
  databaseUrl     String       @unique     // Full connection URL
  databaseName    String       @unique     // Database name
  databaseHost    String?                  // Server hostname
  databasePort    Int?         @default(5432)  // Server port
  databaseServer  String?                  // Server ID (pg-starter, pg-pro, etc.)
  
  plan            PlanType     @default(STARTER)
}
```

---

## Configuration

### 1. Environment Variables (`.env.local`)

```bash
# Main application database
MAIN_DATABASE_URL="postgresql://user:pass@localhost:5432/pos_saas_main"

# Starter Plan Server (shared)
PG_STARTER_HOST="localhost"
PG_STARTER_PORT="5432"
PG_STARTER_USER="postgres"
PG_STARTER_PASSWORD="password"

# Professional Plan Server (dedicated)
PG_PRO_HOST="db-pro.example.com"
PG_PRO_PORT="5432"
PG_PRO_USER="postgres"
PG_PRO_PASSWORD="password"

# Enterprise Plan Server (high-performance)
PG_ENTERPRISE_HOST="db-enterprise.example.com"
PG_ENTERPRISE_PORT="5432"
PG_ENTERPRISE_USER="postgres"
PG_ENTERPRISE_PASSWORD="password"
```

### 2. Server Configuration (`lib/database-servers.ts`)

```typescript
export const DATABASE_SERVERS = {
  "pg-starter": {
    id: "pg-starter",
    host: process.env.PG_STARTER_HOST,
    port: parseInt(process.env.PG_STARTER_PORT || "5432"),
    user: process.env.PG_STARTER_USER,
    password: process.env.PG_STARTER_PASSWORD,
    maxDatabases: 100,
    plans: ["STARTER"],
  },
  "pg-professional": {
    id: "pg-professional",
    host: process.env.PG_PRO_HOST,
    port: parseInt(process.env.PG_PRO_PORT || "5432"),
    plans: ["PROFESSIONAL"],
  },
  "pg-enterprise": {
    id: "pg-enterprise",
    host: process.env.PG_ENTERPRISE_HOST,
    plans: ["ENTERPRISE"],
  },
}
```

---

## How It Works

### 1. **Tenant Signup Flow**

```typescript
// User selects PROFESSIONAL plan during signup
const plan = "PROFESSIONAL"

// System automatically routes to appropriate server
const dbServer = getDatabaseServerForPlan(plan)
// → Returns pg-professional server config

// Creates database on that specific server
const tenantInfo = await TenantDatabaseManager.createTenantDatabase(
  masterDatabaseUrl,  // pg-professional connection
  databaseName,       // tenant_abc_123
  dbServer.id         // "pg-professional"
)

// Stores server info in tenant record
await tx.tenant.create({
  data: {
    databaseUrl: tenantInfo.databaseUrl,
    databaseHost: tenantInfo.host,
    databasePort: tenantInfo.port,
    databaseServer: tenantInfo.serverId, // "pg-professional"
    plan: "PROFESSIONAL",
  }
})
```

### 2. **Tenant Data Access**

When a tenant logs in, the system:
1. Fetches tenant record from main database
2. Reads `databaseUrl` to connect to correct server
3. All tenant operations use their dedicated database

```typescript
// Automatically routes to correct server
const tenantDb = await getTenantClient(userId, tenantId)
// → Connects to tenant's database on pg-professional server

// All queries run on tenant's server
const products = await tenantDb.product.findMany()
```

---

## Migration Steps

### 1. **Update Prisma Schema**

Already done! The new fields are in `schema.prisma`.

### 2. **Generate Migration**

```bash
npx prisma migrate dev --name add_multi_server_support
```

### 3. **Update Environment Variables**

Copy `.env.example` and configure your database servers in `.env.local`.

### 4. **Test with Development Servers**

For local testing, you can run multiple PostgreSQL instances:

```bash
# Option 1: Docker Compose
docker-compose up -d

# Option 2: Different ports on same host
# pg-starter:  localhost:5432
# pg-pro:      localhost:5433
# pg-enterprise: localhost:5434
```

---

## Cloud Deployment Examples

### AWS RDS

```bash
PG_STARTER_HOST="starter-cluster.us-east-1.rds.amazonaws.com"
PG_PRO_HOST="pro-cluster.us-east-1.rds.amazonaws.com"
PG_ENTERPRISE_HOST="enterprise-cluster.us-east-1.rds.amazonaws.com"
```

### Google Cloud SQL

```bash
PG_STARTER_HOST="10.1.0.3"  # Private IP
PG_PRO_HOST="10.2.0.3"
PG_ENTERPRISE_HOST="10.3.0.3"
```

### Azure Database

```bash
PG_STARTER_HOST="starter-db.postgres.database.azure.com"
PG_PRO_HOST="pro-db.postgres.database.azure.com"
PG_ENTERPRISE_HOST="enterprise-db.postgres.database.azure.com"
```

---

## Benefits by Plan Type

### STARTER Plan → `pg-starter` (Shared Server)
- **Cost**: Lower cost, shared resources
- **Capacity**: 100+ tenants per server
- **Performance**: Standard performance
- **Use Case**: Small businesses, trial users

### PROFESSIONAL Plan → `pg-professional` (Dedicated Server)
- **Cost**: Moderate cost
- **Capacity**: 50 tenants per server
- **Performance**: Better isolation and performance
- **Use Case**: Growing businesses

### ENTERPRISE Plan → `pg-enterprise` (High-Performance Server)
- **Cost**: Premium cost
- **Capacity**: 10 tenants per server (or 1 tenant per server)
- **Performance**: Maximum resources, dedicated instances
- **Use Case**: Large enterprises, high-volume businesses

---

## Scaling Strategies

### 1. **Vertical Scaling**
Upgrade server resources (CPU, RAM, storage) as needed:
- STARTER: 2 vCPU, 4GB RAM
- PROFESSIONAL: 4 vCPU, 16GB RAM
- ENTERPRISE: 8 vCPU, 32GB RAM

### 2. **Horizontal Scaling**
Add more servers per tier:

```typescript
DATABASE_SERVERS = {
  "pg-starter-1": { plans: ["STARTER"], maxDatabases: 100 },
  "pg-starter-2": { plans: ["STARTER"], maxDatabases: 100 },
  "pg-starter-3": { plans: ["STARTER"], maxDatabases: 100 },
}
```

### 3. **Geographic Distribution**
Route tenants by region:

```typescript
"pg-starter-us-east": { host: "us-east.db.com", plans: ["STARTER"] },
"pg-starter-eu-west": { host: "eu-west.db.com", plans: ["STARTER"] },
"pg-starter-ap-south": { host: "ap-south.db.com", plans: ["STARTER"] },
```

---

## Monitoring & Maintenance

### Database Server Metrics

Monitor each server separately:
- CPU usage
- Memory usage
- Disk I/O
- Active connections
- Query performance
- Number of tenant databases

### Health Check Script

```typescript
import { DATABASE_SERVERS } from '@/lib/database-servers'

async function checkServerHealth() {
  for (const server of Object.values(DATABASE_SERVERS)) {
    const pool = new Pool({
      host: server.host,
      port: server.port,
      user: server.user,
      password: server.password,
    })
    
    const result = await pool.query('SELECT COUNT(*) FROM pg_database')
    console.log(`${server.id}: ${result.rows[0].count} databases`)
  }
}
```

---

## Migration Paths

### Upgrading a Tenant's Plan

When a tenant upgrades from STARTER → PROFESSIONAL:

1. Create new database on `pg-professional` server
2. Migrate data from old database
3. Update tenant record with new `databaseUrl` and `databaseServer`
4. Test connection
5. Delete old database

```typescript
async function migrateTenantToNewServer(
  tenantId: string,
  newPlan: "PROFESSIONAL" | "ENTERPRISE"
) {
  // 1. Get current tenant
  const tenant = await mainPrisma.tenant.findUnique({ where: { id: tenantId }})
  
  // 2. Get new server
  const newServer = getDatabaseServerForPlan(newPlan)
  
  // 3. Create database on new server
  const newDb = await createTenantDatabase(...)
  
  // 4. Copy data (pg_dump + pg_restore)
  await migrateData(tenant.databaseUrl, newDb.databaseUrl)
  
  // 5. Update tenant record
  await mainPrisma.tenant.update({
    where: { id: tenantId },
    data: {
      databaseUrl: newDb.databaseUrl,
      databaseServer: newDb.serverId,
      plan: newPlan,
    }
  })
  
  // 6. Delete old database
  await deleteTenantDatabase(tenant.databaseUrl)
}
```

---

## Best Practices

1. ✅ **Always use connection pooling** per server
2. ✅ **Monitor database count** to avoid exceeding `maxDatabases`
3. ✅ **Backup strategy** per server (different retention policies)
4. ✅ **Test migrations** on staging environment first
5. ✅ **Log server selection** for debugging
6. ✅ **Implement failover** for critical enterprise tenants

---

## Troubleshooting

### Issue: "Connection refused" to database server

**Solution**: Check if the server is running and firewall rules allow connection.

### Issue: "Too many databases on server"

**Solution**: Check `maxDatabases` limit and add new server to pool.

### Issue: Tenant can't connect to database

**Solution**: Verify `databaseUrl`, `databaseHost`, and `databaseServer` in tenant record.

---

## Next Steps

1. ✅ Run Prisma migration: `npx prisma migrate dev`
2. ✅ Configure environment variables for your database servers
3. ✅ Test tenant signup with different plans
4. ✅ Monitor database distribution across servers
5. ⬜ Implement tenant migration between servers (plan upgrades)
6. ⬜ Add admin dashboard to view server statistics
7. ⬜ Set up monitoring alerts for server capacity

---

**You now have a scalable, multi-server PostgreSQL architecture! 🚀**
