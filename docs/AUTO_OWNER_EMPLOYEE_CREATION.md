# Automatic Owner Employee Creation on Signup

## Overview
When a new tenant signs up, the system automatically creates an employee record for the owner with the "Administrator" role in the tenant's database. This ensures the owner has an employee profile with full system access from the start.

## Implementation

### Flow Diagram

```
User Signs Up
    ↓
Create User Account (main database)
    ↓
Create Tenant (main database)
    ↓
Create Tenant Database
    ↓
Run Migrations on Tenant Database
    ↓
Create Tenant Membership (main database)
    ↓
✨ CREATE ADMINISTRATOR ROLE (tenant database)
    ↓
✨ CREATE EMPLOYEE RECORD FOR OWNER (tenant database)
    ↓
Return Success
```

## Code Implementation

### File: `app/api/auth/signup/route.ts`

**After the main transaction completes**, the system creates an employee record:

```typescript
// Create employee record for the owner in tenant database
try {
  console.log('👔 Creating employee record for owner in tenant database...')
  
  // Get tenant database client
  const tenantPrisma = TenantDatabaseManager.getTenantClient(
    tenantDatabaseUrl, 
    result.tenant.id
  )

  // First, check if Administrator role exists, create if not
  let adminRole = await tenantPrisma.role.findFirst({
    where: { name: 'Administrator' }
  })

  if (!adminRole) {
    adminRole = await tenantPrisma.role.create({
      data: {
        name: 'Administrator',
        description: 'Full system administrator with all permissions',
        isActive: true,
        isDefault: false,
      }
    })
    console.log('✅ Administrator role created')
  }

  // Split name into first and last name
  const nameParts = name.trim().split(' ')
  const firstName = nameParts[0] || name
  const lastName = nameParts.slice(1).join(' ') || ''

  // Create employee record for the owner
  const ownerEmployee = await tenantPrisma.employee.create({
    data: {
      firstName,
      lastName,
      email,
      role: 'Administrator',
      roleId: adminRole.id,
      isActive: true,
      hiredAt: new Date(),
      userId: result.user.id, // Link to the user account
    }
  })

  console.log('✅ Owner employee record created:', ownerEmployee.id)

  // Disconnect the tenant client after use
  await TenantDatabaseManager.disconnectTenant(result.tenant.id)
} catch (employeeError: any) {
  console.error('⚠️  Error creating owner employee record:', employeeError)
  // Don't fail the entire signup if employee creation fails
  // The owner can still use the system and create an employee record later
}
```

## Key Features

### 1. Administrator Role Creation
- **Role Name**: "Administrator"
- **Description**: "Full system administrator with all permissions"
- **Properties**:
  - `isActive: true`
  - `isDefault: false`
- **Behavior**: Checks if role exists first, creates only if needed

### 2. Employee Record Creation
- **First Name**: Parsed from user's full name (first word)
- **Last Name**: Parsed from user's full name (remaining words)
- **Email**: Same as user's email
- **Role**: "Administrator" (string field for backward compatibility)
- **Role ID**: Links to the Administrator role record
- **Status**: Active (`isActive: true`)
- **Hire Date**: Set to current date/time
- **User Link**: Connected to user account via `userId`

### 3. Name Parsing Logic

```typescript
const nameParts = name.trim().split(' ')
const firstName = nameParts[0] || name
const lastName = nameParts.slice(1).join(' ') || ''
```

**Examples**:
- "John Doe" → firstName: "John", lastName: "Doe"
- "John Michael Doe" → firstName: "John", lastName: "Michael Doe"
- "John" → firstName: "John", lastName: ""

## Error Handling

### Non-Blocking Failure
The employee creation is wrapped in a try-catch block and **does not fail the signup** if it encounters an error:

```typescript
catch (employeeError: any) {
  console.error('⚠️  Error creating owner employee record:', employeeError)
  // Don't fail the entire signup if employee creation fails
  // The owner can still use the system and create an employee record later
}
```

**Reason**: 
- The core signup functionality (user, tenant, membership) should succeed even if employee creation fails
- The owner can manually create their employee record later
- The owner can still access the system through their user account

### Potential Error Scenarios
1. **Role table doesn't exist** - Unlikely after migration, but caught
2. **Employee table doesn't exist** - Unlikely after migration, but caught
3. **Database connection issue** - Rare, but handled gracefully
4. **Validation error** - e.g., email format, required fields

## Database Schema

