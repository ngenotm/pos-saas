# Tenant Database Migration System - Complete Guide

## 🎯 Overview

The tenant migration system has been **completely refactored** to use Prisma's schema-tenant.prisma as the single source of truth, eliminating manual SQL maintenance and ensuring perfect schema synchronization.

## ✨ What Changed

### Before (Raw SQL Approach)
```typescript
// ❌ 200+ lines of manual SQL CREATE TABLE statements
// ❌ Required manual sync with Prisma schema
// ❌ Prone to drift and inconsistencies
// ❌ Hard to maintain and update
await pool.query(`
  CREATE TABLE IF NOT EXISTS orders (...);
  CREATE TABLE IF NOT EXISTS order_items (...);
  // ... many more tables
`)
```

### After (Prisma-based Approach)
```typescript
// ✅ Uses Prisma CLI to sync schema automatically
// ✅ Single source of truth: schema-tenant.prisma
// ✅ Handles schema changes automatically
// ✅ No manual SQL maintenance needed
await TenantDatabaseManager.migrateTenantDatabase(databaseUrl)
```

## 📁 Files Modified/Created

### Modified Files:
1. **`lib/tenant-database-manager.ts`**
   - Replaced 200+ lines of SQL with Prisma CLI integration
   - Added improved error handling
   - Added programmatic validation method

### Created Files:
1. **`scripts/migrate-all-tenants.ts`** - Batch migration script
2. **`scripts/test-tenant-migration.ts`** - Testing utility
3. **`docs/tenant-migrations.md`** - Complete documentation

## 🔧 Migration Methods

### Method 1: CLI-based (Primary)

```typescript
await TenantDatabaseManager.migrateTenantDatabase(databaseUrl)
```

**How it works:**
- Creates temporary `.env.tenant.temp` file with DATABASE_URL
- Runs: `npx prisma db push --accept-data-loss --schema=prisma/schema-tenant.prisma`
- Automatically handles schema comparison and updates
- Cleans up temporary files

**When to use:**
- Creating new tenant databases
- Applying schema changes to existing tenants
- During tenant database initialization

### Method 2: Programmatic with Auto-fallback

```typescript
await TenantDatabaseManager.migrateTenantDatabaseProgrammatic(databaseUrl, tenantId)
```

**How it works:**
- Checks if tables already exist (queries `information_schema.tables`)
- If exists: Returns immediately (no action needed)
- If missing: Automatically calls `migrateTenantDatabase()`

**When to use:**
- In API routes during tenant operations
- For automatic recovery from missing tables
- As a safety check before operations

## 📝 Common Usage Patterns

### 1. Creating a New Tenant

```typescript
import { TenantDatabaseManager } from '@/lib/tenant-database-manager'
import prisma from '@/lib/prisma-main'

async function createTenant(slug: string, name: string, ownerId: string) {
  const databaseName = `tenant_${slug}`
  
  try {
    // Step 1: Create database
    const { databaseUrl, serverId, host, port } = 
      await TenantDatabaseManager.createTenantDatabase(
        process.env.MASTER_DATABASE_URL!,
        databaseName
      )

    // Step 2: Run migrations
    await TenantDatabaseManager.migrateTenantDatabase(databaseUrl)

    // Step 3: Save to main database
    const tenant = await prisma.tenant.create({
      data: {
        slug,
        name,
        databaseName,
        databaseUrl,
        serverId,
        ownerId,
        status: 'ACTIVE',
      }
    })

    // Step 4: Seed initial data (optional)
    const tenantClient = TenantDatabaseManager.getTenantClient(
      databaseUrl,
      tenant.id
    )
    
    await tenantClient.store.create({
      data: { name: 'Main Store', isActive: true }
    })

    return tenant
  } catch (error) {
    console.error('Failed to create tenant:', error)
    throw error
  }
}
```

### 2. Updating Tenant Schemas (Bulk)

