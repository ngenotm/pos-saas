# Permission Access Denied Fix

## Issue Summary
The products page (and potentially other pages) were showing "Access Denied" messages even for authenticated users. This was caused by insufficient fallback permissions when employees don't have roles assigned.

## Root Cause
The permission system has three levels:
1. **Database-driven permissions**: When employees have roles assigned with specific module permissions
2. **API fallback permissions**: When employees exist but have no role assigned
3. **Client fallback permissions**: When the permissions API fails

The issue was that both fallback levels only provided access to 'dashboard' and 'employee-management' modules, but NOT to essential modules like 'products', 'inventory', 'orders', etc.

## Changes Made

### 1. API Fallback Permissions (`app/api/auth/permissions/route.ts`)
Updated the fallback permissions when an employee has no role assigned to include all essential modules:
- dashboard (view only)
- products (full access)
- inventory (full access)
- orders (full access)
- customers (full access)
- suppliers (limited access)
- reports (view only)
- settings (view only)
- user_management (view only)
- employees (limited access)
- financial (limited access)
- promotions (full access)
- sync (view only)

### 2. Client Fallback Permissions (`components/auth/PermissionsProvider.tsx`)
Updated both fallback scenarios:
- Network error fallback
- API failure fallback

Both now include access to essential modules: dashboard, products, inventory, orders, customers, and employees.

### 3. Added Debug Logging (`app/dashboard/products/page.tsx`)
Added a useEffect hook to log permissions information to the console for debugging:
```typescript
useEffect(() => {
  console.log("=== PERMISSIONS DEBUG ===")
  console.log("Permissions loading:", permissionsLoading)
  console.log("Permissions object:", permissions)
  console.log("Can access 'products' module:", canAccessModule('products'))
  if (permissions) {
    console.log("Available modules:", Object.keys(permissions.permissions || {}))
  }
  console.log("========================")
}, [permissions, permissionsLoading, canAccessModule])
```

## How It Works

### Module Guard
The `ModuleGuard` component checks if a user has `view` permission for a module:
```tsx
<ModuleGuard moduleId="products">
  {/* Content only shown if user can view products */}
</ModuleGuard>
```

### Permission Guard
The `PermissionGuard` component checks for specific actions:
```tsx
<PermissionGuard moduleId="products" action="create">
  <Button>Add Product</Button>
</PermissionGuard>
```

Supported actions:
- `view` - Can see the module
- `create` - Can create new records
- `update` - Can edit existing records
- `delete` - Can delete records

## Proper Setup (For Production)

### 1. Run the Migration
Ensure the role-based access control migration has been run on all tenant databases:
```bash
# Run on each tenant database
psql -d tenant_database_name -f prisma/migrations/add-role-based-access-control.sql
```

### 2. Assign Roles to Employees
Ensure all employees have roles assigned:
1. Go to Employee Management
2. Edit each employee
3. Assign an appropriate role (Administrator, Store Manager, Cashier, etc.)

### 3. Verify Permissions
Check the browser console on the products page to see:
- Which modules are available
- What permissions are granted
- Whether fallback permissions are being used

## Module Names Reference
When using guards, use these exact module names:
- `dashboard` - Dashboard
- `products` - Products
- `inventory` - Inventory
- `orders` - Orders
- `customers` - Customers
- `suppliers` - Suppliers
- `reports` - Reports
- `settings` - Settings
- `user_management` - User Management
- `employees` - Employees
- `financial` - Financial
- `promotions` - Promotions
- `sync` - Data Sync

## Testing
1. Open the products page
2. Check the browser console (F12)
3. Look for "=== PERMISSIONS DEBUG ===" output
4. Verify that:
   - `permissions.permissions.products` exists
   - `canAccessModule('products')` returns true
   - The page content is visible (not showing "Access Denied")

## Future Improvements
1. Create an admin UI for managing roles and permissions
2. Add a "no role assigned" banner to alert users
3. Implement role assignment during employee creation
4. Add audit logging for permission checks
5. Create a permission testing utility

## Related Files
- `/app/api/auth/permissions/route.ts` - Permission API endpoint
- `/components/auth/PermissionsProvider.tsx` - Client-side permission provider
- `/components/auth/ModuleGuard.tsx` - Module access guard
- `/components/auth/PermissionGuard.tsx` - Action permission guard
- `/hooks/usePermissions.ts` - Permission hooks
- `/lib/role-permissions.ts` - Role and permission definitions
- `/prisma/migrations/add-role-based-access-control.sql` - Database migration
