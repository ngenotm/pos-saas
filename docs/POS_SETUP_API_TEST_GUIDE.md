# Quick Test Guide for POS Setup API

## Test with HTML Page (Easiest)

1. Open in browser:
   ```
   http://localhost:3000/test-pos-setup.html
   ```

2. Fill in the form with REAL data from your database:
   - Email: A user email that exists
   - Password: That user's password
   - Device Code: A device code from tenant database

3. Click "Test Setup Endpoint"

## Test with PowerShell Script

```powershell
# Edit test-pos-setup.ps1 first with real data
.\test-pos-setup.ps1
```

## Test with curl (PowerShell)

```powershell
# Using backticks for escaping
curl -X POST http://localhost:3000/api/pos/v1/auth/setup `
  -H "Content-Type: application/json" `
  -d "{`"email`":`"user@example.com`",`"password`":`"pass123`",`"deviceCode`":`"POS-001`"}"
```

## Test with Invoke-RestMethod (PowerShell - Recommended)

```powershell
$body = @{
    email = "user@example.com"
    password = "yourpassword"
    deviceCode = "POS-001"
} | ConvertTo-Json

$response = Invoke-RestMethod `
    -Uri "http://localhost:3000/api/pos/v1/auth/setup" `
    -Method Post `
    -ContentType "application/json" `
    -Body $body

$response | ConvertTo-Json -Depth 10
```

## Common Issues

### 400 Bad Request
**Cause:** Missing required fields

**Solution:** Check that you're sending all three fields:
```json
{
  "email": "user@example.com",
  "password": "password123",
  "deviceCode": "POS-001"
}
```

The improved error message now shows which fields are missing:
```json
{
  "error": "Email, password, and device code are required",
  "missing": ["email"],
  "received": {
    "email": false,
    "password": true,
    "deviceCode": true
  }
}
```

### 401 Unauthorized
**Cause:** Invalid email or password

**Solution:** Verify the email and password match a user in your database

### 403 Forbidden
**Causes:**
- Account is disabled (`isActive = false`)
- User has no active tenant memberships

**Solution:** Activate the account or add tenant membership

### 404 Not Found
**Causes:**
- Device code doesn't exist
- Device is in a different tenant
- Employee doesn't have access to the device

**Solution:** 
- Check device exists in tenant database
- Verify device's `allowedUserIds` includes employee or is empty

## Check Your Database

### Check User Exists
```sql
SELECT id, email, "isActive" FROM "User" WHERE email = 'user@example.com';
```

### Check User's Tenants
```sql
SELECT tm.*, t.name, t.status 
FROM "tenant_members" tm
JOIN "Tenant" t ON tm."tenantId" = t.id
WHERE tm."userId" = 'user_id_here' AND tm.status = 'ACTIVE';
```

### Check Device (in tenant database)
```sql
SELECT * FROM "PosDevice" WHERE "deviceCode" = 'POS-001' AND "isActive" = true;
```

### Check Employee (in tenant database)
```sql
SELECT * FROM "Employee" WHERE email = 'user@example.com' AND "isActive" = true;
```

## Need Test Data?

If you don't have test data, you can create it:

### 1. Create a user (main database)
```sql
-- In your main database
INSERT INTO "User" (id, email, name, password, "isActive", "emailVerified", role)
VALUES (
  'test_user_001',
  'test@example.com',
  'Test User',
  -- bcrypt hash of "password123"
  '$2a$10$K7L1OJ45/4Y2nIvhRVpCe.FSmhDdWoXehVzJptJ/op0kfLbx9/6fK',
  true,
  NOW(),
  'USER'
);
```

### 2. Create tenant membership
```sql
INSERT INTO "tenant_members" (id, "tenantId", "userId", role, status, "joinedAt")
VALUES (
  'test_member_001',
  'your_tenant_id',
  'test_user_001',
  'MEMBER',
  'ACTIVE',
  NOW()
);
```

### 3. Create device (tenant database)
```sql
-- In your tenant database
INSERT INTO "PosDevice" (
  id, "deviceCode", "deviceName", "storeId", "apiKey", "isActive"
)
VALUES (
  'test_device_001',
  'TEST-POS-001',
  'Test Register',
  'your_store_id',
  -- SHA-256 hash of some key
  'some_hashed_api_key',
  true
);
```

### 4. Create employee (tenant database)
```sql
INSERT INTO "Employee" (
  id, "firstName", "lastName", email, "roleId", "isActive"
)
VALUES (
  'test_employee_001',
  'Test',
  'Cashier',
  'test@example.com',
  'your_role_id',
  true
);
```
