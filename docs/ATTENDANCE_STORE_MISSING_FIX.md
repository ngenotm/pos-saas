# Store Missing Issue - Attendance Page Fix

## 🐛 Issue Identified

The attendance page was not loading stores, showing "store missing" error or empty store dropdown.

## 🔍 Root Cause

The stores were not loading because:

1. **Missing `tenantId` parameter**: The `/api/tenant/stores` endpoint requires a `tenantId` query parameter, but the fetch call wasn't passing it
2. **Session timing issue**: `fetchStores()` was being called before the session was fully loaded

## ✅ Fixes Applied

### Fix 1: Added `tenantId` Parameter to Store Fetch

**File:** `app/dashboard/attendance/page.tsx`

**Before:**
```typescript
const fetchStores = async () => {
  try {
    const response = await fetch("/api/tenant/stores") // ❌ Missing tenantId
    if (response.ok) {
      const data = await response.json()
      setStores(data.stores || [])
    }
  } catch (error) {
    console.error("Error fetching stores:", error)
  }
}
```

**After:**
```typescript
const fetchStores = async () => {
  if (!session?.user?.tenantId) {
    console.warn("No tenant ID available")
    return
  }

  try {
    const response = await fetch(`/api/tenant/stores?tenantId=${session.user.tenantId}`) // ✅ Added tenantId
    if (response.ok) {
      const data = await response.json()
      setStores(data.stores || [])
    } else {
      console.error("Failed to fetch stores:", response.status, response.statusText)
    }
  } catch (error) {
    console.error("Error fetching stores:", error)
  }
}
```

### Fix 2: Wait for Session Before Fetching

**Before:**
```typescript
useEffect(() => {
  fetchEmployees()
  fetchStores() // ❌ Runs immediately, session might not be ready
}, [])
```

**After:**
```typescript
useEffect(() => {
  if (session?.user?.tenantId) { // ✅ Only fetch when session is ready
    fetchEmployees()
    fetchStores()
  }
}, [session?.user?.tenantId]) // ✅ Re-run when tenantId becomes available
```

## 📋 Why These Changes Fix the Issue

### Problem 1: API Endpoint Requirements

The `/api/tenant/stores` endpoint has this code:
```typescript
const tenantId = searchParams.get("tenantId")

if (!tenantId) {
  return NextResponse.json(
    { error: "Tenant ID is required" },
    { status: 400 }
  )
}
```

Without passing `tenantId`, the API returns a 400 error and stores array is empty.

### Problem 2: Session Loading Timing

When the component first mounts:
1. `session` is initially `undefined` or `loading`
2. `useEffect` runs and calls `fetchStores()`
3. `session.user.tenantId` is `undefined`
4. API call fails

**Solution:** Wait for session to load before fetching

## 🧪 Testing

### Test Steps

1. **Refresh the attendance page:**
   ```
   http://localhost:3000/dashboard/attendance
   ```

2. **Check console logs:**
   - Should see successful store fetch
   - No "Tenant ID is required" errors
   - No "No tenant ID available" warnings

3. **Verify store dropdown:**
   - Store filter dropdown should be populated
   - Should show available stores
   - "All Stores" option should appear

4. **Check Network tab (F12):**
   ```
   GET /api/tenant/stores?tenantId=[TENANT_ID]
   Status: 200 OK
   Response: { stores: [...], pagination: {...} }
   ```

### Expected Behavior

✅ Stores load when page loads  
✅ Store dropdown is populated  
✅ Can filter attendance by store  
✅ No "store missing" errors  
✅ Console shows successful fetch  

## 🔍 Similar Issues in Other Pages

This same pattern may need to be fixed in other pages that fetch stores. Check for:

```typescript
// ❌ Bad pattern - missing tenantId
fetch("/api/tenant/stores")

// ✅ Good pattern - includes tenantId
fetch(`/api/tenant/stores?tenantId=${session.user.tenantId}`)
```

### Pages to Check

- [ ] `/dashboard/orders`
- [ ] `/dashboard/pos-devices`
- [ ] `/dashboard/employees`
- [ ] `/dashboard/inventory`
- [ ] `/dashboard/reports`

## 📝 API Endpoint Comparison

### Employees Endpoint (No Query Param Needed)
```typescript
// /api/tenant/employees/route.ts
const tenantId = session.user.tenantId // ✅ Gets from session
```

### Stores Endpoint (Query Param Required)
```typescript
// /api/tenant/stores/route.ts
const tenantId = searchParams.get("tenantId") // ❌ Needs query param

if (!tenantId) {
  return NextResponse.json(
    { error: "Tenant ID is required" },
    { status: 400 }
  )
}
```

**Recommendation:** Consider standardizing all tenant endpoints to get `tenantId` from session for consistency.

## 🔧 Quick Fix Template

If you encounter this issue in other pages:

```typescript
// 1. Add session check to fetch function
const fetchStores = async () => {
  if (!session?.user?.tenantId) {
    console.warn("No tenant ID available")
    return
  }

  try {
    const response = await fetch(`/api/tenant/stores?tenantId=${session.user.tenantId}`)
    if (response.ok) {
      const data = await response.json()
      setStores(data.stores || [])
    } else {
      console.error("Failed to fetch stores:", response.status)
    }
  } catch (error) {
    console.error("Error fetching stores:", error)
  }
}

// 2. Wait for session in useEffect
useEffect(() => {
  if (session?.user?.tenantId) {
    fetchStores()
  }
}, [session?.user?.tenantId])
```

## 📚 Related Files

- `app/dashboard/attendance/page.tsx` - Fixed attendance page
- `app/api/tenant/stores/route.ts` - Stores API endpoint
- `app/api/tenant/employees/route.ts` - Employees API (for comparison)

## ✅ Summary

**Issue:** Stores not loading in attendance page  
**Cause:** Missing `tenantId` parameter and session timing  
**Fix:** Add `tenantId` to API call and wait for session  
**Impact:** High - Affects store filtering functionality  
**Status:** ✅ Fixed  

---

**Date:** December 18, 2025  
**Files Modified:** 1  
**Lines Changed:** ~15 lines  
**Testing:** Ready for verification
