# Troubleshooting: Owner Employee Not Created on Signup

## Problem
After signing up, the owner employee record is not created in the tenant database.

## Diagnostic Steps

### 1. Check Server Logs

Look for these log messages during signup:

**Expected Success Logs**:
```
👔 Creating employee record for owner in tenant database...
✅ Role table accessible, count: X
✅ Administrator role found: <role-id>
   OR
🔧 Creating Administrator role...
✅ Administrator role created: <role-id>
👤 Creating employee with: { firstName, lastName, email, ... }
✅ Owner employee record created: <employee-id>
```

**Error Logs to Look For**:
```
⚠️  Error creating owner employee record: <error-message>
❌ Role table not accessible: <error>
```

### 2. Run Diagnostic Script

Run the provided script to check all tenants and create missing owner employees:

```bash
npx tsx scripts/check-and-create-owner-employees.ts
```

This script will:
- ✅ Check all tenants
- ✅ Report which ones have owner employees
- ✅ Report which ones are missing
- ✅ Automatically create missing owner employees
- ✅ Show detailed information

### 3. Manual Database Check

#### Check Main Database (Tenant Info)
```sql
SELECT 
  t.id,
  t.name,
  t.slug,
  t.ownerId,
  u.name as owner_name,
  u.email as owner_email,
  t.databaseUrl,
  t.createdAt
FROM "tenants" t
JOIN "users" u ON t."ownerId" = u.id
WHERE t.slug = 'your-tenant-slug';
```

#### Check Tenant Database (Employee Records)
Connect to the specific tenant database and run:

```sql
-- Check if Role table exists
SELECT COUNT(*) FROM "Role";

-- Check if Administrator role exists
SELECT * FROM "Role" WHERE name = 'Administrator';

-- Check if owner employee exists (replace with actual ownerId)
SELECT * FROM "Employee" WHERE "userId" = 'owner-user-id';

-- Check all employees
SELECT 
  id,
  "firstName",
  "lastName",
  email,
  role,
  "roleId",
  "userId",
  "isActive",
  "createdAt"
FROM "Employee"
ORDER BY "createdAt" DESC;
```

## Common Issues & Solutions

### Issue 1: Migrations Not Complete

**Symptom**: 
```
❌ Role table not accessible
Error: relation "Role" does not exist
```

**Solution**:
1. Check if migrations ran successfully during signup
2. Manually run migrations on the tenant database:
```bash
# Set the database URL environment variable
DATABASE_URL="postgresql://..." npx prisma db push --schema=./prisma/schema-tenant.prisma
```

### Issue 2: Timing Issue

**Symptom**: Employee creation happens before migrations complete

**Solution**: The updated code now includes:
- 1-second delay before attempting employee creation
- Table existence verification before proceeding

### Issue 3: Prisma Client Not Generated

**Symptom**:
```
Cannot find module '@prisma/client-tenant'
```

**Solution**:
```bash
# Regenerate Prisma client for tenant schema
npx prisma generate --schema=./prisma/schema-tenant.prisma
```

### Issue 4: Database Connection Issue

**Symptom**:
```
Can't reach database server
Connection timeout
```

**Solution**:
1. Verify database server is running
2. Check database URL is correct
3. Verify firewall rules allow connections

### Issue 5: Role Table Missing

**Symptom**:
```
Table 'Role' doesn't exist
```

**Solution**:
1. Verify `schema-tenant.prisma` includes Role model
2. Run migrations on tenant database
3. Check if migrations completed successfully

## Manual Fix for Existing Tenants

If employee was not created during signup, you can manually create it:

### Option 1: Use the Script (Recommended)
```bash
npx tsx scripts/check-and-create-owner-employees.ts
```

### Option 2: Create via API

Make a POST request to the employees endpoint:
```javascript
POST /api/tenant/employees
{
  "firstName": "John",
  "lastName": "Doe",
  "email": "owner@example.com",
  "role": "Administrator",
  "isActive": true,
  "hiredAt": "2025-12-06T00:00:00Z"
}
```

