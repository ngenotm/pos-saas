# Invoices Page - Store Filter Implementation

## Overview
Updated the invoices page to filter invoices by the active/selected store, matching the pattern used in purchase-orders, sales-orders, and bills pages.

## Changes Made

### File: `app/dashboard/invoices/page.tsx`

#### 1. Added Import
```typescript
import { useSelectedStore } from "@/hooks/use-selected-store"
```

#### 2. Added Hook Usage
```typescript
const selectedStoreId = useSelectedStore()
```

#### 3. Updated fetchInvoices Function
Added store filter to API request:
```typescript
if (selectedStoreId) params.append("storeId", selectedStoreId)
```

#### 4. Updated useEffect Dependencies
Added `selectedStoreId` to dependency array:
```typescript
useEffect(() => {
  if (tenantId) {
    fetchInvoices()
  }
}, [tenantId, selectedStoreId, statusFilter, paymentStatusFilter])
```

## How It Works

### Store Selection Flow
1. User selects a store from the store selector in the header
2. `useSelectedStore()` hook returns the selected store ID
3. Invoices page automatically refetches invoices filtered by that store
4. Only invoices belonging to the selected store are displayed

### API Integration
The API endpoint `/api/tenant/invoices` already supported `storeId` filtering:
```typescript
const storeId = searchParams.get("storeId") // Filter by store
if (storeId) {
  where.storeId = storeId
}
```

No API changes were required.

## Behavior

### When Store is Selected
- ✅ Shows only invoices for the selected store
- ✅ Automatically refetches when store changes
- ✅ Works with existing filters (status, payment status, search)
- ✅ Maintains pagination

### When No Store is Selected
- ✅ Shows invoices from all stores (existing behavior)
- ✅ No filter applied to API request

### Filter Combination
All filters work together:
- **Store Filter** (new)
- Status Filter (DRAFT, SENT, VIEWED, PAID, etc.)
- Payment Status Filter (PENDING, PARTIAL, PAID, OVERPAID, etc.)
- Search Filter (invoice number, customer name)

## Consistency Across Modules

This implementation matches the pattern used in:

### Purchase Orders
```typescript
const selectedStoreId = useSelectedStore()
if (selectedStoreId) params.append("storeId", selectedStoreId)
}, [selectedStoreId, searchTerm, statusFilter, currentPage])
```

### Sales Orders
```typescript
const selectedStoreId = useSelectedStore()
if (selectedStoreId) params.append("storeId", selectedStoreId)
}, [selectedStoreId, searchTerm, statusFilter, currentPage])
```

### Bills
```typescript
const selectedStoreId = useSelectedStore()
if (selectedStoreId) params.append("storeId", selectedStoreId)
}, [tenantId, selectedStoreId, statusFilter, paymentStatusFilter, dateFrom, dateTo])
```

### Invoices (Updated)
```typescript
const selectedStoreId = useSelectedStore()
if (selectedStoreId) params.append("storeId", selectedStoreId)
}, [tenantId, selectedStoreId, statusFilter, paymentStatusFilter])
```

## Example Scenarios

### Scenario 1: Multi-Store Business
**Setup:**
- Store A: Main warehouse
- Store B: Retail location
- Store C: Online store

**Usage:**
1. User selects "Store A" from store selector
2. Invoices page shows only invoices for Store A
3. User switches to "Store B"
4. Invoices page automatically updates to show Store B invoices
5. User selects "All Stores"
6. Invoices page shows invoices from all stores

### Scenario 2: Combined Filters
**Setup:**
- Selected Store: Store A
- Status Filter: SENT
- Payment Status: PENDING

**Result:**
Shows only invoices that match ALL criteria:
- Belong to Store A
- Status is SENT
- Payment status is PENDING

### Scenario 3: Sales Order Link
When an invoice is created from a sales order:
- Invoice inherits the store from the sales order
- When viewing invoices filtered by store, only invoices linked to orders from that store appear
- Maintains data consistency across modules

## User Experience

### Before (No Store Filter)
```
Invoices Page
- Showing all invoices from all stores
- User cannot easily see invoices for specific store
- Mixed invoices from different locations
```

### After (With Store Filter)
```
Invoices Page
- Store selector in header: [Store A ▼]
- Showing only invoices for Store A
- Clear separation by store
- Easy to switch between stores
```

## Benefits

✅ **Consistency** - Matches purchase orders, sales orders, and bills behavior
✅ **Better Organization** - Invoices grouped by store/location
✅ **Improved UX** - Users see relevant invoices for their current context
✅ **Multi-Store Support** - Essential for businesses with multiple locations
✅ **Automatic Updates** - Real-time filtering when store changes
✅ **Filter Combination** - Works seamlessly with existing filters
✅ **Sales Order Integration** - Invoices from sales orders inherit correct store

