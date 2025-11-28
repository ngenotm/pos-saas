# Tenant Database Migrations

This document explains how to manage tenant database migrations using the `TenantDatabaseManager` class.

## Overview

The POS SaaS system uses a **database-per-tenant** architecture:
- **Main Database** (`schema.prisma`) - Stores users, tenants, subscriptions
- **Tenant Databases** (`schema-tenant.prisma`) - Each tenant has their own database with stores, products, orders, etc.

## Initial Setup

### Step 1: Set up Main Database

Before creating tenants, you need to initialize the main database:

```bash
# Push main database schema
npx prisma db push

# Verify tables exist
npx prisma studio
```

This creates tables for:
- `users` - User accounts
- `tenants` - Tenant records
- `database_servers` - Database server configurations
- `tenant_members` - Tenant-user relationships
- `accounts`, `sessions` - Authentication

### Step 2: Create Admin User

```bash
# Create super admin account
npx tsx scripts/create-admin.ts
```

Now you're ready to create tenants!

## Migration Methods

### Method 1: Using Prisma CLI (Recommended)

The `migrateTenantDatabase()` method uses Prisma's `db push` command to sync the schema:

```typescript
await TenantDatabaseManager.migrateTenantDatabase(tenantDatabaseUrl)
```

**How it works:**
1. Takes the tenant's database URL as input
2. Creates a temporary `.env.tenant.temp` file with the DATABASE_URL
3. Runs `npx prisma db push --accept-data-loss --schema=prisma/schema-tenant.prisma`
4. Prisma compares the schema with the actual database and applies changes
5. Cleans up the temporary file

**Advantages:**
- ✅ Always in sync with `schema-tenant.prisma`
- ✅ Handles schema changes automatically
- ✅ No need to maintain separate SQL migration files
- ✅ Idempotent - safe to run multiple times
- ✅ Uses `--accept-data-loss` to avoid interactive prompts
- ✅ Compatible with Prisma v7+ (no deprecated flags)

**Disadvantages:**
- ⚠️ Requires Node.js `child_process` and `fs` modules
- ⚠️ May not work in highly restricted serverless environments
- ⚠️ Will regenerate Prisma client (can add ~5-10s to migration time)

### Method 2: Programmatic with Auto-fallback

The `migrateTenantDatabaseProgrammatic()` method checks if schema exists and migrates if needed:

```typescript
await TenantDatabaseManager.migrateTenantDatabaseProgrammatic(
  tenantDatabaseUrl,
  tenantId
)
```

**How it works:**
1. Connects to tenant database using a connection pool
2. Checks if the `stores` table exists using `information_schema.tables`
3. If tables exist, returns success immediately
4. If tables don't exist, automatically calls `migrateTenantDatabase()`

**Use case:**
- For automatic setup during tenant creation
- To ensure migrations were run before allowing tenant operations
- Best of both worlds: validation + automatic migration

## Complete Tenant Setup Flow

### Creating a New Tenant

```typescript
import { TenantDatabaseManager } from '@/lib/tenant-database-manager'

// 1. Create the database
const { databaseUrl, serverId, host, port } = 
  await TenantDatabaseManager.createTenantDatabase(
    process.env.MASTER_DATABASE_URL!,
    `tenant_${tenantSlug}`,
    'default'
  )

// 2. Run migrations to create tables
await TenantDatabaseManager.migrateTenantDatabase(databaseUrl)

// 3. Save tenant info to main database
await prisma.tenant.create({
  data: {
    id: tenantId,
    slug: tenantSlug,
    name: tenantName,
    databaseUrl,
    serverId,
    host,
    port,
    status: 'ACTIVE',
  }
})

// 4. Get Prisma client for tenant operations
const tenantClient = TenantDatabaseManager.getTenantClient(
  databaseUrl,
  tenantId
)

// 5. Seed initial data (optional)
await tenantClient.store.create({
  data: {
    name: 'Main Store',
    isActive: true,
  }
})
```

## Schema Changes

When you modify `prisma/schema-tenant.prisma`:

1. **Generate Prisma Client:**
   ```bash
   npx prisma generate --schema=prisma/schema-tenant.prisma
   ```

2. **Apply to existing tenant databases:**
   ```typescript
   // Get all active tenants
   const tenants = await prisma.tenant.findMany({
     where: { status: 'ACTIVE' }
   })

   // Migrate each tenant database
   for (const tenant of tenants) {
     console.log(`Migrating tenant: ${tenant.slug}`)
     await TenantDatabaseManager.migrateTenantDatabase(
       tenant.databaseUrl
     )
   }
   ```

3. **Or create a migration script:**
   ```typescript
   // scripts/migrate-all-tenants.ts
   import { PrismaClient } from '@prisma/client'
   import { TenantDatabaseManager } from '@/lib/tenant-database-manager'

   const prisma = new PrismaClient()

   async function main() {
     const tenants = await prisma.tenant.findMany({
       where: { status: 'ACTIVE' }
     })

     console.log(`Found ${tenants.length} active tenants`)

     for (const tenant of tenants) {
       try {
         console.log(`🔄 Migrating ${tenant.slug}...`)
         await TenantDatabaseManager.migrateTenantDatabase(
           tenant.databaseUrl
         )
         console.log(`✅ ${tenant.slug} migrated successfully`)
       } catch (error) {
         console.error(`❌ Failed to migrate ${tenant.slug}:`, error)
       }
     }
   }

   main()
     .catch(console.error)
     .finally(() => prisma.$disconnect())
   ```

   Run with:
   ```bash
   npx tsx scripts/migrate-all-tenants.ts
   ```

