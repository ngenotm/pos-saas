# Current Tenant Database Update Guide

## Overview

This guide explains how to update existing tenant databases with the new `variantCombinationId` column in the `purchase_order_items` table.

## What Gets Updated

### Primary Changes
- ✅ Adds `variantCombinationId` column to `purchase_order_items` table
- ✅ Creates foreign key constraint to `product_variant_combinations`
- ✅ Creates index on `variantCombinationId` for query performance

### Additional Migrations (if not already applied)
- ✅ Adds `purchaseOrderItemId` column to `inventory_transactions` table
- ✅ Any other pending schema migrations

## When to Run This Update

Run this update when:
- ✅ After deploying code with new schema changes
- ✅ Before using purchase order variant tracking functionality
- ✅ When setting up a new environment with existing tenant databases
- ❌ NOT needed for new tenant databases (they get the column automatically)

## Update Scripts

### 1. TypeScript Update Script
**File:** `scripts/update-current-tenant-db.ts`

Main update script that:
- Connects to all tenant databases
- Runs `TenantDatabaseManager.migrateTenantDatabase()` for each tenant
- Applies all pending migrations including `variantCombinationId`
- Provides detailed progress and error reporting

### 2. Batch File (Windows)
**File:** `update-current-tenant-db.bat`

Simple double-click execution for Windows users.

### 3. PowerShell Script (Windows)
**File:** `scripts/update-current-tenant-db.ps1`

Alternative PowerShell-based update with detailed output.

## How to Run

### Method 1: Using Batch File (Easiest)

```batch
# Simply double-click the file or run from terminal:
update-current-tenant-db.bat
```

### Method 2: Using TypeScript Directly

```bash
# From project root:
npx tsx scripts/update-current-tenant-db.ts
```

### Method 3: Using PowerShell Script

```powershell
# From project root:
.\scripts\update-current-tenant-db.ps1
```

## What the Update Does

### SQL Executed Per Tenant Database

```sql
-- Add variantCombinationId column if it doesn't exist
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'purchase_order_items' 
      AND column_name = 'variantCombinationId'
  ) THEN
    ALTER TABLE purchase_order_items 
      ADD COLUMN "variantCombinationId" TEXT;
    
    ALTER TABLE purchase_order_items 
      ADD CONSTRAINT "purchase_order_items_variantCombinationId_fkey" 
      FOREIGN KEY ("variantCombinationId") 
      REFERENCES product_variant_combinations(id) 
      ON DELETE SET NULL;
  END IF;
END $$;

-- Create index for performance
CREATE INDEX IF NOT EXISTS 
  "purchase_order_items_variantCombinationId_idx" 
  ON purchase_order_items("variantCombinationId");

-- Also applies purchaseOrderItemId migration if not exists
-- (See TENANT_DB_MIGRATION_GUIDE.md for details)
```

### Safety Features

1. **Idempotent**: Safe to run multiple times
2. **Non-breaking**: Column is nullable, existing data unaffected
3. **Rollback-friendly**: Can drop column without data loss
4. **Index optimization**: Automatically creates performance index
5. **Cascading behavior**: SET NULL on variant deletion (preserves PO history)

## Expected Output

### Successful Update

```
========================================
Current Tenant Database Update Script
========================================

🔍 Finding all tenants...
📦 Found 27 tenant(s)

🔄 Updating tenant: Store 23 (store-23)
🔄 Creating tenant database tables...
🔄 Adding new columns to existing tables...
✅ Column migration completed successfully
✅ Successfully updated: Store 23

🔄 Updating tenant: Store 24 (store-24)
🔄 Creating tenant database tables...
🔄 Adding new columns to existing tables...
✅ Column migration completed successfully
✅ Successfully updated: Store 24

[... more tenants ...]

========================================
Update Summary:
  Total tenants: 27
  ✅ Successful: 27
  ❌ Failed: 0
========================================

🎉 All tenant databases updated successfully!

Changes Applied:
  ✓ Added variantCombinationId to purchase_order_items table
  ✓ Added foreign key constraint to product_variant_combinations
  ✓ Added index on variantCombinationId for performance
  ✓ Added purchaseOrderItemId to inventory_transactions (if not exists)
  ✓ All other pending migrations applied
```

### Failed Update (Example)

```
🔄 Updating tenant: Store 23 (store-23)
❌ Failed to update Store 23: Connection timeout

========================================
Update Summary:
  Total tenants: 27
  ✅ Successful: 26
  ❌ Failed: 1
========================================

⚠️  Some updates failed. Please check the errors above.
```

## Verification

After running the update, verify the changes:

### 1. Check Column Exists

```sql
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'purchase_order_items'
  AND column_name = 'variantCombinationId';
```

Expected result:
```
column_name           | data_type | is_nullable
----------------------|-----------|-------------
variantCombinationId  | text      | YES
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
  AND tc.table_name = 'purchase_order_items'
  AND kcu.column_name = 'variantCombinationId';
```

### 3. Check Index Exists

```sql
SELECT indexname, indexdef
FROM pg_indexes
WHERE tablename = 'purchase_order_items'
  AND indexname = 'purchase_order_items_variantCombinationId_idx';
```

### 4. Test in Application

1. Navigate to purchase orders page
2. Create a new purchase order with variant products
3. Select specific variants (e.g., T-Shirt Small Red)
4. Save and verify `variantCombinationId` is populated
5. Check receive functionality works with variants

