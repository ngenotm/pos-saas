# Tenant Database Migration Guide

## Overview

This guide explains how to migrate existing tenant databases to add the new `purchaseOrderItemId` column to the `inventory_transactions` table.

## Migration Scripts

### 1. TypeScript Migration Script
**File:** `scripts/migrate-tenant-db.ts`

This is the main migration script that:
- Uses existing `TenantDatabaseManager.migrateTenantDatabase()` static method
- Connects to all tenant databases via `databaseUrl`
- Runs all pending migrations including the new `purchaseOrderItemId` column
- Adds foreign key constraint to `purchase_order_items`
- Creates index for query performance
- Is idempotent (safe to run multiple times)

**Important:** This script uses the existing migration infrastructure from `lib/tenant-database-manager.ts`, which already includes the purchaseOrderItemId migration at lines 913-932.

### 2. Batch File (Windows)
**File:** `migrate-tenant-db.bat`

Simple double-click execution for Windows users.

### 3. PowerShell Script (Windows)
**File:** `scripts/migrate-tenant-db.ps1`

Alternative PowerShell-based migration with detailed output.

## When to Run Migration

Run the migration when:
- ✅ After deploying code with new schema changes
- ✅ Before using purchase order receive functionality with inventory tracking
- ✅ When setting up a new environment with existing tenant databases
- ❌ NOT needed for new tenant databases (they get the column automatically)

## How to Run

### Method 1: Using Batch File (Easiest)

```batch
# Simply double-click the file or run from terminal:
migrate-tenant-db.bat
```

### Method 2: Using ts-node Directly

```bash
# From project root:
npx ts-node scripts/migrate-tenant-db.ts
```

### Method 3: Using PowerShell Script

```powershell
# From project root:
.\scripts\migrate-tenant-db.ps1
```

## What the Migration Does

### SQL Executed Per Tenant Database

```sql
-- Add column if it doesn't exist
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'inventory_transactions' 
      AND column_name = 'purchaseOrderItemId'
  ) THEN
    ALTER TABLE inventory_transactions 
      ADD COLUMN "purchaseOrderItemId" TEXT;
    
    ALTER TABLE inventory_transactions 
      ADD CONSTRAINT "inventory_transactions_purchaseOrderItemId_fkey" 
      FOREIGN KEY ("purchaseOrderItemId") 
      REFERENCES purchase_order_items(id) 
      ON DELETE SET NULL;
  END IF;
END $$;

-- Create index for performance
CREATE INDEX IF NOT EXISTS 
  "inventory_transactions_purchaseOrderItemId_idx" 
  ON inventory_transactions("purchaseOrderItemId");
```

### Safety Features

1. **Idempotent**: Safe to run multiple times
2. **Non-breaking**: Column is nullable, existing data unaffected
3. **Rollback-friendly**: Can drop column without data loss
4. **Index optimization**: Automatically creates performance index

## Expected Output

### Successful Migration

```
========================================
Tenant Database Migration Script
========================================

📦 Fetching all tenant databases...
Found 3 tenant database(s)

🔄 Migrating tenant: ABC Company (ID: abc-123)
  🔄 Running migration SQL...
  ✅ Migration completed

🔄 Migrating tenant: XYZ Corp (ID: xyz-456)
  🔄 Running migration SQL...
  ✅ Migration completed

🔄 Migrating tenant: DEF Ltd (ID: def-789)
  🔄 Running migration SQL...
  ✅ Migration completed

========================================
Migration Summary:
  Total tenants: 3
  ✅ Successful: 3
  ❌ Failed: 0
========================================

🎉 All tenant databases migrated successfully!
```

### Failed Migration (Example)

```
🔄 Migrating tenant: ABC Company (ID: abc-123)
  🔄 Running migration SQL...
❌ Failed to migrate ABC Company: Connection timeout

========================================
Migration Summary:
  Total tenants: 3
  ✅ Successful: 2
  ❌ Failed: 1
========================================

⚠️  Some migrations failed. Please check the errors above.
```

## Verification

After running the migration, verify the changes:

### 1. Check Column Exists

```sql
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'inventory_transactions'
  AND column_name = 'purchaseOrderItemId';
```

Expected result:
```
column_name          | data_type | is_nullable
---------------------|-----------|-------------
purchaseOrderItemId  | text      | YES
```

### 2. Check Foreign Key Constraint

```sql
SELECT
  tc.constraint_name,
  tc.table_name,
  kcu.column_name,
  ccu.table_name AS foreign_table_name,
  ccu.column_name AS foreign_column_name
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
  ON tc.constraint_name = kcu.constraint_name
JOIN information_schema.constraint_column_usage AS ccu
  ON ccu.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY'
  AND tc.table_name = 'inventory_transactions'
  AND kcu.column_name = 'purchaseOrderItemId';
```

