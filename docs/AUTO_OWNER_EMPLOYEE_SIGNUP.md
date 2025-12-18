# Automatic Owner Employee Creation During Signup

## Overview
When a new tenant signs up, the system automatically creates an employee record for the owner and links it to their user account with the Administrator role. This ensures that the owner can immediately access the system and manage their business.

## Implementation

### Signup Flow (`/api/auth/signup`)
1. User submits signup form with email, password, name, and tenant details
2. System creates:
   - User account in main database
   - Tenant record with database connection
   - Tenant database with all tables
   - Default chart of accounts (36 accounts)
   - **Owner employee record** (NEW)
   
### OTP Verification Flow (`/api/auth/verify-otp`)
1. User verifies OTP code
2. System creates:
   - User account in main database
   - Tenant record with database connection
   - Tenant database with all tables
   - Default chart of accounts (36 accounts)
   - **Owner employee record** (NEW)

## Employee Creation Details

### Process
1. **Wait for migrations**: 3-second delay to ensure tenant database is fully migrated
2. **Verify role table**: Retry logic (up to 3 attempts) to confirm tables are accessible
3. **Find/Create Administrator role**: 
   - Searches for existing "Administrator" role
   - Creates it if not found (though it should exist from RBAC seeding)
4. **Parse user name**: Splits full name into firstName and lastName
5. **Create employee record** with:
   - `firstName` and `lastName` from parsed name
   - `email` from user account
   - `role`: "Administrator"
   - `roleId`: Linked to Administrator role
   - `userId`: **Linked to user account** (login enabled immediately)
   - `isActive`: true
   - `hiredAt`: Current timestamp
6. **Verify creation**: Confirms employee was created and linked correctly
7. **Disconnect client**: Cleans up database connection

### Data Flow
```
User Signup
    ↓
Main DB: Create User
    ↓
Main DB: Create Tenant
    ↓
Tenant DB: Run Migrations
    ↓
Tenant DB: Seed RBAC (includes Administrator role)
    ↓
Tenant DB: Seed Chart of Accounts
    ↓
Tenant DB: Create Owner Employee ← YOU ARE HERE
    ├── firstName: "John"
    ├── lastName: "Doe"
    ├── email: "john@example.com"
    ├── role: "Administrator"
    ├── roleId: "admin-role-id"
    ├── userId: "user-id" (LINKED)
    ├── isActive: true
    └── hiredAt: 2024-01-01T00:00:00Z
```

## Benefits

### 1. **Immediate Access**
- Owner can log in and start using the system right away
- No need to manually create employee record
- No need to "enable login" for owner

### 2. **Full Permissions**
- Owner automatically has Administrator role
- Access to all modules and features
- Can manage employees, stores, inventory, etc.

### 3. **Proper User-Employee Linkage**
- `userId` field is set during creation
- Owner account is linked to employee record
- Single identity across main and tenant databases

### 4. **Consistent with System Design**
- Follows the same pattern as "Enable Login" feature
- Maintains referential integrity
- Proper audit trail with `hiredAt` timestamp

## Error Handling

### Graceful Degradation
If employee creation fails:
- Signup still succeeds (user and tenant are created)
- Error is logged but doesn't block account creation
- User receives success message
- Fix script can be run later

### Retry Logic
- 3 attempts to verify role table exists
- 1-second delay between retries
- Prevents race conditions with migrations

### Cleanup on Failure
- Tenant database client is always disconnected
- No orphaned connections
- Resources properly released

## Fix Script

If employee creation fails during signup, run:
```bash
npx tsx scripts/fix-missing-owner-employees-after-signup.ts
```

This script:
- Finds tenants without owner employee records
- Creates missing employee records
- Links them to owner user accounts
- Assigns Administrator role

## Testing Checklist

### New Signup
- [ ] Sign up with new account
- [ ] Verify employee record created in tenant database
- [ ] Check `userId` is linked to user account
- [ ] Confirm Administrator role assigned
- [ ] Log in as owner
- [ ] Access admin features (employees, stores, etc.)

### OTP Verification
- [ ] Sign up and verify OTP
- [ ] Verify employee record created
- [ ] Check user linkage
- [ ] Confirm role assignment
- [ ] Log in and test access

### Error Cases
- [ ] Test with slow migrations (should retry)
- [ ] Test with missing role table (should fail gracefully)
- [ ] Verify signup succeeds even if employee creation fails
- [ ] Run fix script to create missing employees

## Database Schema

### Main Database (Users)
```sql
users
  ├── id (linked to employee.userId)
  ├── email
  ├── password
  ├── name
  └── role (USER, ADMIN, SUPER_ADMIN)
```

### Tenant Database (Employees)
```sql
employees
  ├── id
  ├── userId ← links to main DB user.id
  ├── firstName
  ├── lastName
  ├── email
  ├── role (text: "Administrator", "Cashier", etc.)
  ├── roleId ← links to roles.id
  ├── isActive
  └── hiredAt
```

## Code References

### Implementation Files
- `/app/api/auth/signup/route.ts` - Direct signup with employee creation
- `/app/api/auth/verify-otp/route.ts` - OTP verification with employee creation
- `/lib/tenant-database-manager.ts` - RBAC seeding includes Administrator role

### Related Scripts
- `/scripts/fix-missing-owner-employees-after-signup.ts` - Fix missing employees
- `/scripts/seed-default-accounts.ts` - Seed chart of accounts for existing tenants

## Related Documentation
- [OWNER_EMPLOYEE_QUICK_REF.md](./OWNER_EMPLOYEE_QUICK_REF.md) - Quick reference guide
- [EMPLOYEES_MODULE_ADDITION.md](./EMPLOYEES_MODULE_ADDITION.md) - Employee system overview
- [PERMISSION_SYSTEM_QUICK_REF.md](./PERMISSION_SYSTEM_QUICK_REF.md) - RBAC details

## Changelog

### v1.0.1 (Current)
- ✅ Automatic owner employee creation during signup
- ✅ Automatic owner employee creation during OTP verification
- ✅ Administrator role assignment
- ✅ User-employee linkage on creation
- ✅ Retry logic for table verification
- ✅ Graceful error handling
- ✅ Fix script for missing employees

### Future Improvements
- [ ] Add employee creation status to signup response
- [ ] Include employee ID in success message
- [ ] Add API endpoint to check employee linkage
- [ ] Send welcome email with employee details
- [ ] Add onboarding flow for new owners
