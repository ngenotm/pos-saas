# Purchase Order to Bill Conversion - Quick Reference

## ✅ Feature Status: COMPLETE AND ENHANCED

## Quick Start

### 1. Receive Items First
```
Navigate to: /dashboard/purchase-orders/{id}
Click: "Receive Items" button
Enter received quantities
Save
```

### 2. Convert to Bill
```
Status must be: RECEIVED or PARTIALLY_RECEIVED
Click: "Convert to Bill" button
Confirm in dialog
Automatically redirects to new bill
```

## Key Features

### ✨ Enhanced UI (NEW)
- ✅ Confirmation dialog before conversion
- ✅ Warning for partially received orders
- ✅ Loading state ("Converting...")
- ✅ Disabled button during conversion
- ✅ Success message with bill number

### 🔒 Validation
- ✅ Cannot convert DRAFT orders (submit first)
- ✅ Cannot convert CANCELLED orders
- ✅ Cannot convert already CLOSED orders
- ✅ Must have at least one received item

### 📊 Data Handling
- ✅ Uses received quantities by default
- ✅ Auto-generates bill number (BILL-YEAR-####)
- ✅ Copies all taxes and calculations
- ✅ Sets bill status to RECEIVED
- ✅ Sets payment status to UNPAID
- ✅ Marks PO as CLOSED to prevent duplicates

## API Endpoint

```http
POST /api/tenant/purchase-orders/{id}/convert-to-bill
Content-Type: application/json

{
  "tenantId": "required",
  "useReceivedQuantities": true  // default
}
```

## Status Flow

```
Purchase Order Lifecycle:
DRAFT → SUBMITTED → CONFIRMED → PARTIALLY_RECEIVED/RECEIVED → CLOSED
                                      ↓
                              Convert to Bill
                                      ↓
                            Bill: RECEIVED/UNPAID
```

## Permissions Required

- **View PO**: `purchase-orders` module, `read` action
- **Convert**: `bills` module, `create` action

## Dialog Messages

### Standard Conversion
```
Title: Convert to Bill?
Message: This will create a new bill from this purchase order using 
the received quantities. The purchase order will be marked as CLOSED 
and cannot be modified after conversion.
```

### Partial Receive Warning
```
Note: Only items with received quantities will be included in the bill.
```

## Button States

| State | Label | Disabled | Action |
|-------|-------|----------|--------|
| Ready | "Convert to Bill" | No | Opens dialog |
| Processing | "Converting..." | Yes | API call in progress |
| Success | - | - | Redirects to bill |

## Common Scenarios

### Full Delivery
```typescript
PO: 10 items × 100 qty each = Total $1,000
Receive: All 10 items × 100 qty
Convert: Bill with 10 items × 100 qty = Total $1,000
Status: PO CLOSED → Bill RECEIVED/UNPAID
```

### Partial Delivery
```typescript
PO: 5 items × 50 qty each = Total $500
Receive: 3 items × 50 qty (2 items not received)
Convert: Bill with 3 items × 50 qty = Total $300
Status: PO CLOSED → Bill RECEIVED/UNPAID
Note: 2 items not billed (create new PO if needed)
```

### Short Delivery
```typescript
PO: 1 item × 100 qty = Total $100
Receive: 1 item × 75 qty (25 short)
Convert: Bill with 1 item × 75 qty = Total $75
Status: PO CLOSED → Bill RECEIVED/UNPAID
Note: Only pay for what was received
```

## Error Messages

| Error | Reason | Solution |
|-------|--------|----------|
| "Cannot convert DRAFT purchase order to bill" | PO not submitted | Submit PO first |
| "No items to convert to bill" | No received quantities | Receive items first |
| "Purchase order is already closed" | Already converted | Check bills for existing bill |
| "Cannot convert CANCELLED purchase order" | PO cancelled | Create new PO |

## Testing Checklist

- [ ] Convert fully received PO → Bill created with all items
- [ ] Convert partially received PO → Bill has only received items
- [ ] Convert with short quantities → Bill reflects actual received
- [ ] Try converting DRAFT → Error message shown
- [ ] Try converting CLOSED → Error message shown
- [ ] Verify bill number auto-generated correctly
- [ ] Verify PO status changes to CLOSED
- [ ] Verify redirect to bill detail page
- [ ] Check bill totals match received amounts
- [ ] Verify taxes calculated correctly

## File Locations

```
API Route:
  /app/api/tenant/purchase-orders/[id]/convert-to-bill/route.ts

Frontend:
  /app/dashboard/purchase-orders/[id]/page.tsx

Documentation:
  /docs/PURCHASE_ORDER_TO_BILL_CONVERSION.md
  /docs/PO_TO_BILL_QUICK_REF.md (this file)
```

## Recent Enhancements (Dec 2025)

1. ✅ Added confirmation dialog with AlertDialog component
2. ✅ Added loading state with "Converting..." label
3. ✅ Added warning message for partially received orders
4. ✅ Improved error handling with console logging
5. ✅ Added tenantId to request body for consistency
6. ✅ Display success message with bill number from API

## Tips

💡 **Always receive items before converting** - The system uses received quantities

💡 **Dialog shows partial receive warning** - Know what will be billed

💡 **PO is closed after conversion** - Cannot convert twice

💡 **Bill reference includes PO number** - Easy to track relationship

💡 **Payment due date can be set** - Specify in API call (future enhancement)

## Next Steps After Conversion

1. ✅ Review bill on detail page
2. ✅ Verify amounts and quantities
3. ✅ Record payment when paid
4. ✅ Update bill status as needed
5. ✅ Generate reports for accounting

## Related Features

- Purchase Order Receiving
- Bill Management
- Supplier Payments
- Accounts Payable Reports
- Inventory Updates (future)

---

**Last Updated:** December 7, 2025
**Status:** Production Ready ✅
