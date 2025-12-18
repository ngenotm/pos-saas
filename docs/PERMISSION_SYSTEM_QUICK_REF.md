# Permission System Quick Reference

## Quick Fix Summary

**Problem**: Products page showing "Access Denied"

**Cause**: Fallback permissions didn't include 'products' module access

**Solution**: Updated fallback permissions in:
1. ✅ `/app/api/auth/permissions/route.ts` - API fallback
2. ✅ `/components/auth/PermissionsProvider.tsx` - Client fallback  
3. ✅ Added debug logging to products page

## Testing the Fix

1. **Open Browser Console** (F12)
2. **Navigate to Products Page** (`/dashboard/products`)
3. **Look for Debug Output**:
   ```
   === PERMISSIONS DEBUG ===
   Permissions loading: false
   Permissions object: { roleId, roleName, permissions: {...} }
   Can access 'products' module: true
   Available modules: ["dashboard", "products", "inventory", ...]
   ========================
   ```

4. **Verify**:
   - ✅ Page loads successfully (no "Access Denied")
   - ✅ `canAccessModule('products')` returns `true`
   - ✅ Products table is visible
   - ✅ Action buttons are visible (if permissions allow)

## Common Issues & Solutions

### Issue: Still showing "Access Denied"

**Check**:
```javascript
// In browser console
console.log(permissions)
console.log(permissions?.permissions?.products)
```

**If undefined**: Clear browser cache and refresh
**If null**: Check network tab for permissions API response
**If false**: Check employee role assignment in database

### Issue: Buttons are hidden

**Check**: PermissionGuard is checking for specific actions
```tsx
// This checks for 'create' permission
<PermissionGuard moduleId="products" action="create">
  <Button>Add Product</Button>
</PermissionGuard>
```

**Solution**: Fallback permissions now grant full access to products

### Issue: Different page showing "Access Denied"

**Solution**: Add that module to fallback permissions in:
- `app/api/auth/permissions/route.ts` (lines ~107-170)
- `components/auth/PermissionsProvider.tsx` (lines ~30-60 and ~73-90)

## Permission Levels Explained

### 1. Database Permissions (Preferred)
Employee → Role → RoleModule → Module permissions

**Check**:
```sql
-- Run on tenant database
SELECT e.name, r.name as role, m.name as module, rm.*
FROM employees e
JOIN roles r ON e."roleId" = r.id
JOIN role_modules rm ON rm."roleId" = r.id
JOIN modules m ON rm."moduleId" = m.id
WHERE e."userId" = 'USER_ID_HERE';
```

### 2. API Fallback (Current)
Used when employee has no role assigned
- Grants access to essential modules
- Provides reasonable default permissions

### 3. Client Fallback (Emergency)
Used when API fails completely
- Prevents app from breaking
- Shows limited functionality

## Module Access Patterns

```tsx
// ✅ Correct: Check view permission for entire page
<ModuleGuard moduleId="products">
  <ProductsPage />
</ModuleGuard>

// ✅ Correct: Check specific action permission
<PermissionGuard moduleId="products" action="create">
  <Button>Add Product</Button>
</PermissionGuard>

// ✅ Correct: Check multiple actions (any)
<PermissionGuard moduleId="products" action={['update', 'delete']}>
  <ActionButtons />
</PermissionGuard>

// ✅ Correct: Check multiple actions (all required)
<PermissionGuard moduleId="products" action={['update', 'delete']} requireAll>
  <DangerousAction />
</PermissionGuard>
```

## Adding New Modules

### 1. Add to Migration
Edit: `prisma/migrations/add-role-based-access-control.sql`
```sql
INSERT INTO "modules" ("name", "displayName", "description", "category", "sortOrder")
VALUES ('new_module', 'New Module', 'Description', 'category', 99);
```

### 2. Add to Fallback (API)
Edit: `app/api/auth/permissions/route.ts`
```typescript
permissions['new_module'] = {
  canView: true,
  canCreate: true,
  canUpdate: true,
  canDelete: false
}
```

### 3. Add to Fallback (Client)
Edit: `components/auth/PermissionsProvider.tsx`
```typescript
'new_module': {
  canView: true,
  canCreate: true,
  canUpdate: true,
  canDelete: false
}
```

### 4. Use in Component
```tsx
import { ModuleGuard } from '@/components/auth/ModuleGuard'

<ModuleGuard moduleId="new_module">
  <NewModulePage />
</ModuleGuard>
```

## Debugging Commands

```javascript
// In browser console
const checkPermissions = () => {
  fetch('/api/auth/permissions')
    .then(r => r.json())
    .then(data => {
      console.table(Object.entries(data.permissions.permissions).map(([module, perms]) => ({
        module,
        view: perms.canView,
        create: perms.canCreate,
        update: perms.canUpdate,
        delete: perms.canDelete
      })))
    })
}

// Run it
checkPermissions()
```

## File Reference

| File | Purpose |
|------|---------|
| `/app/api/auth/permissions/route.ts` | Fetches permissions from database |
| `/components/auth/PermissionsProvider.tsx` | Provides permissions to app |
| `/components/auth/ModuleGuard.tsx` | Guards module access (view) |
| `/components/auth/PermissionGuard.tsx` | Guards action access |
| `/hooks/usePermissions.ts` | Permission hooks |
| `/contexts/PermissionContext.tsx` | Permission context |
| `/lib/role-permissions.ts` | Role definitions |

## Next Steps

1. ✅ **Immediate**: Verify products page works
2. ⏭️ **Short-term**: Assign roles to all employees
3. ⏭️ **Medium-term**: Run migration on all tenant DBs
4. ⏭️ **Long-term**: Create admin UI for role management

---

**Date**: December 6, 2025
**Issue**: Permission access denied on products page
**Status**: ✅ Fixed