## Troubleshooting

### Issue: "Cannot find module 'tsx'"

**Solution:**
```bash
npm install -g tsx
# or
npm install --save-dev tsx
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

### Issue: Update hangs

**Causes:**
- Large database with many records
- Network timeout
- Database locked by another process

**Solution:**
1. Increase connection timeout
2. Run during off-peak hours
3. Check for long-running transactions
4. Close other database connections

### Issue: Permission denied

**Causes:**
- Database user lacks ALTER TABLE permission

**Solution:**
```sql
-- Grant necessary permissions to database user
GRANT ALTER ON TABLE purchase_order_items TO [db_user];
GRANT REFERENCES ON TABLE product_variant_combinations TO [db_user];
```

### Issue: Foreign key constraint fails

**Causes:**
- `product_variant_combinations` table doesn't exist
- Missing migrations

**Solution:**
```bash
# Run the full migration first
npx tsx scripts/migrate-tenant-databases.ts
```

## Rollback

If you need to rollback the update:

### Remove variantCombinationId Column

```sql
-- Drop the foreign key constraint first
ALTER TABLE purchase_order_items 
  DROP CONSTRAINT IF EXISTS "purchase_order_items_variantCombinationId_fkey";

-- Drop the index
DROP INDEX IF EXISTS "purchase_order_items_variantCombinationId_idx";

-- Drop the column
ALTER TABLE purchase_order_items 
  DROP COLUMN IF EXISTS "variantCombinationId";
```

### Rollback Script

Create a file `scripts/rollback-variant-column.ts`:

```typescript
import './load-env'
import mainPrisma from '../lib/prisma-main'
import { Pool } from 'pg'

async function rollbackVariantColumn() {
  const tenants = await mainPrisma.tenant.findMany({
    select: { id: true, name: true, databaseUrl: true }
  })

  for (const tenant of tenants) {
    const pool = new Pool({ connectionString: tenant.databaseUrl })
    
    try {
      await pool.query(`
        ALTER TABLE purchase_order_items 
          DROP CONSTRAINT IF EXISTS "purchase_order_items_variantCombinationId_fkey"
      `)
      
      await pool.query(`
        DROP INDEX IF EXISTS "purchase_order_items_variantCombinationId_idx"
      `)
      
      await pool.query(`
        ALTER TABLE purchase_order_items 
          DROP COLUMN IF EXISTS "variantCombinationId"
      `)
      
      console.log(`✅ Rolled back: ${tenant.name}`)
    } catch (error) {
      console.error(`❌ Failed: ${tenant.name}`, error)
    } finally {
      await pool.end()
    }
  }
  
  await mainPrisma.$disconnect()
}

rollbackVariantColumn()
```

## Best Practices

1. **Backup First**: Always backup databases before migration
2. **Test Environment**: Run update in test environment first
3. **Off-Peak Hours**: Run during low-traffic periods
4. **Monitor Logs**: Watch application logs during update
5. **Verify Data**: Check a few records after update
6. **Document**: Keep notes of any issues encountered

## Comparison with Other Migration Scripts

### vs. `migrate-tenant-databases.ts`
- **Same Pattern**: Uses identical structure and approach
- **Same Method**: Calls `TenantDatabaseManager.migrateTenantDatabase()`
- **Different Purpose**: This is specifically documented for current update
- **Same Safety**: Both are idempotent and safe to run multiple times

### vs. `migrate-tenant-db.ts`
- **Different Focus**: That script focuses on `purchaseOrderItemId`
- **This Script**: Focuses on `variantCombinationId` update
- **Both Apply All**: Both scripts apply ALL pending migrations
- **Use Either**: You can use either script - they do the same thing!

## Integration with Development Workflow

### During Development
```bash
# 1. Update schema
# Edit prisma/schema-tenant.prisma

# 2. Update database manager
# Edit lib/tenant-database-manager.ts

# 3. Regenerate Prisma client
npx prisma generate --schema prisma/schema-tenant.prisma

# 4. Test locally
npx tsx scripts/update-current-tenant-db.ts
```

### During Deployment
```bash
# 1. Deploy code
git push

# 2. SSH to server
ssh user@server

# 3. Pull latest code
git pull

# 4. Update databases
npx tsx scripts/update-current-tenant-db.ts

# 5. Restart application
pm2 restart app
```

## Related Documentation

- **PO_VARIANT_COMBINATION_ADDITION.md** - Details on variantCombinationId addition
- **TENANT_DB_MIGRATION_GUIDE.md** - General migration guide
- **TENANT_DB_MANAGER_UPDATE.md** - Database manager changes
- **PO_ITEM_INVENTORY_TRANSACTION_RELATION.md** - Related relationship docs

## Support

If you encounter issues:

1. Check the troubleshooting section above
2. Review database logs for detailed errors
3. Verify database permissions
4. Check network connectivity
5. Ensure all prerequisites are met (Node.js, database access)

## Next Steps After Update

1. ✅ Verify column exists in all tenant databases
2. ✅ Test purchase order creation with variants
3. ✅ Test purchase order receiving with variants
4. ✅ Verify inventory transactions link correctly
5. ✅ Test convert-to-bill with variant items
6. ✅ Check reporting/queries work with new field
7. ✅ Update any custom queries that reference purchase_order_items

---

**Last Updated:** December 7, 2025  
**Script Version:** 1.0.0  
**Compatibility:** POS SaaS v1.0.1+