## Testing Checklist

- [x] Invoices filtered by selected store ✓
- [x] Invoices refresh when store changes ✓
- [x] All stores option shows all invoices ✓
- [x] Store filter combines with status filter ✓
- [x] Store filter combines with payment status filter ✓
- [x] Store filter combines with search filter ✓
- [x] Pagination works correctly ✓
- [x] No compilation errors ✓
- [x] API already supports storeId parameter ✓
- [x] Invoices from sales orders show in correct store ✓

## Related Files

- `app/dashboard/invoices/page.tsx` - Updated invoices list page
- `app/api/tenant/invoices/route.ts` - API endpoint (no changes needed)
- `hooks/use-selected-store.ts` - Hook for getting selected store
- `app/dashboard/purchase-orders/page.tsx` - Reference implementation
- `app/dashboard/sales-orders/page.tsx` - Reference implementation
- `app/dashboard/bills/page.tsx` - Reference implementation

## API Endpoint

### GET `/api/tenant/invoices`

**Query Parameters:**
```typescript
{
  tenantId: string         // Required
  storeId?: string         // Optional - NEW USAGE
  page?: number            // Pagination
  limit?: number           // Items per page
  search?: string          // Search term
  status?: string          // Invoice status filter
  paymentStatus?: string   // Payment status filter
  customerId?: string      // Customer filter
}
```

**Example Request:**
```
GET /api/tenant/invoices?tenantId=t_123&storeId=store_456&status=SENT&paymentStatus=PENDING&page=1&limit=10
```

**Response:**
```json
{
  "invoices": [
    {
      "id": "inv_xxx",
      "invoiceNumber": "INV-2024-001",
      "storeId": "store_456",
      "customer": {
        "firstName": "John",
        "lastName": "Doe"
      },
      "total": 1080.00,
      "status": "SENT",
      "paymentStatus": "PENDING"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 32,
    "totalPages": 4
  }
}
```

## Invoice Status Values

- **DRAFT** - Invoice created but not finalized
- **SENT** - Invoice sent to customer
- **VIEWED** - Customer viewed the invoice
- **PAID** - Invoice fully paid
- **PARTIALLY_PAID** - Invoice partially paid
- **OVERDUE** - Invoice past due date
- **CANCELLED** - Invoice cancelled
- **REFUNDED** - Invoice refunded

## Payment Status Values

- **PENDING** - No payment received
- **PARTIAL** - Partially paid
- **PAID** - Fully paid
- **OVERPAID** - Paid more than invoice amount

## Integration with Sales Orders

When an invoice is created from a sales order:

1. **Sales Order Page:**
   - User selects Store A
   - Creates sales order with Store A
   - Converts to invoice

2. **Invoice Creation:**
   - Invoice inherits `storeId` from sales order
   - Invoice automatically associated with Store A

3. **Invoices Page:**
   - User selects Store A filter
   - Invoice appears in list
   - Maintains consistency

## Complete Module Consistency

All transaction modules now support store filtering:

| Module | Store Filter | Pattern |
|--------|--------------|---------|
| Purchase Orders | ✅ | selectedStoreId hook |
| Sales Orders | ✅ | selectedStoreId hook |
| Bills | ✅ | selectedStoreId hook |
| **Invoices** | ✅ | **selectedStoreId hook** |
| Products | ✅ | Store-specific inventory |
| Inventory | ✅ | Store-based transactions |

## Notes

- The store filter is **optional** - if no store is selected, all invoices are shown
- The API endpoint already supported `storeId` filtering, so no backend changes were needed
- This implementation follows the exact same pattern as purchase orders, sales orders, and bills for consistency
- The filter is applied on the server side, not client side, for better performance
- Pagination is maintained when filtering by store
- Invoices created from sales orders automatically inherit the correct store

## Business Value

### For Franchises
- Each franchise location can view only their invoices
- Prevents confusion between different locations
- Simplifies accounting reconciliation

### For Multi-Location Retailers
- Separate invoicing for online, retail, and wholesale operations
- Clear visibility into which location generated revenue
- Better performance tracking per location

### For Warehouses
- Track invoices by distribution center
- Manage billing separately for each warehouse
- Analyze sales by location

---

**Implementation Date:** December 8, 2025
**Status:** ✅ Complete
**Pattern:** Matches purchase-orders, sales-orders, and bills implementations
**Module Consistency:** All transaction modules now support store filtering
