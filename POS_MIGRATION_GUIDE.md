# POS System Database Migration Guide

## Overview
This guide explains how to migrate existing tenant databases to support the new POS system features.

## What Gets Migrated

### 1. Employee Table Updates
**New Fields:**
- `pin` - Hashed 4-6 digit PIN for POS login
- `pinSalt` - Salt for PIN hashing
- `pinAttempts` - Failed login attempts counter (default: 0)
- `pinLockedUntil` - Account lockout timestamp

**New Permission Fields:**
- `canProcessRefunds` - Allow processing refunds (default: false)
- `canApplyDiscounts` - Allow applying discounts (default: true)
- `canOpenCashDrawer` - Allow opening cash drawer (default: true)
- `canVoidOrders` - Allow voiding orders (default: false)
- `canAccessReports` - Allow accessing reports (default: false)
- `maxDiscountPercent` - Maximum discount percentage allowed

### 2. New Tables Created

#### PosDevice Table
Stores POS device information and configuration.

**Key Fields:**
- Device identification (id, deviceName, deviceCode, deviceType)
- Network info (macAddress, ipAddress)
- Authentication (apiKey, apiKeyHash)
- 40+ configuration fields for:
  - Discount settings
  - Receipt settings
  - Display preferences
  - Payment options
  - Tax settings
  - Hardware configuration
- Status tracking (isOnline, lastSyncAt, lastHeartbeatAt)

#### EmployeeSession Table
Tracks employee login sessions on POS devices.

**Key Fields:**
- Session identification (id, token)
- Employee and device references
- Session times (startedAt, endedAt, lastActivityAt)
- Status (isActive)
- Context (ipAddress, userAgent)

#### PosSyncQueue Table
Manages offline sync operations.

**Key Fields:**
- Sync operation details (syncType, entityType, operation)
- Entity reference (entityId)
- Data payload (data as JSON text)
- Status tracking (status, attempts, error)
- Timestamps (createdAt, processedAt, lastAttemptAt)

### 3. Order Table Update
**New Field:**
- `posDeviceId` - Reference to POS device that created the order

## Migration Scripts

### Files Created
1. **`scripts/migrate-pos-system.ts`** - TypeScript migration script
2. **`migrate-pos-system.ps1`** - PowerShell wrapper script

## How to Run Migration

### Option 1: Using PowerShell Script (Recommended)
```powershell
# From project root directory
.\migrate-pos-system.ps1
```

This will:
1. Check if `tsx` is installed (installs if needed)
2. Run the TypeScript migration script
3. Display progress and results

### Option 2: Using tsx Directly
```powershell
# Install tsx globally if not already installed
npm install -g tsx

# Run migration
tsx scripts/migrate-pos-system.ts
```

### Option 3: Using npm script
Add to `package.json`:
```json
{
  "scripts": {
    "migrate:pos": "tsx scripts/migrate-pos-system.ts"
  }
}
```

Then run:
```powershell
npm run migrate:pos
```

## What the Migration Does

### For Each Tenant Database:

1. **Connects** to tenant database using stored connection URL
2. **Executes SQL migrations** in order:
   - Add Employee PIN fields
   - Add Employee POS permissions
   - Create PosDevice table with indexes
   - Create EmployeeSession table with indexes
   - Create PosSyncQueue table with indexes
   - Add posDeviceId to Order table
   - Set pinAttempts to NOT NULL

3. **Handles errors gracefully:**
   - Skips already existing columns/tables
   - Logs all operations
   - Continues with next tenant on error

4. **Reports results:**
   - Shows progress for each tenant
   - Lists all changes made
   - Provides summary at the end

## Migration Output Example

```
🚀 Starting POS System Migration for All Tenants

============================================================

Found 3 tenant(s) to migrate:

🔄 Migrating tenant: Acme Corp (tenant_abc123)
  ➜ Add Employee PIN fields...
    ✓ Done
  ➜ Add Employee POS permissions...
    ✓ Done
  ➜ Create PosDevice table...
    ✓ Done
  ➜ Create EmployeeSession table...
    ✓ Done
  ➜ Create PosSyncQueue table...
    ✓ Done
  ➜ Add posDeviceId to Order table...
    ✓ Done
  ➜ Set pinAttempts NOT NULL...
    ✓ Done
✅ Migration completed for Acme Corp

🔄 Migrating tenant: Widget Inc (tenant_def456)
  ➜ Add Employee PIN fields...
    ⊘ Already exists, skipping
  ➜ Add Employee POS permissions...
    ✓ Done
  ...
✅ Migration completed for Widget Inc

============================================================

📊 Migration Summary:

✅ Successful: 3
❌ Failed: 0
📊 Total: 3

============================================================

✨ Migration process completed!
```

## Safety Features

### 1. Non-Destructive
- Uses `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`
- Uses `CREATE TABLE IF NOT EXISTS`
- No data deletion
- No column removal

