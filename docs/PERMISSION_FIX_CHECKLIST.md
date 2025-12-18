# Permission Fix Verification Checklist

## Pre-Check: Current State
- [ ] Can you access `/dashboard`? (Yes/No)
- [ ] Can you access `/dashboard/products`? (Getting "Access Denied")
- [ ] Are you logged in? (Yes/No)

## Step 1: Clear Browser Cache
- [ ] Press `Ctrl+Shift+Delete` (Windows) or `Cmd+Shift+Delete` (Mac)
- [ ] Select "Cached images and files"
- [ ] Clear cache
- [ ] Close browser completely
- [ ] Reopen browser

## Step 2: Check Browser Console
- [ ] Open browser console (`F12` or `Ctrl+Shift+I`)
- [ ] Go to Console tab
- [ ] Navigate to `/dashboard/products`
- [ ] Look for this output:
  ```
  === PERMISSIONS DEBUG ===
  Permissions loading: false
  Permissions object: [Object]
  Can access 'products' module: true
  Available modules: [Array]
  ========================
  ```

### Expected Console Output:
```javascript
// Should see:
Permissions object: {
  roleId: "fallback" or "no-role",
  roleName: "Limited Access" or "No Role Assigned",
  permissions: {
    dashboard: { canView: true, ... },
    products: { canView: true, canCreate: true, ... },
    inventory: { ... },
    // ... more modules
  }
}

Can access 'products' module: true
Available modules: ["dashboard", "products", "inventory", "orders", ...]
```

## Step 3: Verify Page Access
- [ ] Products page loads (no "Access Denied" message)
- [ ] You can see the products table
- [ ] You can see the "Add Product" button
- [ ] You can see the search bar
- [ ] Page says "Manage your product catalog"

## Step 4: Test Functionality
- [ ] Click "Add Product" button - dialog opens
- [ ] Search for a product - search works
- [ ] Click edit icon on a product - edit dialog opens
- [ ] Pagination works (if you have multiple pages)

## Step 5: Check Network Tab
- [ ] Open Network tab in browser console
- [ ] Refresh the page
- [ ] Look for `/api/auth/permissions` request
- [ ] Click on it
- [ ] Check the Response tab

### Expected Response:
```json
{
  "success": true,
  "permissions": {
    "roleId": "no-role",
    "roleName": "No Role Assigned",
    "permissions": {
      "dashboard": { "canView": true, "canCreate": false, ... },
      "products": { "canView": true, "canCreate": true, ... },
      ...
    }
  }
}
```

## Troubleshooting

### ❌ Still showing "Access Denied"
1. Check console for errors
2. Verify permissions API response includes 'products'
3. Hard refresh: `Ctrl+F5` (Windows) or `Cmd+Shift+R` (Mac)
4. Try incognito/private browsing mode
5. Check if server is running

### ❌ Console shows `Can access 'products' module: false`
1. Check permissions object structure
2. Verify `permissions.permissions.products` exists
3. Check `permissions.permissions.products.canView` is true
4. If false, check API response

### ❌ API returns error
1. Check server console for errors
2. Verify you're logged in: `/api/tenant/current` should work
3. Check database connection
4. Verify employee record exists

### ❌ Permissions object is null/undefined
1. Check PermissionsProvider is wrapping the app
2. Verify it's in the dashboard layout
3. Check for JavaScript errors in console
4. Refresh the page

## Database Check (Optional - For Developers)

If you have database access, run these queries on your tenant database:

```sql
-- Check if modules table exists
SELECT COUNT(*) FROM modules;

-- Check if roles table exists  
SELECT COUNT(*) FROM roles;

-- Check if your employee has a role
SELECT e.name, e."roleId", r.name as role_name
FROM employees e
LEFT JOIN roles r ON e."roleId" = r.id
WHERE e."userId" = 'YOUR_USER_ID';

-- Check available modules
SELECT * FROM modules WHERE "isActive" = true;

-- Check role permissions (if role is assigned)
SELECT m.name as module, rm."canRead", rm."canWrite", rm."canDelete"
FROM role_modules rm
JOIN modules m ON rm."moduleId" = m.id
WHERE rm."roleId" = 'YOUR_ROLE_ID';
```

## Success Criteria ✅

All of these should be true:
- ✅ Console shows `Can access 'products' module: true`
- ✅ Products page loads without "Access Denied"
- ✅ Products table is visible
- ✅ "Add Product" button is visible and clickable
- ✅ Can view/edit products
- ✅ No JavaScript errors in console
- ✅ API returns successful response with permissions

## Next Actions

### If Everything Works ✅
1. Test other pages (inventory, orders, customers, etc.)
2. Check if they also work
3. If any page shows "Access Denied", add that module to fallback permissions

### If Still Not Working ❌
1. Share the console output (copy and paste)
2. Share the API response from Network tab
3. Check if there are any errors in server logs
4. Verify the changes were saved and server was restarted

## Files Changed
- ✅ `/app/api/auth/permissions/route.ts` - Added fallback permissions
- ✅ `/components/auth/PermissionsProvider.tsx` - Added fallback permissions
- ✅ `/app/dashboard/products/page.tsx` - Added debug logging

## Rollback (If Needed)
If you need to revert changes:
```bash
git diff HEAD -- app/api/auth/permissions/route.ts
git diff HEAD -- components/auth/PermissionsProvider.tsx
git diff HEAD -- app/dashboard/products/page.tsx

# To revert
git checkout HEAD -- <file_path>
```

---

**Remember**: The fix provides fallback permissions. For production, you should:
1. Run the role-based access control migration on all tenant databases
2. Assign appropriate roles to all employees
3. This ensures proper permission management

**Support**: If issues persist, check `/docs/PERMISSION_SYSTEM_QUICK_REF.md` for more debugging tips.
