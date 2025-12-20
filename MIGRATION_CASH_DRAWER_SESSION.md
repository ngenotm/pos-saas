# Cash Drawer Session to Orders Migration

## Overview

This migration adds support for linking orders to cash drawer sessions. This enables better cash reconciliation, tracking, and auditing by associating each order with the cash drawer session during which it was created.

## What This Migration Does

The migration script will update **all tenant databases** to:

1. **Add Column**: Add `cashDrawerSessionId` column to the `orders` table
   - Type: `TEXT`
   - Nullable: `YES`
   - Purpose: Store reference to cash drawer session

2. **Create Index**: Add database index for performance
   - Index name: `orders_cashDrawerSessionId_idx`
   - Improves query performance for session-based filtering

3. **Add Foreign Key**: Create foreign key constraint
   - Constraint: `orders_cashDrawerSessionId_fkey`
   - References: `cash_drawer_sessions(id)`
   - On Delete: `SET NULL` (preserves orders if session is deleted)

## Prerequisites

Before running the migration:

- ✅ Node.js installed
- ✅ npm packages installed (`npm install`)
- ✅ Database connection configured
- ✅ Backup of production database (recommended)
- ✅ All tenants have `cash_drawer_sessions` table

## How to Run

### Option 1: PowerShell (Windows)

```powershell
.\add-cash-drawer-session-to-orders.ps1
```

### Option 2: Batch File (Windows)

```cmd
add-cash-drawer-session-to-orders.bat
```

### Option 3: Direct TypeScript Execution

```bash
npx tsx scripts/add-cash-drawer-session-to-orders.ts
```

### Option 4: Using npm script (if configured)

```bash
npm run migrate:cash-drawer-session
```

## What to Expect

The script will:

1. **Connect** to the main database
2. **List** all tenants found
3. **Process** each tenant database:
   - Add the column (if not exists)
   - Create the index (if not exists)
   - Add the foreign key constraint (if not exists)
   - Verify all changes were successful
4. **Display** a summary with success/failure counts

### Example Output

```
🚀 Starting Cash Drawer Session Migration for Tenant Databases

======================================================================

📋 Found 3 tenant(s) to migrate:

   1. Store A (tenant-123)
   2. Store B (tenant-456)
   3. Store C (tenant-789)

======================================================================

📦 Migrating tenant: tenant-123
  ➜ Adding cashDrawerSessionId column...
  ✓ Column added/verified
  ➜ Creating index on cashDrawerSessionId...
  ✓ Index created/verified
  ➜ Adding foreign key constraint...
  ✓ Foreign key constraint added/verified
  ➜ Verifying migration...
  ✅ Migration completed successfully!
     - Column: cashDrawerSessionId (text)
     - Index: orders_cashDrawerSessionId_idx
     - Foreign Key: orders_cashDrawerSessionId_fkey

[... continues for each tenant ...]

======================================================================

📊 Migration Summary:
   ✅ Successful: 3
   ❌ Failed: 0
   📦 Total: 3

======================================================================

✨ Migration process completed!
```

## Safety Features

The migration script is **idempotent** and safe to run multiple times:

- ✅ Checks if column exists before adding
- ✅ Checks if index exists before creating
- ✅ Checks if foreign key exists before adding
- ✅ Won't fail if already migrated
- ✅ Uses transactions where applicable
- ✅ Provides detailed error messages

## Verification

After running the migration, verify the changes:

### 1. Check Column Exists

```sql
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'orders' 
  AND column_name = 'cashDrawerSessionId';
```

Expected result:
```
column_name          | data_type | is_nullable
---------------------|-----------|------------
cashDrawerSessionId  | text      | YES
```

### 2. Check Index Exists

```sql
SELECT indexname, indexdef
FROM pg_indexes
WHERE tablename = 'orders' 
  AND indexname = 'orders_cashDrawerSessionId_idx';
```

Expected result:
```
indexname                       | indexdef
--------------------------------|------------------------------------------
orders_cashDrawerSessionId_idx  | CREATE INDEX ... ON orders USING ...
```

### 3. Check Foreign Key Exists

```sql
SELECT conname, confupdtype, confdeltype
FROM pg_constraint
WHERE conname = 'orders_cashDrawerSessionId_fkey';
```

