# Stock Adjustment - Blank Dropdowns Troubleshooting

## Issue
Store and Product dropdowns appear blank/empty in the stock adjustment dialog.

## Root Causes & Solutions

### 1. **API Not Returning Data**

#### Check API Endpoints
Open browser console (F12) and look for the API calls:

```
Fetching products from API...
Products response status: 200
Products data received: { products: [...] }
Products array length: 5
```

If you see errors like:
- `401 Unauthorized` → Not logged in or session expired
- `403 Forbidden` → No permission to access
- `404 Not Found` → API endpoint doesn't exist
- `500 Server Error` → Backend error

**Solution:**
- Check if user is logged in
- Verify user has tenant selected
- Check API routes exist at `/api/tenant/products` and `/api/tenant/stores`
- Check server logs for errors

### 2. **Wrong Data Structure**

The API might return data in a different format than expected.

**Expected Format:**
```json
{
  "products": [
    { "id": "1", "name": "Product 1", "sku": "SKU001", "stock": 10 }
  ]
}
```

```json
{
  "stores": [
    { "id": "1", "name": "Store 1" }
  ]
}
```

**Solution:**
Check console logs to see actual data structure:
```
Products data received: {...}
Stores data received: {...}
```

If structure is different, the API response format needs to be fixed.

### 3. **No Data in Database**

The dropdowns will be empty if:
- No stores have been created
- No products have been created

**How to Verify:**
Look at the console logs:
```
Products array length: 0  ← No products!
Stores array length: 0    ← No stores!
```

**Solution:**
1. Navigate to Products page and create at least one product
2. Navigate to Stores page and create at least one store
3. Return to Stock Adjustment page

The page now shows helpful messages:
- "No stores available" in the store dropdown
- "No products available" in the product dropdown
- Helper text explaining what to do

### 4. **Session/Tenant Issues**

If `session?.user?.tenantId` is undefined, the API calls won't be made.

**How to Check:**
Look at console logs:
```
Fetching products and stores...  ← Should see this
```

If you don't see this log, session is not ready or has no tenantId.

**Solution:**
1. Check if user is logged in
2. Verify user has selected a tenant
3. Check if multi-tenancy is set up correctly

### 5. **CORS or Network Issues**

API calls might be blocked by CORS or network issues.

**How to Check:**
- Open Network tab in browser DevTools
- Look for failed requests to `/api/tenant/products` or `/api/tenant/stores`
- Check if requests show "CORS error" or "Failed to fetch"

**Solution:**
- Verify API routes are accessible
- Check CORS configuration
- Ensure running on correct port/URL

## Debugging Steps

### Step 1: Open Browser Console
Press F12 and go to Console tab. Look for:

```
Fetching products and stores...
Fetching products from API...
Products response status: 200
Products data received: {...}
Products array length: X
Fetching stores from API...
Stores response status: 200
Stores data received: {...}
Stores array length: X
```

### Step 2: Check Network Tab
1. Go to Network tab in DevTools
2. Filter by "Fetch/XHR"
3. Look for calls to:
   - `/api/tenant/products`
   - `/api/tenant/stores`
4. Click on each request to see:
   - Status code
   - Response data
   - Request headers

### Step 3: Verify Data
If status is 200 and data looks correct, check:
- Are products and stores arrays actually populated?
- Do objects have required fields (id, name, sku, stock)?

### Step 4: Check React State
Add to console while dialog is open:
```javascript
// In browser console
// Note: This won't work, but shows what you should log in code
```

The page already has debugging, so you should see:
```
Products array length: 0  ← Empty!
Stores array length: 0    ← Empty!
```

## Quick Fixes

### Fix 1: Create Test Data

**Create a Store:**
1. Go to `/dashboard/stores`
2. Click "Add Store"
3. Enter name and details
4. Save

**Create a Product:**
1. Go to `/dashboard/products`
2. Click "Add Product"
3. Enter name, SKU, price, initial stock
4. Save

**Return to Stock Adjustment:**
- Dropdowns should now have options

### Fix 2: Check API Routes

