# Database-Driven Multi-Server Architecture

## Overview

Your POS SaaS now uses a **database-driven approach** to manage multiple PostgreSQL servers. Instead of hardcoding server configurations in code, everything is stored in the main database and can be managed dynamically.

---

## Architecture

```
┌──────────────────────────────────────────────────────────┐
│              Main Database (pos_saas_main)               │
│                                                          │
│  Tables:                                                 │
│  ├─ users                                               │
│  ├─ tenants (links to database_servers)                │
│  └─ database_servers ⭐ NEW!                            │
│                                                          │
│     Database Server Records:                            │
│     ┌─────────────────────────────────────┐            │
│     │ id: "abc123"                        │            │
│     │ identifier: "pg-starter-local"      │            │
│     │ host: "localhost"                   │            │
│     │ port: 5432                          │            │
│     │ username: "postgres"                │            │
│     │ password: "******"                  │            │
│     │ allowedPlans: ["STARTER"]           │            │
│     │ maxDatabases: 100                   │            │
│     │ currentDatabases: 5                 │            │
│     │ isActive: true                      │            │
│     └─────────────────────────────────────┘            │
└──────────────────────────────────────────────────────────┘
                        │
                        │ Routes tenants to servers →
                        │
        ┌───────────────┼───────────────┐
        ▼               ▼               ▼
   PostgreSQL      PostgreSQL      PostgreSQL
   Server 1        Server 2        Server 3
   (Starter)       (Pro)           (Enterprise)
   :5432           :5433           :5434
```

---

## Setup Steps

### 1. **Run Prisma Migration**

```bash
# Generate migration for new DatabaseServer model
npx prisma migrate dev --name add_database_servers

# This creates the database_servers table in your main database
```

### 2. **Seed Database Servers**

```bash
# Run the seed script to create initial server configurations
npx tsx scripts/seed-database-servers.ts
```

This will create 3 default servers:
- `pg-starter-local` - For STARTER plan
- `pg-professional-local` - For PROFESSIONAL plan  
- `pg-enterprise-local` - For ENTERPRISE plan

### 3. **Configure Environment Variables** (Optional)

If you want to use different servers, set these in `.env.local`:

```bash
# Starter Server
PG_STARTER_HOST=localhost
PG_STARTER_PORT=5432
PG_STARTER_USER=postgres
PG_STARTER_PASSWORD=your_password

# Professional Server (different port or host)
PG_PRO_HOST=localhost
PG_PRO_PORT=5433
PG_PRO_USER=postgres
PG_PRO_PASSWORD=your_password

# Enterprise Server
PG_ENTERPRISE_HOST=localhost
PG_ENTERPRISE_PORT=5434
PG_ENTERPRISE_USER=postgres
PG_ENTERPRISE_PASSWORD=your_password
```

---

## How It Works

### **Tenant Signup Flow**

```typescript
// 1. User selects a plan (e.g., PROFESSIONAL)
const plan = "PROFESSIONAL"

// 2. System queries database for available server
const dbServer = await getAvailableServerForPlan(plan)
// → Returns: { id: "xyz", host: "db-pro.com", port: 5432, ... }

// 3. Creates tenant database on that server
const databaseName = `tenant_acme_1234567890`
const tenantUrl = buildDatabaseUrl(
  dbServer.host, 
  dbServer.port, 
  dbServer.username, 
  dbServer.password, 
  databaseName
)

// 4. Creates tenant record linking to server
await prisma.tenant.create({
  data: {
    databaseServerId: dbServer.id,  // Links to database_servers table
    databaseUrl: tenantUrl,
    databaseName,
    plan: "PROFESSIONAL"
  }
})

// 5. Increments usage counter
await incrementServerUsage(dbServer.id)
// currentDatabases: 5 → 6
```

### **Tenant Login Flow**

```typescript
// 1. User logs in
const user = await authenticateUser(email, password)

// 2. Get user's tenant
const tenant = await prisma.tenant.findFirst({
  where: { ownerId: user.id },
  include: { databaseServer: true }  // Include server info
})

// 3. Connect to tenant's database using stored URL
const tenantDb = await getTenantClient(tenant.databaseUrl)

// 4. Query tenant data
const products = await tenantDb.product.findMany()
```

---

## Database Server Management

### **View All Servers**

```typescript
import { getAllServers } from '@/lib/database-servers'

const servers = await getAllServers()
// Returns servers with tenant counts and statistics
```

### **Add New Server** (Admin Panel)

```typescript
import { createDatabaseServer } from '@/lib/database-servers'

await createDatabaseServer({
  name: "Starter Server EU",
  identifier: "pg-starter-eu",
  host: "eu-central-1.rds.amazonaws.com",
  port: 5432,
  username: "admin",
  password: "encrypted_password",
  allowedPlans: ["STARTER"],
  maxDatabases: 200,
  region: "eu-central-1",
  isDefault: false,
})
```

### **Update Server** (Mark Inactive)

```sql
-- Direct database update or create an admin API
UPDATE database_servers 
SET is_active = false 
WHERE identifier = 'pg-starter-old';
```

### **Load Balancing**

Servers are automatically load-balanced:
- System selects server with **lowest currentDatabases count**
- Falls back to next available server if at capacity
- Prefers servers marked as `isDefault: true`

---

## Benefits

### ✅ **Dynamic Management**
- Add/remove servers without code changes
- Update credentials without redeployment
- Enable/disable servers on the fly