Expected result:
```
conname                         | confupdtype | confdeltype
--------------------------------|-------------|------------
orders_cashDrawerSessionId_fkey | a           | n
```
(confdeltype 'n' = SET NULL on delete)

### 4. Test Foreign Key Constraint

```sql
-- Should succeed (NULL is allowed)
UPDATE orders SET "cashDrawerSessionId" = NULL WHERE id = 'test-order-id';

-- Should succeed (if session exists)
UPDATE orders 
SET "cashDrawerSessionId" = 'valid-session-id' 
WHERE id = 'test-order-id';

-- Should fail (invalid session ID)
UPDATE orders 
SET "cashDrawerSessionId" = 'invalid-session-id' 
WHERE id = 'test-order-id';
-- Error: violates foreign key constraint
```

## Rollback Procedure

If you need to rollback the migration:

### Step 1: Remove Foreign Key

```sql
ALTER TABLE orders 
DROP CONSTRAINT IF EXISTS "orders_cashDrawerSessionId_fkey";
```

### Step 2: Remove Index

```sql
DROP INDEX IF EXISTS "orders_cashDrawerSessionId_idx";
```

### Step 3: Remove Column

```sql
ALTER TABLE orders 
DROP COLUMN IF EXISTS "cashDrawerSessionId";
```

**Note**: You'll need to run these commands on each tenant database.

## Troubleshooting

### Error: "relation 'cash_drawer_sessions' does not exist"

**Problem**: The tenant database doesn't have the cash_drawer_sessions table yet.

**Solution**: 
1. Run the full database sync script first
2. Or create cash_drawer_sessions table manually
3. Then retry this migration

### Error: "column 'cashDrawerSessionId' already exists"

**Problem**: Migration was already run on this tenant.

**Solution**: This is not an error - the script will skip and continue. The migration is idempotent.

### Error: "connection refused" or "timeout"

**Problem**: Cannot connect to tenant database.

**Solution**:
1. Check database URL is correct
2. Verify database server is running
3. Check network/firewall settings
4. Verify credentials are valid

### Error: "permission denied"

**Problem**: Database user lacks ALTER TABLE permissions.

**Solution**:
1. Grant necessary permissions to the database user
2. Or run migration as a superuser

```sql
GRANT ALTER ON TABLE orders TO your_database_user;
```

## Post-Migration Steps

After successful migration:

### 1. Update Application Code

Ensure your application code includes cash drawer session when creating orders:

```typescript
const order = await prisma.order.create({
  data: {
    // ... other fields
    cashDrawerSessionId: activeSessionId, // Link to active session
  }
})
```

### 2. Update POS Integration

Configure POS devices to:
- Track active cash drawer session
- Automatically link orders to current session
- Validate session is open before processing orders

### 3. Test Order Creation

1. Create order without cash drawer session (should work - NULL allowed)
2. Create order with valid cash drawer session (should work)
3. Try to link order to non-existent session (should fail with FK error)

### 4. Monitor Performance

The new index should improve query performance for:
- Session-based order filtering
- Cash reconciliation reports
- Joins between orders and sessions

Monitor slow query logs to ensure expected performance improvements.

## Files Modified

- `scripts/add-cash-drawer-session-to-orders.ts` - Migration script (TypeScript)
- `add-cash-drawer-session-to-orders.ps1` - PowerShell wrapper
- `add-cash-drawer-session-to-orders.bat` - Batch file wrapper
- `MIGRATION_CASH_DRAWER_SESSION.md` - This documentation

## Related Documentation

- `CASH_DRAWER_ORDER_INTEGRATION.md` - Feature documentation
- `TENANT_DATABASE_MANAGER_CASH_DRAWER_UPDATE.md` - Schema manager updates
- `prisma/migrations/*_add_cash_drawer_session_to_orders/` - Prisma migration files

## Support

If you encounter issues:

1. Check the error message and consult Troubleshooting section
2. Verify prerequisites are met
3. Review tenant database logs
4. Check database connectivity
5. Contact database administrator if permissions issues

## Version History

- **v1.0.0** (2025-12-20): Initial release
  - Add cashDrawerSessionId column
  - Add index for performance
  - Add foreign key constraint

---

**Last Updated**: December 20, 2025  
**Author**: Development Team  
**Status**: Ready for Production
