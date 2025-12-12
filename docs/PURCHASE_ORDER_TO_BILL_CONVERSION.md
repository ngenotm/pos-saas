# Purchase Order to Bill Conversion

## Overview
The Purchase Order (PO) to Bill conversion feature allows users to automatically create a bill from a received purchase order. This streamlines the accounts payable process by eliminating manual data entry.

## Prerequisites
- Purchase Order must be in one of these statuses:
  - `RECEIVED` (fully received)
  - `PARTIALLY_RECEIVED` (at least some items received)
- User must have `bills` module `create` permission
- Purchase Order cannot be `DRAFT`, `CANCELLED`, or already `CLOSED`

## Process Flow

### 1. Create and Submit Purchase Order
```
DRAFT → SUBMITTED → CONFIRMED → PARTIALLY_RECEIVED/RECEIVED
```

### 2. Receive Items
- Navigate to PO detail page
- Click "Receive Items" button
- Enter received quantities for each item
- System updates:
  - Item `receivedQty` fields
  - PO status to `PARTIALLY_RECEIVED` or `RECEIVED`

### 3. Convert to Bill
- "Convert to Bill" button appears when status is `RECEIVED` or `PARTIALLY_RECEIVED`
- Click button to trigger conversion
- System automatically:
  1. Validates PO status
  2. Creates new bill with unique number
  3. Copies items with received quantities
  4. Calculates totals and taxes
  5. Marks PO as `CLOSED`
  6. Redirects to new bill detail page

## API Endpoint

### POST `/api/tenant/purchase-orders/[id]/convert-to-bill`

**Request Body:**
```json
{
  "tenantId": "string (required)",
  "useReceivedQuantities": true,  // optional, default true
  "billDate": "2024-01-15",       // optional, default today
  "dueDate": "2024-02-15",        // optional
  "reference": "PO-2024-0001",    // optional, auto-generated
  "notes": "Additional notes"     // optional
}
```

**Response (201 Created):**
```json
{
  "bill": {
    "id": "uuid",
    "billNumber": "BILL-2024-0001",
    "supplierId": "uuid",
    "storeId": "uuid",
    "billDate": "2024-01-15T00:00:00Z",
    "dueDate": "2024-02-15T00:00:00Z",
    "reference": "PO-2024-0001",
    "subtotal": 1000.00,
    "taxAmount": 100.00,
    "total": 1100.00,
    "balanceDue": 1100.00,
    "paidAmount": 0.00,
    "status": "RECEIVED",
    "paymentStatus": "UNPAID",
    "notes": "Converted from Purchase Order PO-2024-0001",
    "items": [...],
    "supplier": {...},
    "store": {...}
  },
  "message": "Successfully converted purchase order PO-2024-0001 to bill BILL-2024-0001"
}
```

**Error Responses:**
- `400`: Invalid PO status (DRAFT, CANCELLED, CLOSED)
- `400`: No items to convert (no received quantities)
- `401`: Unauthorized
- `404`: Purchase order not found
- `500`: Server error

## Data Mapping

### Purchase Order → Bill

| PO Field | Bill Field | Notes |
|----------|-----------|-------|
| `poNumber` | `reference` | Stored as reference |
| `supplierId` | `supplierId` | Direct copy |
| `storeId` | `storeId` | Direct copy |
| `items[].receivedQty` | `items[].quantity` | When useReceivedQuantities=true |
| `items[].quantity` | `items[].quantity` | When useReceivedQuantities=false |
| `items[].unitPrice` | `items[].unitPrice` | Direct copy |
| `items[].taxes` | `items[].taxes` | Direct copy |
| - | `billNumber` | Auto-generated: BILL-YEAR-#### |
| - | `billDate` | Default: today |
| - | `status` | Set to: RECEIVED |
| - | `paymentStatus` | Set to: UNPAID |

## Bill Number Generation

Format: `BILL-{YEAR}-{SEQUENCE}`

Example: `BILL-2024-0001`, `BILL-2024-0002`, etc.

**Logic:**
1. Query last bill for the store with current year prefix
2. Extract sequence number and increment
3. Pad with leading zeros (4 digits)
4. Reset sequence each year

## Quantity Options

### Use Received Quantities (default)
- `useReceivedQuantities: true`
- Only items with `receivedQty > 0` are included
- Quantity on bill = `receivedQty`
- **Use case:** Partial deliveries, shortages

### Use Full Order Quantities
- `useReceivedQuantities: false`
- All items from PO are included
- Quantity on bill = original `quantity`
- **Use case:** Full delivery confirmed, match original order

## Tax Calculation

For each bill item:
```typescript
const subtotal = quantity * unitPrice
let itemTaxAmount = 0

for (const tax of item.taxes) {
  const taxAmount = (subtotal * tax.taxRate) / 100
  itemTaxAmount += taxAmount
}

const itemTotal = subtotal + itemTaxAmount
```

