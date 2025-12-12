# Employee Store Access Control

## Overview

Simple store access control system that allows you to restrict which stores an employee can see and work with.

## How It Works

Each employee has an `allowedStoreIds` field:
- **Empty array `[]`** = Employee can access **ALL stores** (default)
- **Array with store IDs `['store1', 'store2']`** = Employee can only access those specific stores

## Setup

### 1. Run the Migration

```bash
# PowerShell
.\migrate-employee-allowed-stores.ps1

# Or batch file
migrate-employee-allowed-stores.bat

# Or directly
npx tsx scripts/migrate-employee-allowed-stores.ts
```

### 2. Regenerate Prisma Client

```bash
npx prisma generate --schema=prisma/schema-tenant.prisma
```

### 3. Restart Dev Server

```bash
npm run dev
```

## Usage

### Setting Allowed Stores for an Employee

#### Option 1: Direct Database Update (Recommended for bulk updates)

```typescript
// Restrict employee to specific stores
await tenantPrisma.employee.update({
  where: { id: 'employee_id' },
  data: {
    allowedStoreIds: ['store1_id', 'store2_id']
  }
})

// Grant access to all stores (remove restrictions)
await tenantPrisma.employee.update({
  where: { id: 'employee_id' },
  data: {
    allowedStoreIds: []
  }
})
```

#### Option 2: In Employee Management UI

Add a multi-select field in your employee edit form:

```tsx
<FormField
  control={form.control}
  name="allowedStoreIds"
  render={({ field }) => (
    <FormItem>
      <FormLabel>Allowed Stores (leave empty for all)</FormLabel>
      <FormControl>
        <MultiSelect
          options={allStores}
          selected={field.value || []}
          onChange={field.onChange}
        />
      </FormControl>
      <FormDescription>
        If empty, employee can access all stores. 
        Otherwise, only selected stores.
      </FormDescription>
    </FormItem>
  )}
/>
```

### How Store Filtering Works

When an employee logs in:

1. **Store Selector Dropdown**: Only shows stores they have access to
2. **API Calls**: Automatically filtered to allowed stores
3. **Data Queries**: Journal entries, orders, etc. filtered by accessible stores

### API Changes

The `/api/tenant/stores` endpoint now automatically filters stores:

```typescript
// Before (shows all stores)
GET /api/tenant/stores?tenantId=xxx

// After (shows only allowed stores)
GET /api/tenant/stores?tenantId=xxx
// Returns only stores in employee's allowedStoreIds
// Or all stores if allowedStoreIds is empty
```

### Helper Functions

Use these helper functions in your code:

```typescript
import { 
  getAllowedStores, 
  hasStoreAccess,
  getStoreAccessFilter 
} from '@/lib/employee-store-access'

// Get all stores employee can access
const stores = await getAllowedStores(tenantPrisma, employeeId)

// Check if employee can access a specific store
const canAccess = await hasStoreAccess(tenantPrisma, employeeId, storeId)

// Get filter for Prisma queries
const employee = await tenantPrisma.employee.findUnique({
  where: { id: employeeId },
  select: { allowedStoreIds: true }
})
const filter = getStoreAccessFilter(employee?.allowedStoreIds)
// Use in queries: where: { ...filter, ...otherConditions }
```

## Examples

### Example 1: Admin/Manager (Access All Stores)

```typescript
{
  id: 'emp_1',
  firstName: 'John',
  lastName: 'Manager',
  allowedStoreIds: []  // Empty = access all stores
}
```

**Result**: Sees all stores in dropdown, can work with data from any store.

### Example 2: Store-Specific Employee

```typescript
{
  id: 'emp_2',
  firstName: 'Jane',
  lastName: 'Cashier',
  allowedStoreIds: ['store_downtown']  // Only one store
}
```

**Result**: Only sees "Downtown Store" in dropdown, can only work with that store's data.

### Example 3: Multi-Store Employee

```typescript
{
  id: 'emp_3',
  firstName: 'Bob',
  lastName: 'Supervisor',
  allowedStoreIds: ['store_north', 'store_south']  // Two stores
}
```

**Result**: Sees "North Store" and "South Store" in dropdown, can switch between them.

## Migration Details

The migration:
- ✅ Adds `allowedStoreIds TEXT[]` column to `employees` table
- ✅ Sets default to empty array `'{}'`
- ✅ Safe to run multiple times (checks if column exists)
- ✅ All existing employees default to access all stores

## Database Schema

```sql
-- Column added to employees table
ALTER TABLE employees 
ADD COLUMN "allowedStoreIds" TEXT[] NOT NULL DEFAULT '{}';
```

## Troubleshooting

### Employee can't see any stores

Check their `allowedStoreIds`:

```typescript
const employee = await tenantPrisma.employee.findUnique({
  where: { userId: session.user.id },
  select: { allowedStoreIds: true }
})
console.log('Allowed stores:', employee?.allowedStoreIds)
```

If `allowedStoreIds` contains invalid store IDs, update it:

```typescript
await tenantPrisma.employee.update({
  where: { id: employeeId },
  data: { allowedStoreIds: [] }  // Reset to all stores
})
```

### Changes not taking effect

1. Regenerate Prisma client: `npx prisma generate --schema=prisma/schema-tenant.prisma`
2. Restart dev server
3. Clear browser cache / hard refresh

## Benefits

✅ **Simple**: Just an array field on Employee model
✅ **Flexible**: Empty = all stores, populated = specific stores
✅ **No Extra Tables**: No complex join tables or permissions
✅ **Fast**: Array field indexed, minimal query overhead
✅ **Easy to Manage**: Update array directly or through UI

## Future Enhancements

Possible improvements:
- Bulk assign stores to multiple employees
- Store groups/categories for easier assignment
- Audit log of store access changes
- Time-based store access (access from/to dates)
