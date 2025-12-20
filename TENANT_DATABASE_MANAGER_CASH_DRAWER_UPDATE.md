# Tenant Database Manager Update - Cash Drawer Session Integration

## Date: December 20, 2025

## Overview
Updated `tenant-database-manager.ts` to include the `cashDrawerSessionId` field in the orders table, matching the schema changes made in `schema-tenant.prisma`.

## Changes Made

### 1. Orders Table - Added Column

**Location**: Line ~898 in `tenant-database-manager.ts`

Added `cashDrawerSessionId` field to the orders table CREATE statement:

```sql
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  "storeId" TEXT NOT NULL,
  "customerId" TEXT,
  "employeeId" TEXT,
  "posDeviceId" TEXT,
  "cashDrawerSessionId" TEXT,  -- NEW FIELD
  "orderNumber" TEXT UNIQUE NOT NULL,
  -- ... rest of fields
)
```

**Field Details**:
- **Column Name**: `cashDrawerSessionId`
- **Data Type**: `TEXT`
- **Nullable**: `YES` (optional field)
- **Purpose**: Links orders to specific cash drawer sessions for tracking and reconciliation

### 2. Orders Table - Added Index

**Location**: Line ~951 in `tenant-database-manager.ts`

Added index for the new `cashDrawerSessionId` field for query performance:

```sql
CREATE INDEX IF NOT EXISTS "orders_cashDrawerSessionId_idx" 
ON orders("cashDrawerSessionId")
```

**Index Purpose**:
- Improves query performance when filtering orders by cash drawer session
- Speeds up joins between orders and cash_drawer_sessions tables
- Essential for session-based reporting and reconciliation queries

### 3. Foreign Key Constraint

**Location**: Line ~3798 in `tenant-database-manager.ts`

Added foreign key constraint from orders to cash_drawer_sessions:

```sql
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'orders_cashDrawerSessionId_fkey'
  ) THEN
    ALTER TABLE orders 
    ADD CONSTRAINT "orders_cashDrawerSessionId_fkey" 
    FOREIGN KEY ("cashDrawerSessionId") 
    REFERENCES cash_drawer_sessions(id) 
    ON DELETE SET NULL;
  END IF;
END $$;
```

**Key Details**:
- **Constraint Name**: `orders_cashDrawerSessionId_fkey`
- **References**: `cash_drawer_sessions(id)`
- **On Delete**: `SET NULL` - If a cash drawer session is deleted, orders are preserved with null session reference
- **Placement**: Added after `cash_drawer_sessions` table creation (line 3798) since the referenced table must exist first
- **Conditional Logic**: Uses `DO $$ ... END $$` block to avoid errors if constraint already exists

## Why This Order?

The changes follow the dependency order required by PostgreSQL:

1. **Orders table creation** (line ~893)
   - Column `cashDrawerSessionId` added but WITHOUT foreign key constraint
   - Cannot add constraint yet because `cash_drawer_sessions` table doesn't exist

2. **Orders indexes** (line ~933-958)
   - Index for `cashDrawerSessionId` added for performance

3. **Cash Drawer Sessions table creation** (line ~3748)
   - Creates the `cash_drawer_sessions` table with all fields and indexes

4. **Foreign Key Addition** (line ~3798) - **NEW**
   - NOW we can add the foreign key constraint from orders to cash_drawer_sessions
   - Uses ALTER TABLE because table already exists
   - Must be after cash_drawer_sessions creation

## Migration Compatibility