Bill totals:
```typescript
billSubtotal = sum of all item subtotals
billTaxAmount = sum of all item tax amounts
billTotal = billSubtotal + billTaxAmount
```

## Status Updates

### Purchase Order
- Status changes to `CLOSED`
- Notes updated with conversion timestamp and bill number

### Bill
- Created with status `RECEIVED`
- Payment status set to `UNPAID`
- Balance due = total amount

## UI Components

### Location
`/dashboard/purchase-orders/[id]` - Detail page

### Convert to Bill Button
```tsx
{canConvertToBill && (
  <PermissionGuard moduleId="bills" action="create">
    <Button
      variant="default"
      onClick={async () => {
        // API call to convert
        // Redirect to bill detail on success
      }}
    >
      <IconFileInvoice className="h-4 w-4 mr-2" />
      Convert to Bill
    </Button>
  </PermissionGuard>
)}
```

### Visibility Rules
```typescript
const canConvertToBill = ["RECEIVED", "PARTIALLY_RECEIVED"].includes(
  purchaseOrder.status
)
```

## Database Transaction

The conversion is wrapped in a Prisma transaction:
1. Create bill with nested items and taxes
2. Update purchase order status to CLOSED
3. All or nothing - rollback on any error

## User Notifications

### Success
- Toast: "Bill created successfully"
- Redirect to: `/dashboard/bills/{billId}`

### Error
- Toast: Error message from API
- Stay on: PO detail page

## Example Scenarios

### Scenario 1: Full Delivery
1. PO created with 10 items (qty: 100 each)
2. All items received (receivedQty: 100)
3. Status: RECEIVED
4. Convert to Bill → Bill with 10 items (qty: 100 each)

### Scenario 2: Partial Delivery
1. PO created with 5 items (qty: 50 each)
2. 3 items received (receivedQty: 50), 2 not yet received (receivedQty: 0)
3. Status: PARTIALLY_RECEIVED
4. Convert to Bill → Bill with 3 items only (received items)

### Scenario 3: Short Delivery
1. PO created with 1 item (qty: 100)
2. Partial receipt (receivedQty: 75)
3. Status: PARTIALLY_RECEIVED
4. Convert to Bill → Bill with 1 item (qty: 75)

## Business Rules

1. **One-way Conversion**: PO → Bill (no reverse)
2. **Single Bill per PO**: PO is closed after conversion, preventing duplicates
3. **Received Items Only**: Default behavior includes only received items
4. **Automatic Calculations**: Totals, taxes computed automatically
5. **Audit Trail**: PO notes updated with conversion details
6. **Reference Linking**: Bill reference field links back to PO number

## Permissions

Required permissions to convert PO to Bill:
- **Purchase Orders**: `read` (to view PO)
- **Bills**: `create` (to create bill)

## Best Practices

1. **Always receive items first** before converting
2. **Verify quantities** on receive page before conversion
3. **Check totals** on generated bill
4. **Use reference field** to track PO-Bill relationship
5. **Review bill status** before making payments

## Troubleshooting

### "Cannot convert DRAFT purchase order to bill"
- Submit the PO first (change status to SUBMITTED)

### "No items to convert to bill"
- Receive items first using "Receive Items" button
- Ensure at least one item has receivedQty > 0

### "Purchase order is already closed"
- PO has already been converted to a bill
- Check bills list for existing bill with this PO reference

### "Cannot convert CANCELLED purchase order"
- PO has been cancelled and cannot be converted
- Create a new PO if needed

## Related Documentation

- [Purchase Orders Module](./PURCHASE_ORDERS_MODULE.md)
- [Bills Module](./BILLS_MODULE.md)
- [Receiving Items](./PURCHASE_ORDER_RECEIVING.md)
- [Invoice System](./INVOICE_SYSTEM_QUICK_REF.md)

## API Testing

### Using cURL
```bash
curl -X POST http://localhost:3000/api/tenant/purchase-orders/{po-id}/convert-to-bill \
  -H "Content-Type: application/json" \
  -H "Cookie: next-auth.session-token=YOUR_SESSION_TOKEN" \
  -d '{
    "tenantId": "your-tenant-id",
    "useReceivedQuantities": true,
    "billDate": "2024-01-15",
    "notes": "Test conversion"
  }'
```

### Using Postman
1. Set method to POST
2. URL: `http://localhost:3000/api/tenant/purchase-orders/{po-id}/convert-to-bill`
3. Headers: Add session cookie
4. Body (JSON):
   ```json
   {
     "tenantId": "your-tenant-id",
     "useReceivedQuantities": true
   }
   ```

## Summary

The PO to Bill conversion feature provides an automated, error-free way to create bills from received purchase orders. It maintains data integrity, calculates totals accurately, and provides a clear audit trail of the conversion process.

**Key Benefits:**
- ✅ Eliminates manual data entry
- ✅ Ensures accuracy in bill generation
- ✅ Maintains audit trail
- ✅ Supports partial deliveries
- ✅ Automatic tax calculations
- ✅ Prevents duplicate conversions
