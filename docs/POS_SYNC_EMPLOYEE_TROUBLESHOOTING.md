# Employee Sync Troubleshooting Guide

## Issue: Only 1 Employee Returned

### Changes Made

1. **Added `isActive: true` filter** - Only sync active employees
2. **Added OR condition** - Support both new roleRef and old role field
3. **Added detailed logging** - See exactly what's being returned

### Updated Query

```typescript
const employees = await tenantDb.employee.findMany({
  where: { 
    updatedAt: { gt: dateFilter },
    isActive: true, // Only active employees
    OR: [
      {
        roleRef: {
          name: "Cashier"
        }
      },
      {
        // Fallback: employees without roleRef but with old role field
        roleId: null,
        role: "Cashier"
      }
    ]
  },
  include: {
    roleRef: {
      select: {
        id: true,
        name: true,
        description: true
      }
    }
  }
});
```

## Diagnostic Steps

### Step 1: Check the Logs
After calling the sync endpoint, check your terminal for:
```
Employees (Cashiers): 1
Employee details: [...]
```

This will show you:
- How many employees were found
- Their names, roles, and status
- The date filter being used

### Step 2: Check Database
Run these queries in your tenant database:

#### Count All Employees
```sql
SELECT COUNT(*) as total FROM "employees";
```

#### Count Active Cashiers
```sql
-- Check employees with roleRef
SELECT COUNT(*) as cashiers_with_role
FROM "employees" e
LEFT JOIN "roles" r ON e."roleId" = r.id
WHERE e."isActive" = true
  AND r.name = 'Cashier';

-- Check employees with old role field
SELECT COUNT(*) as cashiers_old_field
FROM "employees"
WHERE "isActive" = true
  AND role = 'Cashier';
```

#### List All Employees with Roles
```sql
SELECT 
  e.id,
  e."firstName",
  e."lastName",
  e.role as old_role,
  r.name as role_name,
  e."isActive",
  e."roleId",
  e."updatedAt"
FROM "employees" e
LEFT JOIN "roles" r ON e."roleId" = r.id
ORDER BY e."updatedAt" DESC;
```

### Step 3: Check Role Assignment

#### Verify Cashier Role Exists
```sql
SELECT id, name, description FROM "roles" WHERE name = 'Cashier';
```

#### Check Which Employees Have Cashier Role
```sql
-- With roleRef (new way)
SELECT 
  e.id,
  e."firstName",
  e."lastName",
  r.name as role_name,
  e."isActive"
FROM "employees" e
JOIN "roles" r ON e."roleId" = r.id
WHERE r.name = 'Cashier';

-- With old role field
SELECT 
  id,
  "firstName",
  "lastName",
  role,
  "isActive",
  "roleId"
FROM "employees"
WHERE role = 'Cashier';
```

### Step 4: Check Update Timestamps

The query filters by `updatedAt`. If using `lastSync` parameter, only recently updated employees are returned.

```sql
-- Check when employees were last updated
SELECT 
  "firstName",
  "lastName",
  "updatedAt",
  NOW() - "updatedAt" as age
FROM "employees"
WHERE "isActive" = true
  AND (
    "roleId" = (SELECT id FROM "roles" WHERE name = 'Cashier')
    OR (role = 'Cashier' AND "roleId" IS NULL)
  )
ORDER BY "updatedAt" DESC;
```

## Common Issues & Solutions

### Issue 1: roleId is NULL
**Symptom:** Employees exist but roleId is NULL

**Solution:**
```sql
-- Assign Cashier role to employees
UPDATE "employees"
SET "roleId" = (SELECT id FROM "roles" WHERE name = 'Cashier')
WHERE role = 'Cashier' 
  AND "roleId" IS NULL;
```

### Issue 2: Role Name Mismatch
**Symptom:** Role exists but name is different (e.g., "cashier" vs "Cashier")

**Solution:**
```sql
-- Check exact role names
SELECT DISTINCT name FROM "roles";

-- Update to match exact name
UPDATE "roles" 
SET name = 'Cashier' 
WHERE LOWER(name) = 'cashier';
```

### Issue 3: Employees Are Inactive
**Symptom:** Employees exist but `isActive = false`

**Solution:**
```sql
-- Check inactive employees
SELECT 
  "firstName",
  "lastName",
  "isActive"
FROM "employees"
WHERE role = 'Cashier' OR "roleId" = (SELECT id FROM "roles" WHERE name = 'Cashier');

-- Activate employees
UPDATE "employees"
SET "isActive" = true
WHERE id IN ('employee_id_1', 'employee_id_2');
```

### Issue 4: Using lastSync Parameter
**Symptom:** First sync returns many, subsequent syncs return few

**Explanation:** This is normal! The `lastSync` parameter only returns employees updated since that time.

**For initial sync (all employees):**
```
GET /api/pos/v1/sync/master?tenantId=xxx
```

**For incremental sync:**
```
GET /api/pos/v1/sync/master?tenantId=xxx&lastSync=2024-01-15T10:30:00Z
```

## Testing

### Test Without lastSync (Full Sync)
```typescript
const response = await fetch(
  'http://localhost:3000/api/pos/v1/sync/master?tenantId=cmj9t03s7000d80uusxhhr92u',
  {
    headers: { 'X-API-Key': 'your_api_key' }
  }
)
```

### Test With lastSync (Incremental)
```typescript
const response = await fetch(
  'http://localhost:3000/api/pos/v1/sync/master?tenantId=cmj9t03s7000d80uusxhhr92u&lastSync=2024-01-01T00:00:00Z',
  {
    headers: { 'X-API-Key': 'your_api_key' }
  }
)
```

### Force Update to Trigger Re-sync
```sql
-- Update employee to trigger sync
UPDATE "employees"
SET "updatedAt" = NOW()
WHERE id = 'employee_id';
```

## Expected Results

### All Cashiers Should Be Returned If:
1. ✅ `isActive = true`
2. ✅ `roleRef.name = "Cashier"` OR `(roleId IS NULL AND role = "Cashier")`
3. ✅ `updatedAt > dateFilter` (or no lastSync provided)

### Only 1 Cashier Might Be Correct If:
1. You only have 1 active cashier
2. You're using `lastSync` and only 1 was updated recently
3. Other employees have different roles

## Debug Output

The endpoint now logs detailed info:
```
Date filter: 1970-01-01T00:00:00.000Z  // or your lastSync date
Employees (Cashiers): 3
Employee details: [
  {
    id: 'emp_1',
    name: 'John Doe',
    role: 'Cashier',
    roleRef: 'Cashier',
    isActive: true,
    updatedAt: '2024-01-15T10:00:00Z'
  },
  ...
]
```

## Quick Fixes

### Fix 1: Ensure All Cashiers Have roleId
```sql
UPDATE "employees"
SET "roleId" = (SELECT id FROM "roles" WHERE name = 'Cashier')
WHERE (role = 'Cashier' OR role = 'cashier')
  AND "roleId" IS NULL;
```

### Fix 2: Activate All Cashiers
```sql
UPDATE "employees"
SET "isActive" = true
WHERE "roleId" = (SELECT id FROM "roles" WHERE name = 'Cashier');
```

### Fix 3: Trigger Update for Testing
```sql
UPDATE "employees"
SET "updatedAt" = NOW()
WHERE "roleId" = (SELECT id FROM "roles" WHERE name = 'Cashier');
```

## Related Files
- `/app/api/pos/v1/sync/master/route.ts` - Sync endpoint
- `/docs/POS_SYNC_EMPLOYEE_FILTER.md` - Employee filter documentation