Verify these files exist:
- `/app/api/tenant/products/route.ts`
- `/app/api/tenant/stores/route.ts`

Each should have a GET handler that returns data in correct format.

### Fix 3: Reload Page
Sometimes state gets confused. Try:
1. Close the stock adjustment dialog
2. Refresh the page (F5)
3. Open dialog again

### Fix 4: Clear Browser Cache
If nothing works:
1. Open DevTools
2. Right-click refresh button
3. Select "Empty Cache and Hard Reload"

## Expected Behavior

### When Everything Works:
1. Click "New Adjustment" button
2. Dialog opens
3. Console shows:
   ```
   Fetching products and stores...
   Fetching products from API...
   Products response status: 200
   Products data received: { products: [5 items] }
   Products array length: 5
   Fetching stores from API...
   Stores response status: 200
   Stores data received: { stores: [2 items] }
   Stores array length: 2
   ```
4. Store dropdown shows all stores
5. Product dropdown shows all products with current stock

### When No Data:
1. Click "New Adjustment" button
2. Dialog opens
3. Console shows:
   ```
   Products array length: 0
   Stores array length: 0
   ```
4. Store dropdown shows "No stores available"
5. Product dropdown shows "No products available"
6. Helper text explains what to do

## API Response Examples

### Products API (`/api/tenant/products`)

**Success Response:**
```json
{
  "products": [
    {
      "id": "prod_123",
      "name": "Laptop",
      "sku": "LAP-001",
      "stock": 15,
      "price": 999.99
    },
    {
      "id": "prod_456",
      "name": "Mouse",
      "sku": "MOU-001",
      "stock": 50,
      "price": 29.99
    }
  ]
}
```

**Error Response:**
```json
{
  "error": "Unauthorized"
}
```

### Stores API (`/api/tenant/stores`)

**Success Response:**
```json
{
  "stores": [
    {
      "id": "store_123",
      "name": "Main Warehouse"
    },
    {
      "id": "store_456",
      "name": "Retail Store"
    }
  ]
}
```

## Console Logs to Look For

### Good Signs ✅
```
Fetching products and stores...
Fetching products from API...
Products response status: 200
Products data received: { products: Array(5) }
Products array length: 5
Fetching stores from API...
Stores response status: 200
Stores data received: { stores: Array(2) }
Stores array length: 2
```

### Warning Signs ⚠️
```
Products array length: 0
Stores array length: 0
```
→ No data in database

### Error Signs ❌
```
Products response status: 401
Products API error: { error: "Unauthorized" }
Error fetching products: Error: Unauthorized
```
→ Authentication issue

```
Products response status: 500
Products API error: { error: "Database connection failed" }
```
→ Server error

## Common Solutions Summary

| Problem | Solution |
|---------|----------|
| Empty dropdowns | Create stores and products first |
| 401 Unauthorized | Log in again / check session |
| 500 Server Error | Check server logs / database connection |
| Wrong data format | Fix API response structure |
| Not loading at all | Check useEffect dependencies / session |
| Data not updating | Hard refresh / clear cache |

## Still Not Working?

If dropdowns are still blank after trying all solutions:

1. **Check the actual API responses** in Network tab
2. **Copy the response data** and compare with expected format
3. **Check if tenant isolation** is working correctly
4. **Verify database** has data for the current tenant
5. **Check permissions** - user might not have access to products/stores

## Files to Check

1. `/app/dashboard/stock-adjustment/page.tsx` - This page
2. `/app/api/tenant/products/route.ts` - Products API
3. `/app/api/tenant/stores/route.ts` - Stores API
4. Database tenant-specific tables

## Testing Checklist

- [ ] Browser console shows "Fetching..." logs
- [ ] Network tab shows successful API calls (200 status)
- [ ] Products API returns array with data
- [ ] Stores API returns array with data
- [ ] Database has products for current tenant
- [ ] Database has stores for current tenant
- [ ] User has permission to view products/stores
- [ ] Session has valid tenantId
- [ ] No React errors in console
- [ ] Dropdowns populate after data loads
