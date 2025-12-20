# Attendance Page - Improved Fetch Pattern (Following Appointments Pattern)

## 🎯 Changes Applied

Updated the attendance page to follow the same data fetching pattern as the appointments page.

## ✅ Improvements Made

### 1. Added `useSelectedStore` Hook

**File:** `app/dashboard/attendance/page.tsx`

```typescript
import { useSelectedStore } from "@/hooks/use-selected-store"

export default function AttendancePage() {
  const { data: session } = useSession()
  const selectedStoreId = useSelectedStore() // ✅ Added global store selector
  // ...
}
```

**Purpose:** Provides access to the globally selected store (from header/sidebar store selector)

### 2. Simplified `fetchStores` Function

**Before:**
```typescript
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
      console.error("Failed to fetch stores:", response.status, response.statusText)
    }
  } catch (error) {
    console.error("Error fetching stores:", error)
  }
}
```

**After (Following Appointments Pattern):**
```typescript
const fetchStores = async () => {
  if (!session?.user?.tenantId) return

  try {
    const response = await fetch(`/api/tenant/stores?tenantId=${session.user.tenantId}`)
    if (response.ok) {
      const data = await response.json()
      setStores(data.stores || [])
    }
  } catch (error) {
    console.error("Error fetching stores:", error)
  }
}
```

**Changes:**
- ✅ Cleaner early return
- ✅ Removed excessive console logging
- ✅ Matches appointments pattern

### 3. Session-Aware useEffect

**Maintained:**
```typescript
useEffect(() => {
  if (session?.user?.tenantId) {
    fetchEmployees()
    fetchStores()
  }
}, [session?.user?.tenantId])
```

This pattern ensures data is only fetched when the session is ready.

## 📊 Pattern Comparison

### Appointments Pattern (Reference)
```typescript
// ✅ Uses useSelectedStore for global store
const selectedStoreId = useSelectedStore()

// ✅ Early return if no storeId
useEffect(() => {
  const fetchFilters = async () => {
    if (!selectedStoreId) return
    
    try {
      const response = await fetch(`/api/tenant/services?storeId=${selectedStoreId}`)
      if (response.ok) {
        const data = await response.json()
        setServices(data.services || [])
      }
    } catch (error) {
      console.error("Error fetching filters:", error)
    }
  }
  
  fetchFilters()
}, [selectedStoreId])
```

### Attendance Pattern (Updated)
```typescript
// ✅ Also uses useSelectedStore (for future use)
const selectedStoreId = useSelectedStore()

// ✅ Has local store filter (allows "All Stores")
const [selectedStore, setSelectedStore] = useState("all")

// ✅ Early return if no session
useEffect(() => {
  if (session?.user?.tenantId) {
    fetchEmployees()
    fetchStores()
  }
}, [session?.user?.tenantId])
```

## 🔄 Key Differences (By Design)

### Appointments Page
- Uses **global store selector only**
- No "All Stores" option
- Filters services/resources by selected store
- More focused view per store

### Attendance Page
- Uses **both global selector and local filter**
- Has "All Stores" option
- Can view attendance across all stores
- Management/HR focused

**Reason:** Attendance tracking often needs cross-store visibility for management, while appointments are typically store-specific.

## ✅ Summary

**Status:** ✅ Updated to follow appointments pattern while maintaining attendance-specific features

**Key Improvements:**
- ✅ Added `useSelectedStore` hook for consistency
- ✅ Simplified fetch functions
- ✅ Cleaner error handling
- ✅ Session-aware data loading

**Maintained Features:**
- ✅ "All Stores" filter option
- ✅ Store-specific filtering
- ✅ Cross-store attendance view

**Files Modified:**
- `app/dashboard/attendance/page.tsx`

---

**Date:** December 18, 2025  
**Pattern Reference:** `app/dashboard/appointments/page.tsx`  
**Status:** ✅ Complete