### ✅ **Automatic Load Balancing**
- System picks least-used server automatically
- Prevents overloading single server
- Tracks usage in real-time

### ✅ **Plan Flexibility**
- Server can support multiple plans: `["STARTER", "PROFESSIONAL"]`
- Easy to change plan → server mapping
- A/B test different server configurations

### ✅ **Multi-Region Support**
- Add servers in different regions
- Route tenants based on geography
- Comply with data residency requirements

### ✅ **Scalability**
- Add more servers as you grow
- Set capacity limits per server
- Monitor usage through database queries

---

## Example: Multi-Region Setup

```typescript
// North America Servers
await createDatabaseServer({
  identifier: "pg-starter-us-east",
  host: "us-east.rds.amazonaws.com",
  allowedPlans: ["STARTER"],
  region: "us-east-1",
  maxDatabases: 150,
})

await createDatabaseServer({
  identifier: "pg-pro-us-east",
  host: "us-east-pro.rds.amazonaws.com",
  allowedPlans: ["PROFESSIONAL", "ENTERPRISE"],
  region: "us-east-1",
  maxDatabases: 50,
})

// Europe Servers
await createDatabaseServer({
  identifier: "pg-starter-eu-west",
  host: "eu-west.rds.amazonaws.com",
  allowedPlans: ["STARTER"],
  region: "eu-west-1",
  maxDatabases: 150,
})

// Asia Servers
await createDatabaseServer({
  identifier: "pg-starter-ap-south",
  host: "ap-south.rds.amazonaws.com",
  allowedPlans: ["STARTER"],
  region: "ap-south-1",
  maxDatabases: 100,
})
```

---

## Admin Dashboard Queries

### **Server Statistics**

```typescript
// Get server usage
const servers = await prisma.databaseServer.findMany({
  where: { isActive: true },
  include: {
    _count: {
      select: { tenants: true }
    }
  }
})

servers.forEach(server => {
  const usage = (server.currentDatabases / server.maxDatabases) * 100
  console.log(`${server.name}: ${usage}% full (${server.currentDatabases}/${server.maxDatabases})`)
})
```

### **Find Overloaded Servers**

```typescript
const overloadedServers = await prisma.databaseServer.findMany({
  where: {
    AND: [
      { isActive: true },
      {
        currentDatabases: {
          gte: prisma.databaseServer.fields.maxDatabases
        }
      }
    ]
  }
})
```

### **Tenants by Server**

```typescript
const serverStats = await prisma.databaseServer.findMany({
  include: {
    tenants: {
      select: {
        name: true,
        plan: true,
        status: true,
      }
    }
  }
})
```

---

## Migration: Existing Tenants

If you have existing tenants without `databaseServerId`, run this migration:

```typescript
// scripts/migrate-existing-tenants.ts
const tenants = await prisma.tenant.findMany({
  where: { databaseServerId: null }
})

for (const tenant of tenants) {
  // Get appropriate server for tenant's plan
  const server = await getAvailableServerForPlan(tenant.plan)
  
  // Update tenant
  await prisma.tenant.update({
    where: { id: tenant.id },
    data: { databaseServerId: server.id }
  })
  
  // Increment usage
  await incrementServerUsage(server.id)
}
```

---

## Security Considerations

### 🔐 **Encrypt Passwords**

In production, encrypt server passwords:

```typescript
import crypto from 'crypto'

const encryptPassword = (password: string) => {
  const cipher = crypto.createCipher('aes-256-cbc', process.env.ENCRYPTION_KEY!)
  return cipher.update(password, 'utf8', 'hex') + cipher.final('hex')
}

const decryptPassword = (encrypted: string) => {
  const decipher = crypto.createDecipher('aes-256-cbc', process.env.ENCRYPTION_KEY!)
  return decipher.update(encrypted, 'hex', 'utf8') + decipher.final('utf8')
}
```

### 🔐 **Restrict Access**

- Only admins can view/edit `database_servers` table
- Never expose server credentials in API responses
- Use environment variables for sensitive data

---

## Troubleshooting

### Issue: "No active database server found for plan"

**Solution**: Run seed script or manually add servers for that plan.

```bash
npx tsx scripts/seed-database-servers.ts
```

### Issue: "All database servers for plan X are at capacity"

**Solution**: Add more servers or increase `maxDatabases` limit.

```sql
UPDATE database_servers 
SET max_databases = 200 
WHERE identifier = 'pg-starter-local';
```

### Issue: Wrong `currentDatabases` count

**Solution**: Recalculate from actual tenant count:

```typescript
const servers = await prisma.databaseServer.findMany()

for (const server of servers) {
  const actualCount = await prisma.tenant.count({
    where: { databaseServerId: server.id }
  })
  
  await prisma.databaseServer.update({
    where: { id: server.id },
    data: { currentDatabases: actualCount }
  })
}
```

---

## Next Steps

1. ✅ Run migration: `npx prisma migrate dev`
2. ✅ Seed servers: `npx tsx scripts/seed-database-servers.ts`
3. ✅ Test tenant signup with different plans
4. ⬜ Build admin panel to manage servers
5. ⬜ Add monitoring/alerts for server capacity
6. ⬜ Implement server health checks
7. ⬜ Add geographic routing logic

---

**You now have a fully dynamic, database-driven multi-server architecture! 🚀**
