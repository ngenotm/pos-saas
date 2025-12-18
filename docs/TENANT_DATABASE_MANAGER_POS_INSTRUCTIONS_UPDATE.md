# Tenant Database Manager Update - POS Device Instructions

## Update Summary

Updated `lib/tenant-database-manager.ts` to include the new `pos_device_instructions` table in the tenant database schema creation process.

## Changes Made

### Added Table: `pos_device_instructions`

**Location:** After `pos_devices` table and before `orders` table (line ~747)

**Table Structure:**
```sql
CREATE TABLE IF NOT EXISTS pos_device_instructions (
  id TEXT PRIMARY KEY,
  "deviceId" TEXT NOT NULL,
  "instructionType" TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'NORMAL',
  status TEXT NOT NULL DEFAULT 'PENDING',
  payload JSONB,
  "createdBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "acknowledgedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "failedAt" TIMESTAMP(3),
  result JSONB,
  "errorMessage" TEXT,
  "expiresAt" TIMESTAMP(3),
  CONSTRAINT "pos_device_instructions_deviceId_fkey" 
    FOREIGN KEY ("deviceId") REFERENCES pos_devices(id) ON DELETE CASCADE
)
```

**Indexes Added:**
1. `pos_device_instructions_deviceId_status_idx` - Fast lookup of pending instructions per device
2. `pos_device_instructions_deviceId_createdAt_idx` - Fast history queries per device
3. `pos_device_instructions_status_expiresAt_idx` - Fast expiry cleanup queries

## Impact

### New Tenant Creation
When creating a new tenant database using `TenantDatabaseManager.createTenantDatabase()`, the `pos_device_instructions` table will now be automatically created with the correct schema and indexes.

### Existing Tenant Databases
For existing tenant databases, you need to run the migration:

```bash
# For each tenant database, run:
psql -U postgres -d tenant_database_name -f prisma/migrations/add_pos_device_instructions.sql
```

Or use the schema sync script:
```bash
# Sync all tenant databases
.\sync-tenant-database-schema.ps1
```

## Related Files

- `prisma/schema-tenant.prisma` - Prisma schema definition
- `prisma/migrations/add_pos_device_instructions.sql` - Migration SQL
- `lib/tenant-database-manager.ts` - This file (tenant DB creation)
- `app/api/pos/v1/devices/heartbeat/route.ts` - Heartbeat endpoint
- `app/api/tenant/pos-devices/[id]/instructions/route.ts` - Admin API

## Testing

To test the new table is created correctly:

1. Create a new test tenant:
```typescript
await TenantDatabaseManager.createTenantDatabase(
  masterDatabaseUrl,
  'test_tenant_db_new'
)
```

2. Verify the table exists:
```sql
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
  AND table_name = 'pos_device_instructions';
```

3. Verify indexes exist:
```sql
SELECT indexname 
FROM pg_indexes 
WHERE tablename = 'pos_device_instructions';
```

Expected indexes:
- `pos_device_instructions_deviceId_status_idx`
- `pos_device_instructions_deviceId_createdAt_idx`
- `pos_device_instructions_status_expiresAt_idx`

## Features Enabled

This update enables the remote POS device management system:

✅ Send instructions to POS devices (SYNC, RESTART, etc.)
✅ Track instruction status (PENDING → ACKNOWLEDGED → COMPLETED/FAILED)
✅ Priority-based instruction execution (CRITICAL, HIGH, NORMAL, LOW)
✅ Automatic expiry of old instructions
✅ Complete audit trail of all remote operations

## Rollback

If needed, to remove the table:

```sql
DROP TABLE IF EXISTS pos_device_instructions CASCADE;
```

Note: This will remove all instruction history. The heartbeat system will continue to work but won't support remote instructions.

## Next Steps

1. ✅ Prisma schema updated
2. ✅ Migration SQL created
3. ✅ Prisma Client generated
4. ✅ API endpoints created
5. ✅ Tenant database manager updated
6. ⏳ Sync existing tenant databases (run migration)
7. ⏳ Update POS client applications
8. ⏳ Test end-to-end instruction flow

## Date Updated

December 18, 2025
