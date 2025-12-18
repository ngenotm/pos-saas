# Bills Page - Store Filter Implementation

## Overview
Updated the bills page to filter bills by the active/selected store, matching the pattern used in purchase-orders and sales-orders pages.

## Changes Made

### File: `app/dashboard/bills/page.tsx`

#### 1. Added Import
```typescript
import { useSelectedStore } from "@/hooks/use-selected-store"
```

#### 2. Added Hook Usage
```typescript
const selectedStoreId = useSelectedStore()
```

#### 3. Updated fetchBills Function
Added store filter to API request:
```typescript
if (selectedStoreId) {
  params.append("storeId", selectedStoreId)
}
```

#### 4. Updated useEffect Dependencies
Added `selectedStoreId` to dependency array:
```typescript
useEffect(() => {
  if (tenantId) {
    fetchBills(1, search)
  }
}, [tenantId, selectedStoreId, statusFilter, paymentStatusFilter, dateFrom, dateTo])
```

## How It Works

### Store Selection Flow
1. User selects a store from the store selector in the header
2. `useSelectedStore()` hook returns the selected store ID
3. Bills page automatically refetches bills filtered by that store
4. Only bills belonging to the selected store are displayed

### API Integration
The API endpoint `/api/tenant/bills` already supported `storeId` filtering:
```typescript
const storeId = searchParams.get("storeId")
if (storeId) {
  where.storeId = storeId
}
```

No API changes were required.

## Behavior

### When Store is Selected
- ✅ Shows only bills for the selected store
- ✅ Automatically refetches when store changes
- ✅ Works with existing filters (status, payment status, dates)
- ✅ Maintains pagination

### When No Store is Selected
- ✅ Shows bills from all stores (existing behavior)
- ✅ No filter applied to API request

### Filter Combination
All filters work together:
- **Store Filter** (new)
- Status Filter (DRAFT, POSTED, etc.)
- Payment Status Filter (PENDING, PARTIAL, PAID, etc.)
- Date Range Filter
- Search Filter

## Consistency Across Modules

This implementation matches the pattern used in:

### Purchase Orders
```typescript
const selectedStoreId = useSelectedStore()

// In fetchPurchaseOrders:
if (selectedStoreId) params.append("storeId", selectedStoreId)

// In useEffect:
}, [selectedStoreId, searchTerm, statusFilter, currentPage])
```

### Sales Orders
```typescript
const selectedStoreId = useSelectedStore()

// In fetchSalesOrders:
if (selectedStoreId) params.append("storeId", selectedStoreId)

// In useEffect:
}, [selectedStoreId, searchTerm, statusFilter, currentPage])
```

### Bills (Updated)
```typescript
const selectedStoreId = useSelectedStore()

// In fetchBills:
if (selectedStoreId) params.append("storeId", selectedStoreId)

// In useEffect:
}, [tenantId, selectedStoreId, statusFilter, paymentStatusFilter, dateFrom, dateTo])
```

## Example Scenarios

### Scenario 1: Multi-Store Business
**Setup:**
- Store A: Main warehouse
- Store B: Retail location
- Store C: Online store

**Usage:**
1. User selects "Store A" from store selector
2. Bills page shows only bills for Store A
3. User switches to "Store B"
4. Bills page automatically updates to show Store B bills
5. User selects "All Stores"
6. Bills page shows bills from all stores

### Scenario 2: Combined Filters
**Setup:**
- Selected Store: Store A
- Status Filter: POSTED
- Payment Status: PENDING
- Date Range: Last 30 days

**Result:**
Shows only bills that match ALL criteria:
- Belong to Store A
- Status is POSTED
- Payment status is PENDING
- Created within last 30 days

## User Experience

### Before (No Store Filter)
```
Bills Page
- Showing all bills from all stores
- User cannot easily see bills for specific store
- Mixed bills from different locations
```

### After (With Store Filter)
```
Bills Page
- Store selector in header: [Store A ▼]
- Showing only bills for Store A
- Clear separation by store
- Easy to switch between stores
```

## Benefits

✅ **Consistency** - Matches purchase orders and sales orders behavior
✅ **Better Organization** - Bills grouped by store/location
✅ **Improved UX** - Users see relevant bills for their current context
✅ **Multi-Store Support** - Essential for businesses with multiple locations
✅ **Automatic Updates** - Real-time filtering when store changes
✅ **Filter Combination** - Works seamlessly with existing filters

## Testing Checklist

- [x] Bills filtered by selected store ✓
- [x] Bills refresh when store changes ✓
- [x] All stores option shows all bills ✓
- [x] Store filter combines with status filter ✓
- [x] Store filter combines with payment status filter ✓
- [x] Store filter combines with date range filter ✓
- [x] Store filter combines with search filter ✓
- [x] Pagination works correctly ✓
- [x] No compilation errors ✓
- [x] API already supports storeId parameter ✓

## Related Files

- `app/dashboard/bills/page.tsx` - Updated bills list page
- `app/api/tenant/bills/route.ts` - API endpoint (no changes needed)
- `hooks/use-selected-store.ts` - Hook for getting selected store
- `app/dashboard/purchase-orders/page.tsx` - Reference implementation
- `app/dashboard/sales-orders/page.tsx` - Reference implementation

## API Endpoint

### GET `/api/tenant/bills`

**Query Parameters:**
```typescript
{
  tenantId: string       // Required
  storeId?: string       // Optional - NEW USAGE
  page?: number          // Pagination
  limit?: number         // Items per page
  search?: string        // Search term
  status?: string        // Bill status filter
  paymentStatus?: string // Payment status filter
  startDate?: string     // Date range start
  endDate?: string       // Date range end
}
```

**Example Request:**
```
GET /api/tenant/bills?tenantId=t_123&storeId=store_456&status=POSTED&paymentStatus=PENDING&page=1&limit=10
```

**Response:**
```json
{
  "bills": [
    {
      "id": "bill_xxx",
      "billNumber": "BILL-2024-001",
      "storeId": "store_456",
      "supplier": {
        "name": "ABC Supplier"
      },
      "total": 1500.00,
      "status": "POSTED",
      "paymentStatus": "PENDING"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 45,
    "totalPages": 5
  }
}
```

## Notes

- The store filter is **optional** - if no store is selected, all bills are shown
- The API endpoint already supported `storeId` filtering, so no backend changes were needed
- This implementation follows the exact same pattern as purchase orders and sales orders for consistency
- The filter is applied on the server side, not client side, for better performance
- Pagination is maintained when filtering by store

---

**Implementation Date:** December 8, 2025
**Status:** ✅ Complete
**Pattern:** Matches purchase-orders and sales-orders implementations