```bash
# Update all active tenant databases
npx tsx scripts/migrate-all-tenants.ts

# Dry run to see what would be migrated
npx tsx scripts/migrate-all-tenants.ts --dry-run

# Migrate specific tenant only
npx tsx scripts/migrate-all-tenants.ts --tenant-id <tenant-id>
```

### 3. Testing Migrations

```bash
# Run automated test suite
npx tsx scripts/test-tenant-migration.ts
```

This will:
- Create a test database
- Run migrations
- Verify all tables exist
- Test data insertion
- Clean up automatically

## 🔄 Workflow: Making Schema Changes

When you need to modify the tenant database schema:

### Step 1: Update Prisma Schema
```prisma
// prisma/schema-tenant.prisma
model Product {
  id          String   @id @default(cuid())
  // ... existing fields
  
  // NEW FIELD:
  variants    Json?    // Add product variants
  
  // ... rest of model
}
```

### Step 2: Generate Prisma Client
```bash
npx prisma generate --schema=prisma/schema-tenant.prisma
```

### Step 3: Apply to All Tenants
```bash
# Option A: Use the migration script
npx tsx scripts/migrate-all-tenants.ts

# Option B: Programmatic approach
```typescript
import prisma from '@/lib/prisma-main'
import { TenantDatabaseManager } from '@/lib/tenant-database-manager'

const tenants = await prisma.tenant.findMany({ 
  where: { status: 'ACTIVE' } 
})

for (const tenant of tenants) {
  await TenantDatabaseManager.migrateTenantDatabase(
    tenant.databaseUrl
  )
}
```

### Step 4: Update Your Code
```typescript
// Now you can use the new field
await tenantClient.product.create({
  data: {
    name: 'T-Shirt',
    variants: { sizes: ['S', 'M', 'L'], colors: ['Red', 'Blue'] }
  }
})
```

## 🛡️ Error Handling

### Common Error: "Failed to sync tenant database schema"

**Symptoms:**
```
Failed to create business database: Failed to sync tenant database schema: 
Command failed: npx prisma db push...
```

**Solutions:**

1. **Check database connectivity:**
   ```typescript
   const isConnected = await TenantDatabaseManager.checkConnection(databaseUrl)
   if (!isConnected) {
     throw new Error('Cannot connect to tenant database')
   }
   ```

2. **Use programmatic method:**
   ```typescript
   // This has auto-retry and better error handling
   await TenantDatabaseManager.migrateTenantDatabaseProgrammatic(
     databaseUrl,
     tenantId
   )
   ```

3. **Manual debugging:**
   ```bash
   # Test the connection manually
   psql "postgresql://user:pass@localhost/tenant_db"
   
   # Run Prisma manually
   DATABASE_URL="postgresql://..." npx prisma db push --schema=prisma/schema-tenant.prisma
   ```

### Error: "Database already exists"

**Solution:** Use the existing database or choose a different name:
```typescript
try {
  await TenantDatabaseManager.createTenantDatabase(masterUrl, dbName)
} catch (error) {
  if (error.message.includes('already exists')) {
    // Use existing database or append timestamp
    const newName = `${dbName}_${Date.now()}`
    await TenantDatabaseManager.createTenantDatabase(masterUrl, newName)
  }
}
```

## 🎯 Best Practices

### 1. Always Test Locally First
```bash
# Create test tenant
npx tsx scripts/test-tenant-migration.ts

# If successful, apply to production
```

### 2. Use Transactions for Critical Operations
```typescript
try {
  await prisma.$transaction(async (tx) => {
    const tenant = await tx.tenant.create({ data: tenantData })
    await TenantDatabaseManager.migrateTenantDatabase(tenant.databaseUrl)
  })
} catch (error) {
  // Rollback happens automatically
  console.error('Tenant creation failed:', error)
}
```

### 3. Monitor Migration Duration
```typescript
const start = Date.now()
await TenantDatabaseManager.migrateTenantDatabase(databaseUrl)
const duration = Date.now() - start
console.log(`Migration took ${duration}ms`)

if (duration > 5000) {
  console.warn('⚠️ Migration took longer than expected')
}
```

### 4. Handle Failures Gracefully
```typescript
const results = { success: [], failed: [] }

