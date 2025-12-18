# Troubleshooting 401 Unauthorized Error

## Current Issue
You're getting `401 Unauthorized` which means the endpoint is working, but credentials are invalid.

## Quick Diagnostics

### Step 1: Verify User Exists
Open your database tool and run:

```sql
-- Check if user exists
SELECT 
  id, 
  email, 
  "isActive",
  password IS NOT NULL as has_password,
  role
FROM "User" 
WHERE email = 'your-email@example.com';
```

**Expected Result:**
- User exists ✅
- `isActive` = true ✅
- `has_password` = true ✅

### Step 2: Check Password Hash
If the user exists but login fails, the password hash might be incorrect.

**How bcrypt passwords work:**
- Stored hash starts with `$2a$` or `$2b$`
- Example: `$2a$10$K7L1OJ45/4Y2nIvhRVpCe.FSmhDdWoXehVzJptJ/op0kfLbx9/6fK`

**Check password:**
```sql
SELECT 
  email,
  LEFT(password, 20) as password_start
FROM "User" 
WHERE email = 'your-email@example.com';
```

Should show: `$2a$10$...` or `$2b$10$...`

### Step 3: Test with Known User
Try logging in with the user you use for the web dashboard:

```powershell
$body = @{
    email = "the-email-you-use-for-dashboard@example.com"
    password = "the-password-you-use-for-dashboard"
    deviceCode = "POS01"
} | ConvertTo-Json

Invoke-RestMethod `
    -Uri "http://localhost:3000/api/pos/v1/auth/setup" `
    -Method Post `
    -ContentType "application/json" `
    -Body $body
```

## Common Causes

### Cause 1: Wrong Email
```sql
-- List all users
SELECT id, email, "isActive" 
FROM "User" 
ORDER BY "createdAt" DESC 
LIMIT 10;
```

### Cause 2: OAuth User (No Password)
If you signed up with Google/GitHub, you don't have a password:

```sql
-- Check authentication method
SELECT 
  u.email,
  u.password IS NOT NULL as has_password,
  a.provider
FROM "User" u
LEFT JOIN "Account" a ON u.id = a."userId"
WHERE u.email = 'your-email@example.com';
```

**If OAuth user:**
- Create a password reset link
- OR create a test user with password

### Cause 3: Email Case Sensitivity
The API converts email to lowercase, but check:

```sql
-- Check exact email in database
SELECT email FROM "User" WHERE LOWER(email) = LOWER('your-email@example.com');
```

### Cause 4: Tenant Membership Missing
User exists but has no tenant:

```sql
-- Check tenant memberships
SELECT 
  tm.*,
  t.name as tenant_name,
  t.status as tenant_status
FROM "tenant_members" tm
JOIN "Tenant" t ON tm."tenantId" = t.id
WHERE tm."userId" = (SELECT id FROM "User" WHERE email = 'your-email@example.com')
  AND tm.status = 'ACTIVE'
  AND t.status IN ('TRIAL', 'ACTIVE');
```

## Solution: Create Test User

If you don't have a valid test user, create one:

```sql
-- 1. Create user (password is "password123")
INSERT INTO "User" (
  id, 
  email, 
  name, 
  password,
  "isActive",
  role,
  "emailVerified"
)
VALUES (
  'test_user_pos_' || gen_random_uuid()::text,
  'pos-test@example.com',
  'POS Test User',
  '$2a$10$K7L1OJ45/4Y2nIvhRVpCe.FSmhDdWoXehVzJptJ/op0kfLbx9/6fK',
  true,
  'USER',
  NOW()
);

-- 2. Add to existing tenant
INSERT INTO "tenant_members" (
  id,
  "tenantId",
  "userId",
  role,
  status,
  "joinedAt"
)
VALUES (
  'test_member_' || gen_random_uuid()::text,
  'YOUR_TENANT_ID_HERE', -- Replace with your tenant ID
  (SELECT id FROM "User" WHERE email = 'pos-test@example.com'),
  'MEMBER',
  'ACTIVE',
  NOW()
);

-- 3. Create employee in tenant database
-- (Switch to tenant database)
INSERT INTO "Employee" (
  id,
  "firstName",
  "lastName",
  email,
  "roleId",
  "isActive",
  "userId"
)
VALUES (
  'test_emp_' || gen_random_uuid()::text,
  'POS',
  'Tester',
  'pos-test@example.com',
  'YOUR_ROLE_ID_HERE', -- Get from roles table
  true,
  (SELECT id FROM "User" WHERE email = 'pos-test@example.com' LIMIT 1) -- From main DB
);
```

Then test with:
```powershell
$body = @{
    email = "pos-test@example.com"
    password = "password123"
    deviceCode = "POS01"
} | ConvertTo-Json

Invoke-RestMethod -Uri "http://localhost:3000/api/pos/v1/auth/setup" -Method Post -ContentType "application/json" -Body $body
```

## Check API Logs

Look at your terminal where the dev server is running. You should see:
```
POS setup error: [specific error message]
```

This will tell you exactly what failed.

## Enable Detailed Error Response

For debugging, you can temporarily modify the setup endpoint to show more details:

1. Open `app/api/pos/v1/auth/setup/route.ts`
2. Find the password check section (around line 100)
3. Add console.log statements:

```typescript
console.log('Login attempt:', { email, hasPassword: !!user?.password })

if (!user) {
  console.log('❌ User not found:', email)
  return NextResponse.json(...)
}

if (!user.password) {
  console.log('❌ User has no password (OAuth?):', email)
  return NextResponse.json(...)
}

const isPasswordValid = await bcrypt.compare(password, user.password)
console.log('Password check:', { email, isValid: isPasswordValid })
```

Then check the terminal output when you make the request.

## Expected Flow

✅ **Success Path:**
1. User exists with email ✅
2. User is active ✅
3. User has password set ✅
4. Password matches ✅
5. User has active tenant membership ✅
6. Tenant has device with code ✅
7. Employee exists in tenant ✅
8. Employee can use device ✅

❌ **Your Current Issue:**
- Step 4 failing: Password doesn't match
- OR Step 2 failing: User not active
- OR Step 3 failing: No password set

## Quick Fix: Use Your Dashboard Credentials

The easiest solution is to use the same email/password you use to login to:
```
http://localhost:3000/login
```

If that works for the dashboard, it should work for the POS setup.

## Need More Help?

Share:
1. The email you're trying to use
2. Whether you can login to the dashboard with it
3. Any error messages from the terminal/console