## Schema Comparison

The tenant schema (`schema-tenant.prisma`) includes:

- ✅ **Stores** - Store locations
- ✅ **Categories** - Product categories (hierarchical)
- ✅ **Products** - Product catalog
- ✅ **Customers** - Customer information
- ✅ **Orders** - Order records
- ✅ **OrderItems** - Order line items
- ✅ **Payments** - Payment records
- ✅ **Inventory** - Stock management per store
- ✅ **Employees** - Staff information

All tables include proper:
- Primary keys (cuid)
- Foreign key constraints
- Indexes for performance
- Timestamps (createdAt, updatedAt)

## Best Practices

1. **Always test schema changes locally first**
   ```bash
   # Create test tenant database
   createdb tenant_test
   
   # Push schema
   DATABASE_URL="postgresql://user:pass@localhost/tenant_test" \
     npx prisma db push --schema=prisma/schema-tenant.prisma
   ```

2. **Use transactions for tenant creation**
   - Create database ✓
   - Run migrations ✓
   - Save to main DB ✓
   - Rollback if any step fails

3. **Monitor migration duration**
   - For large tenant databases, migrations may take time
   - Consider background jobs for bulk migrations
   - Log success/failure for audit trail

4. **Handle migration failures gracefully**
   ```typescript
   try {
     await TenantDatabaseManager.migrateTenantDatabase(databaseUrl)
   } catch (error) {
     // Log error
     console.error('Migration failed:', error)
     
     // Mark tenant as needing attention
     await prisma.tenant.update({
       where: { id: tenantId },
       data: { status: 'MIGRATION_FAILED' }
     })
     
     // Notify administrators
     // sendAlert(...)
   }
   ```

## Troubleshooting

### Error: "The table `public.users` does not exist in the current database"

**Cause:** The main database schema hasn't been pushed yet.

**Solution:**
```bash
# Push the main database schema
npx prisma db push

# Then try your operation again
npx tsx scripts/create-admin.ts
```

This is a **one-time setup** step. After running this, all main database tables will be created.

### Error: "Failed to sync tenant database schema: Command failed"

**Cause:** Prisma CLI couldn't access the DATABASE_URL or the command failed to execute.

**Solutions:**

1. **Check database connectivity:**
   ```typescript
   const isConnected = await TenantDatabaseManager.checkConnection(tenantDatabaseUrl)
   console.log('Connected:', isConnected)
   ```

2. **Use the programmatic method instead:**
   ```typescript
   // This auto-falls back if needed
   await TenantDatabaseManager.migrateTenantDatabaseProgrammatic(
     tenantDatabaseUrl,
     tenantId
   )
   ```

3. **Manual migration for debugging:**
   ```bash
   # Set the DATABASE_URL manually
   $env:DATABASE_URL="postgresql://user:pass@localhost/tenant_db"
   
   # Run migration
   npx prisma db push --schema=prisma/schema-tenant.prisma
   ```

4. **Check Prisma CLI is installed:**
   ```bash
   npx prisma --version
   ```

5. **Note about Prisma v7:**
   - The `--skip-generate` flag was removed in Prisma v7
   - Use `npx prisma db push --accept-data-loss --schema=<path>` instead
   - Client generation now happens automatically

### Error: "unknown or unexpected option: --skip-generate"

**Cause:** Using Prisma v7+ which removed the `--skip-generate` flag.

**Solution:** This has been fixed in the latest code. If you see this error:
```bash
# Correct command for Prisma v7+
npx prisma db push --accept-data-loss --schema=prisma/schema-tenant.prisma

# Old command (Prisma v4-v6)
npx prisma db push --skip-generate --schema=prisma/schema-tenant.prisma
```

### Error: "Tenant database schema not initialized"

**Cause:** The tenant database exists but tables haven't been created yet.

**Solution:**
```typescript
await TenantDatabaseManager.migrateTenantDatabase(tenantDatabaseUrl)
```

### Error: "Database already exists"

**Cause:** Trying to create a database that already exists.

**Solution:** Use the existing database or choose a different name.

### Error: "relation does not exist"

**Cause:** Schema drift - the actual database doesn't match the Prisma schema.

**Solution:** Run `db push` again to sync:
```bash
DATABASE_URL="<tenant-db-url>" \
  npx prisma db push --schema=prisma/schema-tenant.prisma
```

### Error: "Cannot drop database (active connections)"

**Cause:** Other clients are connected to the tenant database.

**Solution:** The `deleteTenantDatabase()` method handles this automatically by terminating connections first.

## Security Considerations

1. **Database URLs contain credentials** - Never log or expose them
2. **Validate tenant access** - Always verify user has permission before operations
3. **Connection pooling** - Reuse tenant clients via `getTenantClient()`
4. **Resource cleanup** - Use `disconnectTenant()` or `disconnectAll()` when done
5. **SQL injection** - Always use Prisma queries, never raw SQL with user input

## Performance Tips

1. **Cache tenant clients** - The manager automatically caches connections
2. **Connection limits** - Each tenant pool has its own connection limit
3. **Index coverage** - The schema includes indexes on foreign keys and common queries
4. **Batch operations** - Use Prisma transactions for multiple related operations
5. **Background jobs** - Run migrations asynchronously for multiple tenants

## Related Files

- `lib/tenant-database-manager.ts` - Database manager class
- `prisma/schema-tenant.prisma` - Tenant database schema
- `prisma/schema.prisma` - Main database schema (tenants, users, etc.)
- `app/api/tenant/*/route.ts` - Tenant API endpoints
- `lib/utils/tenant.ts` - Tenant utility functions
