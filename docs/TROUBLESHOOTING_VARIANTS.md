# Troubleshooting: "Failed to add variant"

## Quick Diagnostic Steps

### 1. Check Browser Console (F12)

After clicking "Add Variant", look for these console logs:

```javascript
// Should see:
Adding variant config: { tenantId: "...", templateId: "...", ... }
POST to: /api/tenant/products/{product-id}/variant-configs
Response status: 201 (or error status)
```

**What to check:**
- ✅ Is `productId` present and not undefined?
- ✅ Is `tenantId` present and not undefined?
- ✅ Is `templateId` selected?
- ✅ Are `options` array populated?

### 2. Common Error Messages

#### "Product ID is missing"
**Cause**: `productId` is undefined
**Solution**: Verify you're on the correct URL: `/dashboard/products/[id]/variants`

#### "Tenant ID is missing"  
**Cause**: `tenantId` not loaded
**Solution**: Check if you're logged in and have a tenant selected

#### "Please select a template"
**Cause**: No template selected from dropdown
**Solution**: Make sure you've created templates at `/dashboard/master-variants` first

#### 400/404/500 Error
**Cause**: API error
**Solution**: Check Network tab → Click on the failed request → See Response tab for error details

### 3. Network Tab Investigation

1. Open DevTools (F12)
2. Go to **Network** tab
3. Click "Add Variant"
4. Find the POST request to `variant-configs`
5. Check:
   - **Request Headers**: Should have `Content-Type: application/json`
   - **Request Payload**: Should show your variant data
   - **Response**: Should show error message if failed

### 4. Check if API Route Exists

The API route should be at:
```
app/api/tenant/products/[id]/variant-configs/route.ts
```

Verify this file exists with:
```powershell
Test-Path "app\api\tenant\products\[id]\variant-configs\route.ts"
```

### 5. Common Issues & Fixes

#### Issue: "Template dropdown is empty"
**Fix**: Create templates first
```
1. Go to /dashboard/master-variants
2. Click "Add Template"
3. Create a template (e.g., "Size")
4. Add options (Small, Medium, Large)
5. Save
```

#### Issue: "Options form is empty"
**Fix**: Select a template first - options will populate automatically

#### Issue: "Price adjustment is NaN"
**Fix**: Already fixed - leave empty for 0, or enter a number

#### Issue: "Stock must be a number"
**Fix**: Either leave empty or enter a valid number (no decimals)

### 6. Test the API Directly

Test if the API endpoint is working:

```powershell
# Get variant configs (should return empty array if none exist)
curl http://localhost:3000/api/tenant/products/{product-id}/variant-configs?tenantId={tenant-id}
```

### 7. Check Server Console

If running `npm run dev`, check the terminal for server-side errors:

```
POST variant-configs - Product ID: xxx
POST variant-configs - Body: {...}
Error creating variant configuration: [error details]
```

### 8. Restart Development Server

Sometimes Next.js needs a restart after file changes:

```powershell
# Stop the server (Ctrl+C)
npm run dev
```

### 9. Clear Next.js Cache

If routes aren't working:

```powershell
Remove-Item -Recurse -Force .next
npm run dev
```

### 10. Verify Database Schema

Ensure the tables exist:

```sql
-- Check if tables exist
SELECT table_name 
FROM information_schema.tables 
WHERE table_name IN (
  'variant_templates',
  'variant_options',
  'product_variant_configs',
  'product_variant_options'
);
```

## Expected Behavior

### Successful Flow:
1. Click "Add Variant"
2. Select template from dropdown
3. Options automatically populate
4. Configure prices/SKU/stock
5. Click "Add Variant"
6. See toast: "Variant added successfully"
7. Dialog closes
8. Variant appears in list

### Failed Flow:
1. Click "Add Variant"
2. Toast shows: "Failed to add variant"  
3. Console shows error details
4. Network tab shows HTTP error code

## Debug Checklist

- [ ] Browser console shows "Adding variant config"
- [ ] Product ID is not undefined
- [ ] Tenant ID is not undefined
- [ ] Template is selected
- [ ] Options array has items
- [ ] Network request shows 201 status (success)
- [ ] API route file exists
- [ ] Templates exist in master-variants page
- [ ] Database tables exist
- [ ] Logged in with valid session

## Get More Help

If still failing, provide:
1. Screenshot of browser console errors
2. Screenshot of Network tab request/response
3. Product ID you're trying to add variant to
4. Template you're trying to assign
5. Any error messages from server console

## Quick Fix Commands

```powershell
# Restart dev server
npm run dev

# Clear cache and restart
Remove-Item -Recurse -Force .next ; npm run dev

# Check if API files exist
Get-ChildItem -Path "app\api\tenant\products" -Recurse -Filter "*.ts"

# Verify you're in the right directory
Get-Location
# Should show: D:\NextjsProjects\pos-saas
```

## Success Indicators

✅ Console shows all IDs populated
✅ Network tab shows 201 Created
✅ Toast shows "Variant added successfully"
✅ Variant appears in the list
✅ Dialog closes automatically

## Contact Points

If none of the above works, the issue might be:
1. Database connection problem
2. Prisma schema out of sync
3. Session/authentication issue
4. Missing migration

Run migrations again if needed:
```powershell
npm run migrate:master-variants
```
