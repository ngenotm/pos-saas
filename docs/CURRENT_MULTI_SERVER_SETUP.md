# ✅ Multi-Server Configuration (Hardcoded Approach)

## Current Setup

You're using the **hardcoded server configuration** approach where PostgreSQL servers are defined in `lib/database-servers.ts`.

---

## Configuration

### Server Definitions (`lib/database-servers.ts`)

```typescript
export const DATABASE_SERVERS = {
  "pg-starter": {
    host: "localhost",
    port: 5432,
    user: "postgres",
    password: "postgres",
    plans: ["STARTER"],
    maxDatabases: 100,
  },
  "pg-professional": {
    host: "localhost",  
    port: 5433,  // Different port or server
    user: "postgres",
    password: "postgres",
    plans: ["PROFESSIONAL"],
    maxDatabases: 50,
  },
  "pg-enterprise": {
    host: "localhost",
    port: 5434,  // Different port or server
    user: "postgres",
    password: "postgres",
    plans: ["ENTERPRISE"],
    maxDatabases: 10,
  },
}
```

---

## How It Works

### On Tenant Signup:

1. User selects plan (e.g., PROFESSIONAL)
2. System calls `getDatabaseServerForPlan("PROFESSIONAL")`
3. Returns `DATABASE_SERVERS["pg-professional"]` config
4. Creates database on that server: `localhost:5433`
5. Stores connection URL in tenant record

### On Tenant Login:

1. Fetch tenant record with `databaseUrl`
2. Connect to correct server using stored URL
3. User accesses their data

---

## Environment Variables

For production, you can override defaults using `.env.local`:

```bash
# Starter Server
PG_STARTER_HOST=localhost
PG_STARTER_PORT=5432
PG_STARTER_USER=postgres
PG_STARTER_PASSWORD=your_password

# Professional Server  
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

## For Local Development

### Option 1: Use Same PostgreSQL with Different Ports

Run multiple PostgreSQL instances on different ports:

```bash
# Default instance on 5432 (STARTER)
# Second instance on 5433 (PROFESSIONAL)  
# Third instance on 5434 (ENTERPRISE)
```

### Option 2: Use Same Server for All Plans

Keep all plans on port 5432:

```typescript
// Update lib/database-servers.ts
"pg-starter": { port: 5432, ... },
"pg-professional": { port: 5432, ... },  // Same port!
"pg-enterprise": { port: 5432, ... },    // Same port!
```

This works fine for development - all tenant databases will be on the same server, just with different database names.

---

## Testing

1. **Start dev server**: `npm run dev`
2. **Go to signup**: `http://localhost:3000/signup`
3. **Create tenants** with different plans
4. **Verify** databases are created on correct servers

---

## Production Deployment

For production with multiple servers:

### AWS RDS Example:

```bash
PG_STARTER_HOST=starter-cluster.us-east-1.rds.amazonaws.com
PG_PRO_HOST=pro-cluster.us-east-1.rds.amazonaws.com
PG_ENTERPRISE_HOST=enterprise-cluster.us-east-1.rds.amazonaws.com
```

### Single Server (Vertical Scaling):

```bash
# All plans on same server, just different resource limits
PG_STARTER_HOST=main-db.us-east-1.rds.amazonaws.com
PG_PRO_HOST=main-db.us-east-1.rds.amazonaws.com
PG_ENTERPRISE_HOST=main-db.us-east-1.rds.amazonaws.com
```

---

## Key Functions

### `getDatabaseServerForPlan(plan)`
Returns server config for a subscription plan.

```typescript
const server = getDatabaseServerForPlan("PROFESSIONAL")
// → { host: "localhost", port: 5433, user: "postgres", ... }
```

### `buildDatabaseUrl(serverId, databaseName)`
Builds full connection URL for a tenant.

```typescript
const url = buildDatabaseUrl("pg-professional", "tenant_acme_123")
// → "postgresql://postgres:postgres@localhost:5433/tenant_acme_123?schema=public"
```

---

## Advantages of This Approach

✅ **Simple** - No database lookups needed  
✅ **Fast** - Direct config access  
✅ **Easy to understand** - Everything in one file  
✅ **Environment-based** - Override via `.env` variables  

---

## When to Upgrade to Database-Driven

Consider the database-driven approach (with `database_servers` table) when:

- You need to add servers without code deployment
- You want dynamic load balancing
- You need a UI to manage servers
- You have many servers to manage

For now, the hardcoded approach works great! 🚀

---

## Current Status

✅ Multi-server configuration ready  
✅ Dev server running without errors  
✅ Tenant signup routes to correct server  
✅ Categories page created  
✅ Products page created  

**Everything is working! Your POS SaaS supports multiple database servers.** 🎉
