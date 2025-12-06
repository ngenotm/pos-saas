# Employees Module Addition to DEFAULT_MODULES

## Issue
When signup creates a new tenant, the system was creating default modules but was NOT creating the `employees` module, even though it was needed for the employee management features.

## Root Cause
The `employees` module was missing from three critical locations:
1. `lib/role-constants.ts` - Client-side constants
2. `lib/role-permissions.ts` - Server-side constants  
3. `lib/tenant-database-manager.ts` - Database seeding during tenant creation

## Solution

### 1. Added to `lib/role-constants.ts`
```typescript
export const DEFAULT_MODULES = [
  // ... other modules
  { name: 'user_management', displayName: 'User Management', description: 'Employee and user management', category: 'management', sortOrder: 9 },
  { name: 'employees', displayName: 'Employees', description: 'Employee management and records', category: 'management', sortOrder: 10 },
  { name: 'financial', displayName: 'Financial', description: 'Financial management and accounting', category: 'management', sortOrder: 11 },
  // ... rest
]
```

### 2. Added to `lib/role-permissions.ts`
```typescript
export const DEFAULT_MODULES = [
  // ... other modules
  { name: 'user_management', displayName: 'User Management', description: 'Employee and user management', category: 'management', sortOrder: 9 },
  { name: 'employees', displayName: 'Employees', description: 'Employee management and records', category: 'management', sortOrder: 10 },
  { name: 'financial', displayName: 'Financial', description: 'Financial management and accounting', category: 'management', sortOrder: 11 },
  // ... rest
]
```

### 3. Added to Database Seeding (`lib/tenant-database-manager.ts`)
```sql
INSERT INTO modules (id, name, "displayName", description, category, "sortOrder") VALUES
  -- ... other modules
  (gen_random_uuid()::text, 'user_management', 'User Management', 'Employee and user management', 'management', 9),
  (gen_random_uuid()::text, 'employees', 'Employees', 'Employee management and records', 'management', 10),
  (gen_random_uuid()::text, 'financial', 'Financial', 'Financial management and accounting', 'management', 11),
  -- ... rest
```

### 4. Updated Store Manager Permissions
Store Manager now has READ-ONLY access to employees module (cannot write or delete):

```sql
CASE 
  WHEN modules.name IN ('settings', 'user_management', 'employees', 'sync') THEN false 
  ELSE true 
END as canWrite,
CASE 
  WHEN modules.name IN ('financial', 'settings', 'user_management', 'employees', 'sync') THEN false 
  ELSE true 
END as canDelete
```

## Module Details

- **Name**: `employees`
- **Display Name**: `Employees`
- **Description**: `Employee management and records`
- **Category**: `management`
- **Sort Order**: `10` (between user_management and financial)

## Permission Matrix

| Role | Read | Write | Delete | Admin |
|------|------|-------|--------|-------|
| Administrator | ✅ | ✅ | ✅ | ✅ |
| Store Manager | ✅ | ❌ | ❌ | ❌ |
| Other Roles | Not assigned by default |

## Impact

### For New Tenants
✅ When a new tenant signs up, the `employees` module will be automatically created in their database with proper permissions.

### For Existing Tenants
⚠️ Existing tenants need to have the `employees` module manually added to their database.

### Manual Fix for Existing Tenants

Run this SQL on each existing tenant database:

```sql
-- Add employees module
INSERT INTO modules (id, name, "displayName", description, category, "sortOrder", "createdAt", "updatedAt") 
VALUES (
  gen_random_uuid()::text,
  'employees',
  'Employees',
  'Employee management and records',
  'management',
  10,
  NOW(),
  NOW()
)
ON CONFLICT (name) DO NOTHING;

-- Grant Administrator full access to employees module
INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
SELECT 
  gen_random_uuid()::text,
  r.id,
  m.id,
  true,
  true,
  true,
  true
FROM roles r, modules m
WHERE r.name = 'Administrator' 
  AND m.name = 'employees'
ON CONFLICT ("roleId", "moduleId") DO NOTHING;

-- Grant Store Manager read-only access to employees module
INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
SELECT 
  gen_random_uuid()::text,
  r.id,
  m.id,
  true,
  false,
  false,
  false
FROM roles r, modules m
WHERE r.name = 'Store Manager' 
  AND m.name = 'employees'
ON CONFLICT ("roleId", "moduleId") DO NOTHING;
```

## Testing

### 1. Test New Signup
```bash
# Create a new tenant through signup
# Then check if employees module exists:
```

```sql
SELECT * FROM modules WHERE name = 'employees';
```

### 2. Test Permissions
```sql
-- Check Administrator has full access
SELECT rm.*, r.name as role_name, m.name as module_name
FROM role_modules rm
JOIN roles r ON rm."roleId" = r.id
JOIN modules m ON rm."moduleId" = m.id
WHERE m.name = 'employees';
```

### 3. Test UI Access
- Log in as Administrator → Should see Employees menu
- Log in as Store Manager → Should see Employees menu (read-only)
- Log in as Cashier → Should NOT see Employees menu

## Related Files

- `lib/role-constants.ts` - Client-side module definitions
- `lib/role-permissions.ts` - Server-side module definitions
- `lib/tenant-database-manager.ts` - Database seeding logic
- `app/dashboard/employees/page.tsx` - Employees UI
- `app/api/tenant/employees/route.ts` - Employees API

## Verification Checklist

- [x] Added to `lib/role-constants.ts`
- [x] Added to `lib/role-permissions.ts`
- [x] Added to database seeding SQL in `tenant-database-manager.ts`
- [x] Updated Store Manager permissions to include employees
- [x] Updated sort order for subsequent modules
- [x] Maintained consistency across all three files
- [ ] Test with new signup (manual testing required)
- [ ] Update existing tenant databases (if needed)

## Notes

- The employees module is separate from `user_management` to allow granular control
- `user_management` typically handles system-level user accounts
- `employees` handles employee records, schedules, roles, and HR-related data
- Store Managers can VIEW employees but cannot modify them (preventing unauthorized access)
- Only Administrators can create, edit, or delete employee records by default