### 3. Check Index Exists

```sql
SELECT indexname, indexdef
FROM pg_indexes
WHERE tablename = 'inventory_transactions'
  AND indexname = 'inventory_transactions_purchaseOrderItemId_idx';
```

### 4. Test in Application

1. Navigate to purchase orders page
2. Create and receive a purchase order
3. Check that inventory transaction is created
4. Verify `purchaseOrderItemId` is populated
5. Check inventory transactions list shows PO link

## Troubleshooting

### Issue: "Cannot find module 'pg'"

**Solution:**
```bash
npm install pg
# or
npm install --save-dev @types/node
```

### Issue: "Connection refused"

**Causes:**
- Database server not running
- Incorrect connection credentials
- Firewall blocking connection

**Solution:**
1. Verify database server is running
2. Check tenant database credentials in main database
3. Test connection manually:
   ```bash
   psql -h [host] -p [port] -U [user] -d [database]
   ```

### Issue: Migration hangs

**Causes:**
- Large database with many records
- Network timeout
- Database locked

**Solution:**
1. Increase connection timeout
2. Run during off-peak hours
3. Check for long-running transactions

### Issue: Permission denied

**Causes:**
- Database user lacks ALTER TABLE permission

**Solution:**
```sql
-- Grant necessary permissions to database user
GRANT ALTER ON TABLE inventory_transactions TO [db_user];
```

## Rollback

If you need to rollback the migration:

### Remove Column

```sql
-- Drop the foreign key constraint first
ALTER TABLE inventory_transactions 
  DROP CONSTRAINT IF EXISTS "inventory_transactions_purchaseOrderItemId_fkey";

-- Drop the index
DROP INDEX IF EXISTS "inventory_transactions_purchaseOrderItemId_idx";

-- Drop the column
ALTER TABLE inventory_transactions 
  DROP COLUMN IF EXISTS "purchaseOrderItemId";
```

### Rollback Script

Create a file `scripts/rollback-tenant-db.ts`:

```typescript
await pool.query(`
  ALTER TABLE inventory_transactions 
    DROP CONSTRAINT IF EXISTS "inventory_transactions_purchaseOrderItemId_fkey"
`);

await pool.query(`
  DROP INDEX IF EXISTS "inventory_transactions_purchaseOrderItemId_idx"
`);

await pool.query(`
  ALTER TABLE inventory_transactions 
    DROP COLUMN IF EXISTS "purchaseOrderItemId"
`);
```

## Best Practices

1. **Backup First**: Always backup databases before migration
2. **Test Environment**: Run migration in test environment first
3. **Off-Peak Hours**: Run during low-traffic periods
4. **Monitor Logs**: Watch application logs during migration
5. **Verify Data**: Check a few records after migration
6. **Document**: Keep notes of any issues encountered

## Integration with Deployment

### Automatic Migration on Tenant Creation

New tenant databases automatically include the column via `tenant-database-manager.ts`:

```typescript
// In createTenantSchema() method
CREATE TABLE inventory_transactions (
  -- ... other columns
  "purchaseOrderItemId" TEXT,
  -- ... constraints
  CONSTRAINT "inventory_transactions_purchaseOrderItemId_fkey"
    FOREIGN KEY ("purchaseOrderItemId")
    REFERENCES purchase_order_items(id)
    ON DELETE SET NULL
)
```

### Manual Migration for Existing Tenants

Use the scripts in this guide to migrate existing tenant databases.

## Related Documentation

- **TENANT_DB_MANAGER_UPDATE.md** - Details on database manager changes
- **PO_ITEM_INVENTORY_TRANSACTION_RELATION.md** - Relationship documentation
- **INVOICE_MIGRATION_GUIDE.md** - Similar migration example

## Support

If you encounter issues:

1. Check the troubleshooting section above
2. Review database logs for detailed errors
3. Verify database permissions
4. Check network connectivity
5. Ensure all prerequisites are met (Node.js, database access)

## Next Steps After Migration

1. ✅ Update receive API to populate `purchaseOrderItemId`
2. ✅ Test purchase order receive flow end-to-end
3. ✅ Verify inventory transactions show PO links
4. ✅ Check reporting/queries work with new field
5. ✅ Update any custom queries that reference inventory_transactions

---

**Last Updated:** December 7, 2025
**Script Version:** 1.0.0
**Compatibility:** POS SaaS v1.0.1+