for (const tenant of tenants) {
  try {
    await TenantDatabaseManager.migrateTenantDatabase(tenant.databaseUrl)
    results.success.push(tenant.slug)
  } catch (error) {
    results.failed.push({ tenant: tenant.slug, error: error.message })
    
    // Mark tenant for manual intervention
    await prisma.tenant.update({
      where: { id: tenant.id },
      data: { status: 'SUSPENDED' }
    })
  }
}

// Send admin notification if any failures
if (results.failed.length > 0) {
  await sendAdminAlert({
    subject: 'Tenant Migration Failures',
    failures: results.failed
  })
}
```

## 📊 Migration Scripts

### migrate-all-tenants.ts

Migrates all or specific tenant databases.

**Options:**
- `--dry-run` - Show what would be migrated without changes
- `--tenant-id <id>` - Migrate only a specific tenant

**Features:**
- Progress tracking
- Success/failure reporting
- Auto-marks failed tenants as SUSPENDED
- Detailed error logging

### test-tenant-migration.ts

Automated testing suite for migration functionality.

**Tests:**
1. Database creation
2. Schema migration
3. Table verification
4. Data insertion
5. Automatic cleanup

## 🔍 Debugging Tips

### View Migration SQL (Dry Run)
```bash
# See what Prisma would execute
npx prisma db push --schema=prisma/schema-tenant.prisma --help
```

### Check Current Schema State
```typescript
const client = TenantDatabaseManager.getTenantClient(databaseUrl, tenantId)

// List all tables
const tables = await client.$queryRaw`
  SELECT table_name 
  FROM information_schema.tables 
  WHERE table_schema = 'public'
`
console.log('Tables:', tables)

// Check table structure
const columns = await client.$queryRaw`
  SELECT column_name, data_type 
  FROM information_schema.columns 
  WHERE table_name = 'products'
`
console.log('Product columns:', columns)
```

### Verify Prisma Client Generation
```bash
# Check if tenant client exists
ls -la node_modules/.prisma/

# Regenerate if needed
npx prisma generate --schema=prisma/schema-tenant.prisma
```

## 📦 Schema Overview

The `schema-tenant.prisma` defines these tables:

| Table | Purpose | Key Features |
|-------|---------|--------------|
| `stores` | Store locations | Tax rate, active status |
| `categories` | Product categories | Hierarchical (parent/child) |
| `products` | Product catalog | SKU, barcode, inventory tracking |
| `customers` | Customer data | Loyalty points, total spent |
| `orders` | Order records | Status, payment, fulfillment |
| `order_items` | Order line items | Qty, price, discount, tax |
| `payments` | Payment records | Method, status, transaction ID |
| `inventory` | Stock per store | Quantity, last restocked |
| `employees` | Staff info | Role, hourly rate, hired date |

All tables include:
- `id` (cuid primary key)
- `createdAt` and `updatedAt` timestamps
- Proper foreign key constraints
- Performance indexes

## 🚀 Next Steps

1. **Test the migration system:**
   ```bash
   npx tsx scripts/test-tenant-migration.ts
   ```

2. **Create your first tenant:**
   - Use the API endpoint or admin panel
   - Verify tables are created automatically

3. **Make schema changes:**
   - Update `schema-tenant.prisma`
   - Run `migrate-all-tenants.ts`
   - Verify changes in all tenant databases

4. **Monitor in production:**
   - Set up alerts for migration failures
   - Track migration duration metrics
   - Keep backup of tenant databases

## 📚 Additional Resources

- [Prisma Schema Documentation](https://www.prisma.io/docs/concepts/components/prisma-schema)
- [Prisma DB Push](https://www.prisma.io/docs/concepts/components/prisma-migrate/db-push)
- [Multi-tenant Architecture Patterns](https://www.prisma.io/docs/guides/database/multi-tenant-apps)

---

**Need Help?** Check the troubleshooting section in `docs/tenant-migrations.md` or run the test suite for diagnostics.
