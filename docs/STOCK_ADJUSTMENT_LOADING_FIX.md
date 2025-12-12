# Stock Adjustment Loading Issue - Fix

## Problem
The stock adjustment page was stuck on the loading spinner and never displaying the content.

## Root Causes

### 1. **useEffect Dependency Issues**
**Problem:** The `fetchData` function was being called in useEffect with dependencies on `session`, `currentPage`, and `searchTerm`, but `fetchData` itself wasn't in the dependency array. This could cause:
- React warnings about missing dependencies
- Unpredictable behavior
- Potential infinite loops

**Original Code:**
```typescript
useEffect(() => {
  if (session?.user?.tenantId) {
    fetchData()  // fetchData not in deps array
  }
}, [session, currentPage, searchTerm])
```

### 2. **Loading State Not Cleared**
**Problem:** If the session check failed or there was no tenantId, `isLoading` would stay `true` forever because it was only set to `false` in the `finally` block of `fetchData`, which wouldn't run if the function was never called.

### 3. **No Session Status Check**
**Problem:** The code didn't check if the session was still loading (`status === 'loading'`), which could cause the fetch functions to run before the session was ready.

### 4. **Inefficient Data Fetching**
**Problem:** Every time `currentPage` or `searchTerm` changed, it was re-fetching products and stores unnecessarily.

## Solutions Applied

### 1. **Split useEffect Hooks**
Separated data fetching into two independent useEffect hooks:

```typescript
// Fetch products and stores once on mount
useEffect(() => {
  if (status === 'loading') return
  if (!session?.user?.tenantId) {
    setIsLoading(false)
    return
  }
  fetchProducts()
  fetchStores()
}, [session?.user?.tenantId, status])

// Fetch adjustments when page or search changes
useEffect(() => {
  if (status === 'loading') return
  if (!session?.user?.tenantId) {
    setIsLoading(false)
    return
  }
  fetchAdjustments()
}, [session?.user?.tenantId, status, currentPage, searchTerm])
```

### 2. **Added Session Status Checks**
Now properly checks if session is loading before attempting to fetch:

```typescript
const { data: session, status } = useSession()

if (status === 'loading') {
  return // Don't fetch anything yet
}
```

### 3. **Improved Loading State Logic**
Better handling of loading states:

```typescript
// Show loading only when session is still loading
if (status === 'loading') {
  return <LoadingSpinner />
}

// Show loading when fetching data (but only if no data yet)
if (isLoading && adjustments.length === 0) {
  return <LoadingSpinner />
}
```

### 4. **Moved isLoading to fetchAdjustments**
Only the adjustments fetch needs to control the page loading state:

```typescript
const fetchAdjustments = async () => {
  try {
    setIsLoading(true)
    // ... fetch logic
  } finally {
    setIsLoading(false)  // Always clear loading
  }
}
```

### 5. **Added Debug Logging**
Temporary console.logs to help diagnose issues:

```typescript
console.log('Fetching adjustments...', { currentPage, searchTerm })
```

## Key Changes

### Before:
```typescript
useEffect(() => {
  if (session?.user?.tenantId) {
    fetchData()  // Fetches everything on every change
  }
}, [session, currentPage, searchTerm])  // Missing fetchData dependency
```

### After:
```typescript
// Products/stores: fetch once
useEffect(() => {
  if (status === 'loading') return
  if (!session?.user?.tenantId) {
    setIsLoading(false)
    return
  }
  fetchProducts()
  fetchStores()
}, [session?.user?.tenantId, status])

// Adjustments: fetch on page/search change
useEffect(() => {
  if (status === 'loading') return
  if (!session?.user?.tenantId) {
    setIsLoading(false)
    return
  }
  fetchAdjustments()
}, [session?.user?.tenantId, status, currentPage, searchTerm])
```

## Benefits

✅ **Prevents Infinite Loops**: Proper dependency management  
✅ **Faster Performance**: Products/stores only fetched once  
✅ **Better UX**: Loading state always resolves  
✅ **Session Handling**: Waits for session before fetching  
✅ **Error Recovery**: Loading state cleared even on error  
✅ **Debuggable**: Console logs help identify issues  

## Testing Checklist

- [ ] Page loads without infinite spinner
- [ ] Data displays correctly after loading
- [ ] Pagination works without re-fetching products
- [ ] Search works without re-fetching products
- [ ] Loading spinner shows during initial load
- [ ] Loading spinner clears after data loads
- [ ] No console errors or warnings
- [ ] Works without session (shows not loading)
- [ ] Browser console shows expected logs

## Debugging

If the page is still stuck loading, check:

1. **Browser Console**: Look for the debug logs
   - "Fetching products and stores..."
   - "Fetching adjustments..."

2. **Network Tab**: Check if API calls are being made
   - `/api/tenant/products`
   - `/api/tenant/stores`
   - `/api/tenant/stock-adjustments`

3. **Session**: Verify session has tenantId
   ```javascript
   console.log(session?.user?.tenantId)
   ```

4. **API Response**: Check if APIs return valid data
   - Should return `{ products: [...] }`
   - Should return `{ stores: [...] }`
   - Should return `{ adjustments: [...], pagination: {...} }`

## Common Issues

### Stuck on Loading Spinner
- **Cause**: API call failing silently
- **Fix**: Check Network tab and server logs

### Flash of Loading Then Content
- **Cause**: Normal behavior on first load
- **Fix**: None needed, this is expected

### Loading Shows Again on Pagination
- **Cause**: `isLoading` triggered on adjustment fetch
- **Fix**: Check `isLoading && adjustments.length === 0` condition

### Re-fetching Too Often
- **Cause**: Incorrect useEffect dependencies
- **Fix**: Verify dependencies match the solution above

## Files Modified

- `/app/dashboard/stock-adjustment/page.tsx` - Fixed useEffect hooks and loading state

## Next Steps

1. Test the page thoroughly
2. Remove console.logs after verifying it works
3. Monitor for any React warnings in console
4. Consider adding React Query for better data fetching