### Main Database (User & Tenant)
```prisma
model User {
  id       String  @id @default(cuid())
  email    String  @unique
  name     String?
  // ... other fields
}

model Tenant {
  id           String  @id @default(cuid())
  name         String
  databaseUrl  String  @unique
  ownerId      String
  // ... other fields
}

model TenantMember {
  tenantId  String
  userId    String
  role      TenantRole  @default(MEMBER)
  // ... other fields
}
```

### Tenant Database (Employee & Role)
```prisma
model Role {
  id          String  @id @default(cuid())
  name        String  @unique
  description String?
  isActive    Boolean @default(true)
  isDefault   Boolean @default(false)
  // ... other fields
}

model Employee {
  id        String   @id @default(cuid())
  userId    String?  // Links to User in main database
  firstName String
  lastName  String
  email     String?  @unique
  role      String   // Backward compatibility
  roleId    String?  // Links to Role
  isActive  Boolean  @default(true)
  hiredAt   DateTime?
  // ... other fields
}
```

## Benefits

### 1. **Immediate Access**
- Owner has an employee profile immediately after signup
- No manual setup required
- Can start using the system right away

### 2. **Consistent Data**
- Every tenant has at least one employee (the owner)
- Employee records are linked to user accounts
- Role structure is initialized

### 3. **Full Permissions**
- Owner automatically gets Administrator role
- Access to all system features
- Can manage employees, stores, products, etc.

### 4. **Seamless Experience**
- Owner doesn't need to create their own employee record
- Natural flow from signup to system usage
- Reduces onboarding friction

## Testing Checklist

### Sign-up Flow Tests:
- [ ] Sign up with single-word name (e.g., "John")
- [ ] Sign up with two-word name (e.g., "John Doe")
- [ ] Sign up with multi-word name (e.g., "John Michael Doe")
- [ ] Verify employee record is created in tenant database
- [ ] Verify employee has Administrator role
- [ ] Verify employee is linked to user account (userId)
- [ ] Verify employee is active (isActive: true)
- [ ] Verify hire date is set to signup date

### Role Creation Tests:
- [ ] Verify Administrator role is created if it doesn't exist
- [ ] Verify Administrator role is reused if it already exists
- [ ] Verify role has correct properties (isActive, isDefault)

### Error Handling Tests:
- [ ] Simulate employee creation failure
- [ ] Verify signup still succeeds
- [ ] Verify user can log in despite missing employee record
- [ ] Verify owner can manually create employee record later

### Integration Tests:
- [ ] Owner can log in after signup
- [ ] Owner can access dashboard
- [ ] Owner can view employees page
- [ ] Owner's employee record appears in employees list
- [ ] Owner can create additional employees
- [ ] Owner can enable login for other employees

## Logging

The implementation includes comprehensive logging:

```
👔 Creating employee record for owner in tenant database...
✅ Administrator role created (if new)
✅ Owner employee record created: <employee-id>
```

On error:
```
⚠️  Error creating owner employee record: <error-message>
```

## Related Files

- `app/api/auth/signup/route.ts` - Main signup endpoint with employee creation
- `lib/tenant-database-manager.ts` - Manages tenant database connections
- `prisma/schema-tenant.prisma` - Tenant database schema (Employee, Role)
- `components/tenant-signup-form.tsx` - Signup form component

## Migration Notes

### For Existing Tenants
Existing tenants who signed up before this feature was implemented **will not** automatically have an owner employee record. Options:

1. **Manual Creation**: Owner creates their own employee record
2. **Migration Script**: Run a script to create owner employee records for all existing tenants
3. **Auto-Create on Login**: Create employee record on first login if missing

### Migration Script Example
```typescript
// scripts/create-owner-employees.ts
async function createOwnerEmployees() {
  const tenants = await mainPrisma.tenant.findMany({
    include: { owner: true }
  })

  for (const tenant of tenants) {
    const tenantDb = TenantDatabaseManager.getTenantClient(
      tenant.databaseUrl,
      tenant.id
    )

    // Check if owner employee exists
    const ownerEmployee = await tenantDb.employee.findFirst({
      where: { userId: tenant.ownerId }
    })

    if (!ownerEmployee) {
      // Create employee record for owner
      // ... similar logic as signup
    }
  }
}
```

## Summary

**Automatic owner employee creation** ensures:
- ✅ Immediate system access for new owners
- ✅ Consistent data structure across all tenants
- ✅ Administrator role is properly initialized
- ✅ Owner has full permissions from day one
- ✅ Seamless onboarding experience
- ✅ Non-blocking error handling (signup succeeds even if employee creation fails)

This feature reduces friction in the signup process and ensures owners can start using the system immediately without additional setup steps.
