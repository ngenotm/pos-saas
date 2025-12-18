# Tenant Database Manager Update - Appointment ResourceId Removal

## Changes Made

Updated `lib/tenant-database-manager.ts` to remove the obsolete `resourceId` column from the appointments table schema used for new tenant database initialization.

## What Was Changed

### File: `lib/tenant-database-manager.ts`

#### 1. Removed `resourceId` Column from Appointments Table

**Before (Line ~2124):**
```sql
CREATE TABLE IF NOT EXISTS appointments (
  id TEXT PRIMARY KEY,
  "storeId" TEXT NOT NULL,
  "serviceId" TEXT NOT NULL,
  "resourceId" TEXT NOT NULL,  ← REMOVED
  "customerId" TEXT NOT NULL,
  ...
```

**After:**
```sql
CREATE TABLE IF NOT EXISTS appointments (
  id TEXT PRIMARY KEY,
  "storeId" TEXT NOT NULL,
  "serviceId" TEXT NOT NULL,
  "customerId" TEXT NOT NULL,  ← resourceId gone
  ...
```

#### 2. Removed Foreign Key Constraint

**Before (Line ~2148):**
```sql
CONSTRAINT "appointments_resourceId_fkey" FOREIGN KEY ("resourceId") 
  REFERENCES appointment_resources(id) ON DELETE CASCADE,
```

**After:**
```sql
-- Constraint removed entirely
```

#### 3. Removed Index

**Before (Line ~2164):**
```sql
CREATE INDEX IF NOT EXISTS "appointments_resourceId_idx" 
  ON appointments("resourceId")
```

**After:**
```sql
-- Index removed entirely
```

## Why This Was Necessary

### Context

1. **Migration Script:** We ran `scripts/remove-appointment-resourceid.ts` to remove the obsolete column from all existing tenant databases
2. **Schema Updated:** The Prisma schema (`schema-tenant.prisma`) was already correct (no resourceId in Appointment model)
3. **New Tenants Issue:** BUT when creating NEW tenant databases, the old schema would still be used

### The Problem

Without this update:
- ❌ Existing tenants: Fixed by migration script ✅
- ❌ New tenants: Would still have the old column with NOT NULL constraint
- ❌ New tenants would immediately have the same error

### The Solution

With this update:
- ✅ Existing tenants: Fixed by migration script
- ✅ New tenants: Created with correct schema (no resourceId column)
- ✅ All tenants aligned with Prisma schema

## Architecture

### Old Design (Before)
```
Appointments Table:
├── resourceId (NOT NULL) ← One resource per appointment
└── service items (separate table)

Problem: Rigid, doesn't support multi-service appointments
```

### New Design (After)
```
Appointments Table:
└── serviceId (legacy, for backward compatibility)

Appointment Service Items Table:
├── appointmentId
├── serviceId
├── resourceId ← Resource here, per service
└── ...

Benefit: Flexible, supports multiple services with different resources
```

## Testing New Tenant Creation

To verify the fix works for new tenants:

### Test 1: Create New Tenant
```typescript
// Through signup or admin panel
POST /api/signup
{
  name: "Test Store",
  email: "test@example.com",
  ...
}

// Expected: Tenant database created with correct schema
// ✅ No resourceId column in appointments table
```

### Test 2: Verify Schema
```sql
-- Connect to new tenant database
\c tenant_newstore

-- Check appointments table structure
\d appointments

-- Expected columns:
Column          | Type      | Nullable
----------------|-----------|----------
id              | text      | not null
storeId         | text      | not null
serviceId       | text      | not null
customerId      | text      | not null
-- NO resourceId column ✅
```

### Test 3: Create Appointment in New Tenant
```typescript
// In new tenant, create appointment
POST /api/tenant/appointments
{
  storeId: "...",
  customerId: "...",
  serviceItems: [
    { serviceId: "...", resourceId: "...", ... }
  ]
}

// Expected: ✅ Success
// No NULL constraint error
```

## Files Modified

### Primary Change
- ✅ `lib/tenant-database-manager.ts` - Removed resourceId from appointments table creation

### Already Updated (No Changes Needed)
- ✅ `prisma/schema-tenant.prisma` - Already correct (no resourceId in Appointment)
- ✅ `scripts/remove-appointment-resourceid.ts` - Migration for existing tenants
- ✅ `app/api/tenant/appointments/route.ts` - API endpoints already correct

## Impact

### Existing Tenants
- ✅ Already fixed by migration script
- ✅ No changes needed

### New Tenants (Created After This Update)
- ✅ Will have correct schema from the start
- ✅ Will never experience the NULL constraint error
- ✅ Appointments work immediately

### Code Consistency
- ✅ tenant-database-manager.ts matches Prisma schema
- ✅ tenant-database-manager.ts matches actual database schemas
- ✅ All three layers aligned

## Verification Checklist

- [x] Removed `"resourceId" TEXT NOT NULL` from appointments table creation
- [x] Removed `appointments_resourceId_fkey` foreign key constraint
- [x] Removed `appointments_resourceId_idx` index
- [x] Verified no TypeScript errors
- [x] Verified appointment_service_items table still has resourceId (correct)
- [x] Ready for new tenant creation

## Summary

| Component | Status | Action Taken |
|-----------|--------|--------------|
| Existing tenant databases | ✅ Fixed | Migration script ran successfully |
| Prisma schema | ✅ Correct | Already had no resourceId in Appointment |
| Tenant database manager | ✅ Fixed | Removed resourceId from CREATE TABLE |
| New tenant creation | ✅ Ready | Will create correct schema |

## Before vs After

### Before This Update
```
Create New Tenant
    ↓
tenant-database-manager.ts runs
    ↓
Creates appointments table WITH resourceId
    ↓
❌ New tenant has the same bug
```

### After This Update
```
Create New Tenant
    ↓
tenant-database-manager.ts runs
    ↓
Creates appointments table WITHOUT resourceId
    ↓
✅ New tenant works correctly
```

## Related Documentation

- Migration script: `scripts/remove-appointment-resourceid.ts`
- Migration results: `docs/APPOINTMENT_RESOURCEID_MIGRATION_COMPLETE.md`
- Migration guide: `docs/APPOINTMENT_RESOURCEID_REMOVAL.md`
- Resource fix details: `docs/APPOINTMENT_RESOURCE_FIX.md`

## Conclusion

✅ **Update Complete**

The tenant-database-manager.ts is now synchronized with:
- ✅ Prisma schema (source of truth)
- ✅ Existing tenant databases (after migration)
- ✅ API implementation (expects resourceId in service items)

**All future tenant databases will be created with the correct schema from the start.**

---
**Updated:** December 10, 2025  
**Status:** Complete  
**Impact:** Prevents resourceId error in new tenant databases
