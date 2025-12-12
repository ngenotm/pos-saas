# Sales Order - Hide Create Invoice Button Fix

## Issue
The "Create Invoice" button was visible on the sales order detail page even after an invoice had already been created, potentially allowing users to create duplicate invoices.

## Solution
Modified the conditional rendering logic to hide the "Create Invoice" button when an invoice already exists for the sales order.

## Changes Made

### File: `app/dashboard/sales-orders/[id]/page.tsx`

**Before:**
```tsx
{(salesOrder.status === "CONFIRMED" || 
  salesOrder.status === "PROCESSING" || 
  salesOrder.status === "PARTIALLY_DELIVERED" ||
  salesOrder.status === "DELIVERED" ||
  salesOrder.status === "CLOSED") && (
  <AlertDialog>
    {/* Create Invoice Button */}
  </AlertDialog>
)}
```

**After:**
```tsx
{(salesOrder.status === "CONFIRMED" || 
  salesOrder.status === "PROCESSING" || 
  salesOrder.status === "PARTIALLY_DELIVERED" ||
  salesOrder.status === "DELIVERED" ||
  salesOrder.status === "CLOSED") && 
  !salesOrder.invoice && (
  <AlertDialog>
    {/* Create Invoice Button */}
  </AlertDialog>
)}
```

## Logic

The "Create Invoice" button now only appears when **ALL** of these conditions are met:

1. ✅ Sales Order status is one of:
   - CONFIRMED
   - PROCESSING
   - PARTIALLY_DELIVERED
   - DELIVERED
   - CLOSED

2. ✅ **No invoice exists yet** (`!salesOrder.invoice`)

## Behavior

### When Invoice Exists
- ✅ "Create Invoice" button is **hidden**
- ✅ Invoice link is displayed in the "Order Information" card
- ✅ User can click the invoice number to view the invoice details

### When Invoice Does NOT Exist
- ✅ "Create Invoice" button is **visible** (if status allows)
- ✅ User can create a new invoice from the sales order
- ✅ AlertDialog prompts for confirmation before creating

## Example Scenarios

### Scenario 1: Sales Order with Invoice Created
```
Status: DELIVERED
Invoice: INV-2024-001 (exists)
Result: ❌ "Create Invoice" button NOT shown
Display: Link to invoice shown in Order Information card
```

### Scenario 2: Sales Order without Invoice
```
Status: CONFIRMED
Invoice: null (doesn't exist)
Result: ✅ "Create Invoice" button shown
Action: User can click to create invoice
```

### Scenario 3: Draft Sales Order
```
Status: DRAFT
Invoice: null
Result: ❌ "Create Invoice" button NOT shown
Reason: Status must be CONFIRMED or later
```

### Scenario 4: Sales Order Cancelled
```
Status: CANCELLED
Invoice: null
Result: ❌ "Create Invoice" button NOT shown
Reason: Status not in allowed list
```

## Testing Checklist

- [ ] Sales order with existing invoice - button hidden ✓
- [ ] Sales order without invoice (CONFIRMED) - button shown ✓
- [ ] Sales order without invoice (DELIVERED) - button shown ✓
- [ ] Invoice link displayed when invoice exists ✓
- [ ] Creating invoice redirects to invoice page ✓
- [ ] Cannot create duplicate invoices ✓
- [ ] Button not shown for DRAFT status ✓
- [ ] Button not shown for CANCELLED status ✓

## Benefits

✅ **Prevents duplicate invoices** - Users cannot accidentally create multiple invoices for the same sales order

✅ **Clear UI state** - Button only appears when action is valid and needed

✅ **Better UX** - Shows invoice link instead of button when invoice exists, allowing direct navigation

✅ **Data integrity** - Enforces one-to-one relationship between sales order and invoice at UI level

## Related Files

- `app/dashboard/sales-orders/[id]/page.tsx` - Main detail page (modified)
- `app/api/tenant/sales-orders/[id]/convert-to-invoice/route.ts` - API endpoint (has server-side validation)
- Invoice model includes `salesOrderId` foreign key

## Notes

- The API endpoint (`convert-to-invoice`) also has server-side validation to prevent duplicate invoices
- This UI change provides immediate feedback without requiring API calls
- The existing invoice link in "Order Information" card remains visible when invoice exists
- This follows the same pattern used in purchase orders with bills

---

**Date Fixed:** December 8, 2025
**Status:** ✅ Complete