Then enable login:
```javascript
POST /api/tenant/employees/{employeeId}/enable-login
```

### Option 3: Direct Database Insert

```sql
-- First, ensure Administrator role exists
INSERT INTO "Role" (id, name, description, "isActive", "isDefault", "createdAt", "updatedAt")
VALUES (
  gen_random_uuid(),
  'Administrator',
  'Full system administrator with all permissions',
  true,
  false,
  NOW(),
  NOW()
)
ON CONFLICT (name) DO NOTHING
RETURNING id;

-- Then create employee (replace values)
INSERT INTO "Employee" (
  id,
  "firstName",
  "lastName",
  email,
  role,
  "roleId",
  "userId",
  "isActive",
  "hiredAt",
  "createdAt",
  "updatedAt"
)
VALUES (
  gen_random_uuid(),
  'John',
  'Doe',
  'owner@example.com',
  'Administrator',
  (SELECT id FROM "Role" WHERE name = 'Administrator'),
  'owner-user-id-from-main-db',
  true,
  NOW(),
  NOW(),
  NOW()
);
```

## Testing After Fix

1. **Log in** as the owner
2. **Navigate** to `/dashboard/employees`
3. **Verify** owner appears in the employee list
4. **Check** that owner has Administrator role
5. **Verify** login is already enabled (userId is set)

## Prevention for New Signups

The updated code now includes:

1. ✅ **1-second delay** - Ensures migrations complete
2. ✅ **Table verification** - Checks if Role table exists
3. ✅ **Detailed logging** - Shows exactly what's happening
4. ✅ **Better error handling** - Captures and logs full error details
5. ✅ **Non-blocking** - Signup succeeds even if employee creation fails

## Monitoring

### What to Monitor

1. **Signup success rate** - Should be 100%
2. **Employee creation rate** - Should match signup rate
3. **Error logs** - Watch for employee creation errors
4. **Database migrations** - Ensure they complete successfully

### Metrics to Track

```javascript
// Example monitoring query
SELECT 
  t.id,
  t.name,
  t.createdAt,
  CASE 
    WHEN e.id IS NOT NULL THEN 'Has Employee'
    ELSE 'Missing Employee'
  END as employee_status
FROM main_db.tenants t
LEFT JOIN tenant_db.Employee e ON e."userId" = t."ownerId"
WHERE t.createdAt > NOW() - INTERVAL '7 days';
```

## Updated Code Highlights

The signup route now includes:

```typescript
// 1. Delay to ensure migrations complete
await new Promise(resolve => setTimeout(resolve, 1000))

// 2. Verify tables exist
const roleCount = await tenantPrisma.role.count()
console.log('✅ Role table accessible, count:', roleCount)

// 3. Detailed logging
console.log('👤 Creating employee with:', {
  firstName,
  lastName,
  email,
  role: 'Administrator',
  roleId: adminRole.id,
  userId: result.user.id,
})

// 4. Better error handling
console.error('Error details:', {
  message: employeeError.message,
  code: employeeError.code,
  meta: employeeError.meta,
  stack: employeeError.stack?.split('\n').slice(0, 3).join('\n'),
})
```

## Quick Checklist

When investigating this issue:

- [ ] Check server logs for employee creation messages
- [ ] Run diagnostic script
- [ ] Verify migrations completed successfully
- [ ] Check if Role table exists in tenant DB
- [ ] Check if Administrator role exists
- [ ] Verify tenant database is accessible
- [ ] Check Prisma client is generated
- [ ] Try manual employee creation if automatic failed

## Contact Points

If issue persists after all troubleshooting:

1. Check server logs for specific error messages
2. Run the diagnostic script to identify the problem
3. Manually create owner employee using the script or API
4. Monitor new signups to ensure fix is working

## Summary

**Most Common Cause**: Migrations not complete when employee creation attempts

**Quick Fix**: Run diagnostic script to create missing employees

**Long-term Solution**: Updated code includes delay and verification