### For Existing Databases
The changes are backwards compatible:
- New column is nullable (won't break existing records)
- Conditional constraint creation prevents errors on re-run
- Index creation uses `IF NOT EXISTS` clause

### For New Databases
The complete schema will be created in the correct order:
1. Orders table with `cashDrawerSessionId` column (no FK yet)
2. Cash drawer sessions table
3. Foreign key constraint added via ALTER TABLE

## Testing Checklist

- [x] TypeScript compilation passes (no errors)
- [ ] Database migration runs successfully on new database
- [ ] Database update runs successfully on existing database
- [ ] Orders can be created with null `cashDrawerSessionId`
- [ ] Orders can be linked to existing cash drawer sessions
- [ ] Foreign key constraint prevents invalid session IDs
- [ ] ON DELETE SET NULL works correctly when session is deleted
- [ ] Index improves query performance on filtered queries

## SQL Commands for Verification

### Check if column exists:
```sql
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'orders' 
  AND column_name = 'cashDrawerSessionId';
```

### Check if index exists:
```sql
SELECT indexname, indexdef
FROM pg_indexes
WHERE tablename = 'orders' 
  AND indexname = 'orders_cashDrawerSessionId_idx';
```

### Check if foreign key exists:
```sql
SELECT conname, contype, confupdtype, confdeltype
FROM pg_constraint
WHERE conname = 'orders_cashDrawerSessionId_fkey';
```

### Test foreign key constraint:
```sql
-- Should work (NULL is allowed)
INSERT INTO orders (..., "cashDrawerSessionId", ...) 
VALUES (..., NULL, ...);

-- Should work (if session exists)
INSERT INTO orders (..., "cashDrawerSessionId", ...) 
VALUES (..., 'valid_session_id', ...);

-- Should fail (invalid session ID)
INSERT INTO orders (..., "cashDrawerSessionId", ...) 
VALUES (..., 'invalid_session_id', ...);
-- Error: violates foreign key constraint
```

## Related Files

1. **Schema Definition**: `prisma/schema-tenant.prisma`
   - Defines the Prisma model with `cashDrawerSessionId` field
   - Generated migration: `add_cash_drawer_session_to_orders`

2. **Database Manager**: `lib/tenant-database-manager.ts` (THIS FILE)
   - Implements the SQL DDL statements
   - Handles table creation and constraints

3. **UI Components**:
   - `app/dashboard/orders/page.tsx` - Shows session in orders list
   - `app/dashboard/orders/[id]/page.tsx` - Shows session in order details

4. **Documentation**: `CASH_DRAWER_ORDER_INTEGRATION.md`
   - Complete feature documentation

## Benefits of This Update

### 1. Data Integrity
- Foreign key ensures orders can only reference valid cash drawer sessions
- ON DELETE SET NULL preserves order history even if session is deleted
- NULL values allowed for flexibility (orders without sessions)

### 2. Performance
- Index on `cashDrawerSessionId` speeds up:
  - Session-based order queries
  - Cash reconciliation reports
  - Joins between orders and sessions

### 3. Auditability
- Complete traceability from order to cash drawer session
- Helps identify which shift/employee handled each transaction
- Essential for cash variance investigations

### 4. Consistency
- Schema matches between Prisma definition and database manager
- Same constraints and indexes in both systems
- Reduces chance of drift between environments

## Future Considerations

### Potential Enhancements
1. **Add CHECK constraint**: Ensure cash orders have a session
   ```sql
   ALTER TABLE orders ADD CONSTRAINT orders_cash_requires_session
   CHECK (
     "cashDrawerSessionId" IS NOT NULL 
     OR NOT EXISTS (
       SELECT 1 FROM payments 
       WHERE "orderId" = orders.id 
       AND "isCash" = true
     )
   );
   ```

2. **Add trigger**: Auto-link orders to active session based on POS device
   ```sql
   CREATE TRIGGER auto_link_cash_drawer_session
   BEFORE INSERT ON orders
   FOR EACH ROW
   EXECUTE FUNCTION link_to_active_session();
   ```

3. **Session totals update**: Trigger to update session totals when orders change
   ```sql
   CREATE TRIGGER update_session_totals
   AFTER INSERT OR UPDATE OR DELETE ON orders
   FOR EACH ROW
   EXECUTE FUNCTION recalculate_session_totals();
   ```

## Deployment Notes

### Pre-Deployment
1. Test on development database first
2. Backup production database
3. Verify all related code changes are deployed together

### Deployment Steps
1. Deploy code changes (schema, manager, UI)
2. Run Prisma migrations: `npx prisma migrate deploy`
3. Verify foreign key constraint exists
4. Test order creation with and without sessions

### Rollback Plan
If issues occur:
1. Remove foreign key: `ALTER TABLE orders DROP CONSTRAINT "orders_cashDrawerSessionId_fkey"`
2. Remove index: `DROP INDEX IF EXISTS "orders_cashDrawerSessionId_idx"`
3. Remove column: `ALTER TABLE orders DROP COLUMN "cashDrawerSessionId"`
4. Revert code changes

## Validation Complete ✅

- [x] Schema updated in `schema-tenant.prisma`
- [x] Database manager updated in `tenant-database-manager.ts`
- [x] Column added to orders table
- [x] Index created for performance
- [x] Foreign key constraint added
- [x] No TypeScript errors
- [x] Documentation created

---

**Author**: AI Assistant  
**Date**: December 20, 2025  
**Related PR**: Cash Drawer Session Integration