### 2. Error Handling
- Catches and logs all errors
- Continues with other tenants on failure
- Provides detailed error messages
- Returns summary of successes and failures

### 3. Idempotent
- Safe to run multiple times
- Skips already migrated items
- No duplicate columns or tables

## Post-Migration Steps

### 1. Verify Migration
Check that all tables and columns were created:

```sql
-- Check Employee table
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'employees' 
  AND column_name IN ('pin', 'pinSalt', 'canProcessRefunds');

-- Check new tables exist
SELECT table_name 
FROM information_schema.tables 
WHERE table_name IN ('pos_devices', 'employee_sessions', 'pos_sync_queue');
```

### 2. Regenerate Prisma Client
After migration, regenerate the Prisma client:

```powershell
npx prisma generate --schema=./prisma/schema-tenant.prisma
```

### 3. Test API Endpoints
Test the POS API endpoints to ensure everything works:

```powershell
# Test device registration
curl -X POST "http://localhost:3000/api/pos/v1/devices/register" `
  -H "Authorization: Bearer YOUR_JWT_TOKEN" `
  -H "Content-Type: application/json" `
  -d '{"tenantId":"...","storeId":"...","deviceName":"Register 1",...}'
```

### 4. Set Employee PINs
Create PINs for employees who will use POS:

```typescript
import { hashPin, generatePinSalt } from '@/lib/pos-auth'

const salt = generatePinSalt()
const hashedPin = await hashPin('1234', salt)

await tenantDb.employee.update({
  where: { id: employeeId },
  data: {
    pin: hashedPin,
    pinSalt: salt,
    canOpenCashDrawer: true,
    canApplyDiscounts: true,
  },
})
```

## Rollback (If Needed)

If you need to rollback the migration:

```sql
-- Remove new tables
DROP TABLE IF EXISTS "pos_sync_queue";
DROP TABLE IF EXISTS "employee_sessions";
DROP TABLE IF EXISTS "pos_devices";

-- Remove new columns from employees
ALTER TABLE "employees" 
  DROP COLUMN IF EXISTS "pin",
  DROP COLUMN IF EXISTS "pinSalt",
  DROP COLUMN IF EXISTS "pinAttempts",
  DROP COLUMN IF EXISTS "pinLockedUntil",
  DROP COLUMN IF EXISTS "canProcessRefunds",
  DROP COLUMN IF EXISTS "canApplyDiscounts",
  DROP COLUMN IF EXISTS "canOpenCashDrawer",
  DROP COLUMN IF EXISTS "canVoidOrders",
  DROP COLUMN IF EXISTS "canAccessReports",
  DROP COLUMN IF EXISTS "maxDiscountPercent";

-- Remove posDeviceId from orders
ALTER TABLE "orders" 
  DROP COLUMN IF EXISTS "posDeviceId";
```

## Troubleshooting

### Error: "Cannot connect to database"
**Solution:** Check that tenant database URLs are correct in the main database.

### Error: "Column already exists"
**Solution:** This is normal if running migration multiple times. It will be skipped automatically.

### Error: "Foreign key constraint fails"
**Solution:** Ensure the referenced tables (stores, employees) exist before running migration.

### Migration hangs or times out
**Solution:** 
- Check database connectivity
- Ensure no long-running transactions are blocking
- Try migrating tenants one at a time

## New Tenant Databases

For new tenants created after this migration, the POS fields will be automatically included when using Prisma migrations. No manual migration needed.

To ensure new tenants get the full schema:

```powershell
# Generate fresh migration
npx prisma migrate dev --schema=./prisma/schema-tenant.prisma --name add_pos_system

# This will be applied to all new tenant databases automatically
```

## Migration Checklist

- [ ] Backup all tenant databases before migration
- [ ] Run migration script: `.\migrate-pos-system.ps1`
- [ ] Verify all tables and columns created
- [ ] Regenerate Prisma client
- [ ] Test POS API endpoints
- [ ] Set up employee PINs for POS users
- [ ] Configure POS devices
- [ ] Test employee login with PIN
- [ ] Test order creation
- [ ] Verify inventory updates

## Support

If you encounter issues during migration:

1. Check the migration log output for specific errors
2. Verify database connectivity
3. Ensure Prisma schema is up to date
4. Check that all referenced tables exist
5. Review the troubleshooting section above

For persistent issues, you can:
- Run migration for a single tenant to isolate the problem
- Check database logs for detailed error messages
- Verify PostgreSQL version compatibility (v12+)

## Summary

This migration adds all necessary database structures for the POS system to work with existing tenant databases. It's safe, idempotent, and provides detailed feedback throughout the process.

**Total Changes:**
- 6 new fields on Employee table
- 3 new tables (PosDevice, EmployeeSession, PosSyncQueue)
- 1 new field on Order table
- Multiple indexes for performance

After running this migration, your existing tenants will be ready to use the full POS system!
