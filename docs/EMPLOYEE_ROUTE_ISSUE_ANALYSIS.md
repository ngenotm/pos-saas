# Employee Route Analysis

## Issue Found

The GET endpoint in `/api/tenant/employees/[id]/route.ts` has an incorrect relation reference.

### ❌ **Current Code (Lines 32-48)**

```typescript
const employee = await tenantDb.employee.findUnique({
  where: { id: params.id },
  include: {
    roleRef: {
      select: {
        id: true,
        name: true,
        description: true,
      },
    },
    stores: {  // ❌ WRONG - This relation doesn't exist
      select: {
        id: true,
        name: true,
        city: true,
      },
    },
  },
})
```

### 📋 **Schema Analysis**

Looking at the Employee model in `schema-tenant.prisma` (lines 536-576):

```prisma
model Employee {
  id              String    @id @default(cuid())
  userId          String?   @unique
  firstName       String
  lastName        String
  email           String?   @unique
  phone           String?
  roleId          String?
  role            String
  hourlyRate      Decimal?  @db.Decimal(10, 2)
  isActive        Boolean   @default(true)
  hiredAt         DateTime?
  allowedStoreIds String[]  @default([])  // ⚠️ Array of IDs, not a relation
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt

  roleRef         Role?     @relation(fields: [roleId], references: [id])
  // ... other relations (no stores relation)
}
```

**Key Points:**
1. ✅ `roleRef` relation exists - this is correct
2. ❌ `stores` relation does NOT exist
3. ⚠️ `allowedStoreIds` is a `String[]` array, not a Prisma relation
4. 📝 There's no `EmployeeAllowedStore` junction table

### ✅ **Solution Options**

#### **Option 1: Remove the stores include (Simple)**
Just fetch the employee with roleRef only, and let the frontend handle store lookups if needed.

```typescript
const employee = await tenantDb.employee.findUnique({
  where: { id: params.id },
  include: {
    roleRef: {
      select: {
        id: true,
        name: true,
        description: true,
      },
    },
  },
})
```

#### **Option 2: Fetch stores separately (More complete)**
Fetch the employee first, then fetch the related stores based on `allowedStoreIds`.

```typescript
const employee = await tenantDb.employee.findUnique({
  where: { id: params.id },
  include: {
    roleRef: {
      select: {
        id: true,
        name: true,
        description: true,
      },
    },
  },
})

if (!employee) {
  return NextResponse.json(
    { error: 'Employee not found' },
    { status: 404 }
  )
}

// Fetch allowed stores if there are any
let allowedStores = []
if (employee.allowedStoreIds && employee.allowedStoreIds.length > 0) {
  allowedStores = await tenantDb.store.findMany({
    where: {
      id: {
        in: employee.allowedStoreIds,
      },
    },
    select: {
      id: true,
      name: true,
      city: true,
    },
  })
}

return NextResponse.json({
  ...employee,
  allowedStores,
})
```

#### **Option 3: Create a proper relation (Database schema change)**
This would require modifying the Prisma schema to add a junction table:

```prisma
model Employee {
  // ... existing fields
  allowedStores EmployeeAllowedStore[]
}

model EmployeeAllowedStore {
  id         String   @id @default(cuid())
  employeeId String
  storeId    String
  createdAt  DateTime @default(now())
  
  employee Employee @relation(fields: [employeeId], references: [id], onDelete: Cascade)
  store    Store    @relation(fields: [storeId], references: [id], onDelete: Cascade)
  
  @@unique([employeeId, storeId])
  @@index([employeeId])
  @@index([storeId])
  @@map("employee_allowed_stores")
}
```

**Note:** This would require a migration and data migration to move from `allowedStoreIds` array to the junction table.

## Recommendation

**Use Option 2** - Fetch stores separately. This provides complete data for the frontend without requiring schema changes.

### Benefits:
- ✅ Works with existing schema
- ✅ Returns all needed data
- ✅ No breaking changes
- ✅ Clean separation of concerns
- ✅ Type-safe

### Impact on Frontend:
The `[id]/page.tsx` will receive:
```typescript
{
  id: string,
  firstName: string,
  lastName: string,
  email: string,
  // ... other employee fields
  roleRef: { id, name, description },
  allowedStores: [  // NEW - properly populated
    { id, name, city },
    { id, name, city }
  ]
}
```

The frontend code in `app/dashboard/employees/[id]/page.tsx` (lines 315-330) is already expecting this structure!

## Files to Update

1. ✅ `app/api/tenant/employees/[id]/route.ts` - Fix GET endpoint
2. 📋 `app/dashboard/employees/[id]/page.tsx` - Already correctly structured (expecting `allowedStores`)
