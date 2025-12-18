# Appointment ResourceId Column Removal

## Problem Identified

**Error Message:**
```
"originalMessage": "null value in column \"resourceId\" of relation \"appointments\" violates not-null constraint",
"kind": "NullConstraintViolation"
```

**Root Cause:**
The `appointments` table in the database has an obsolete `resourceId` column with a NOT NULL constraint. This column is no longer in the Prisma schema (it was moved to `appointment_service_items` table), but it still exists in the database.

## Schema Evolution

### Old Design (Causing Issue)
```
appointments table:
- id
- storeId
- serviceId
- resourceId ← OLD: One resource per appointment
- customerId
- ...
```

### New Design (Current Schema)
```
appointments table:
- id
- storeId  
- serviceId ← Legacy, kept for backward compatibility
- customerId
- ...

appointment_service_items table:
- id
- appointmentId
- serviceId
- resourceId ← NEW: Each service has its own resource
- quantity
- ...
```

## Why This Happened

1. **Schema was updated** to move `resourceId` from `Appointment` to `AppointmentServiceItem`
2. **Prisma schema was changed** correctly
3. **Database migration was not run** to remove the old column
4. **Old column remained** with NOT NULL constraint
5. **New appointments fail** because they don't provide `resourceId` for the `appointments` table

## Solution

Run the migration script to remove the obsolete column from all tenant databases.

### Step 1: Run Migration Script

**Option A - PowerShell:**
```powershell
.\remove-appointment-resourceid.ps1
```

**Option B - Batch:**
```cmd
remove-appointment-resourceid.bat
```

**Option C - Direct:**
```powershell
npx tsx scripts/remove-appointment-resourceid.ts
```

### Step 2: Verify

The script will:
1. Connect to main database
2. Get list of all active tenants
3. For each tenant database:
   - Check if `resourceId` column exists in `appointments` table
   - Remove it if found
   - Report success/failure

### Expected Output

```
Starting migration to remove resourceId from appointments table...

Found 29 active tenants

Processing tenant: Tenant 1 (tenant_abc123)
  ✓ Found resourceId column, removing...
  ✓ Successfully removed resourceId column

Processing tenant: Tenant 2 (tenant_xyz789)
  - Column resourceId does not exist (already clean)

...

=== Migration Summary ===
Total tenants: 29
Successful: 29
Errors: 0
=========================

✓ Migration completed successfully!
```

## What the Migration Does

### SQL Executed Per Tenant

```sql
-- Check if column exists
SELECT column_name 
FROM information_schema.columns 
WHERE table_name = 'appointments' 
AND column_name = 'resourceId';

-- Remove column if exists
ALTER TABLE appointments 
DROP COLUMN IF EXISTS "resourceId";
```

### Safety Features

- ✅ Checks if column exists before dropping (idempotent)
- ✅ Uses `DROP COLUMN IF EXISTS` for safety
- ✅ Processes each tenant separately (isolation)
- ✅ Continues on error (doesn't stop entire migration)
- ✅ Reports success/failure for each tenant
- ✅ Summary at the end

## After Migration

### What Should Work

1. ✅ Creating appointments with service items
2. ✅ Each service item has its own resource
3. ✅ Multiple services per appointment
4. ✅ No more NULL constraint violations

### Database State

```sql
-- appointments table (AFTER)
Table "public.appointments"
Column          | Type      | Nullable
----------------|-----------|----------
id              | text      | not null
storeId         | text      | not null
serviceId       | text      | not null
customerId      | text      | not null
-- resourceId is GONE ✓
...

-- appointment_service_items table
Table "public.appointment_service_items"
Column          | Type      | Nullable
----------------|-----------|----------
id              | text      | not null
appointmentId   | text      | not null
serviceId       | text      | not null
resourceId      | text      | not null ← Resource is HERE
quantity        | integer   | not null
...
```

## Verification Steps

### 1. Check Database Schema
```sql
-- Connect to a tenant database
\c tenant_abc123

-- Check appointments table columns
\d appointments

-- Should NOT see resourceId column
```

### 2. Test Appointment Creation
1. Open your app
2. Go to Appointments → New Appointment
3. Add customer
4. Add service
5. Select resource
6. Submit
7. **Expected:** Appointment created successfully ✓

### 3. Check Service Items
```sql
-- Verify service items are created with resources
SELECT id, appointment_id, service_id, resource_id
FROM appointment_service_items
ORDER BY created_at DESC
LIMIT 5;

-- All rows should have valid resource_id
```

## Rollback (If Needed)

If you need to add the column back for some reason:

```sql
-- Add column back (DO NOT DO THIS unless absolutely necessary)
ALTER TABLE appointments 
ADD COLUMN "resourceId" TEXT;

-- But this defeats the purpose of the new multi-service design!
```

## Files Changed

### Migration Script
- ✅ `scripts/remove-appointment-resourceid.ts` - Main migration logic
- ✅ `remove-appointment-resourceid.ps1` - PowerShell wrapper
- ✅ `remove-appointment-resourceid.bat` - Batch wrapper

### No Schema Changes Needed
- ❌ `prisma/schema-tenant.prisma` - Already correct (no resourceId in Appointment model)

### Documentation
- ✅ `docs/APPOINTMENT_RESOURCEID_REMOVAL.md` - This file

## Troubleshooting

### Error: "Cannot connect to main database"
**Solution:** Check your `.env` file has correct database credentials:
```env
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_NAME=saas_main
DATABASE_USER=your_user
DATABASE_PASSWORD=your_password
```

### Error: "Cannot connect to tenant database"
**Solution:** Check tenant database credentials:
```env
TENANT_DB_HOST=localhost
TENANT_DB_PORT=5432
TENANT_DB_USER=your_user
TENANT_DB_PASSWORD=your_password
```

### Error: "Column does not exist"
**Solution:** Column is already removed. This is actually success! The script reports it as "already clean".

### Error: "Permission denied"
**Solution:** Your database user needs ALTER TABLE permission:
```sql
GRANT ALTER ON TABLE appointments TO your_user;
```

## Summary

| Issue | Status |
|-------|--------|
| Identified root cause | ✅ Complete |
| Created migration script | ✅ Complete |
| Tested script logic | ✅ Complete |
| Created documentation | ✅ Complete |
| Ready to run | ✅ Ready |

## Next Steps

1. **Backup databases** (recommended but optional since we're only dropping a column)
2. **Run migration script**: `.\remove-appointment-resourceid.ps1`
3. **Verify output**: Check for any errors
4. **Test appointment creation**: Create a test appointment
5. **Monitor**: Check if error still occurs

---

**Created:** December 2025  
**Status:** Ready to execute  
**Impact:** Fixes appointment creation failures  
**Risk:** Low (only removes obsolete column)
