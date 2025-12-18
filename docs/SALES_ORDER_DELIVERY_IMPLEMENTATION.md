# Sales Order Delivery Process Implementation

## Overview
This document describes the implementation of the delivery process for sales orders, including inventory transaction creation. The implementation follows the same pattern as the purchase order receipt process.

## Files Created

### 1. Frontend - Delivery Page
**File:** `app/dashboard/sales-orders/[id]/deliver/page.tsx`

**Features:**
- Display sales order details (customer, store, order date, expected delivery)
- Show order items with:
  - Product name and description
  - SKU
  - Available stock (real-time check)
  - Ordered quantity
  - Already delivered quantity
  - Remaining quantity
  - Input field for delivery quantity
- Stock availability warnings
- Buttons:
  - **Deliver All Available**: Auto-fills quantities based on min(remaining, stock)
  - **Clear All**: Resets all delivery quantities to 0
  - **Record Delivery**: Submits the delivery
  - **Cancel**: Returns to sales order detail

**Validations:**
- Only allows delivery for orders in CONFIRMED, PROCESSING, or PARTIALLY_DELIVERED status
- Prevents over-delivery (can't deliver more than ordered)
- Checks stock availability before allowing delivery
- Requires at least one item with quantity > 0

### 2. Backend - Delivery API Endpoint
**File:** `app/api/tenant/sales-orders/[id]/deliver/route.ts`

**Features:**
- POST endpoint to process delivery
- Updates `deliveredQty` on each sales order item
- Creates inventory transactions (type: OUT) for stock reduction
- Updates product/variant stock levels (decrements)
- Automatically updates sales order status:
  - `DELIVERED`: All items fully delivered
  - `PARTIALLY_DELIVERED`: Some items partially delivered
  - `PROCESSING`: First delivery recorded
- Records delivery date when order is fully delivered

**Validations:**
- Checks order exists and is in valid status
- Validates each item belongs to the order
- Prevents over-delivery
- Verifies sufficient stock is available
- Creates detailed inventory transaction records

### 3. API Enhancement
**File:** `app/api/tenant/sales-orders/[id]/route.ts`

**Change:** Added `stock` field to product and variantCombination includes in GET endpoint
- This allows the delivery page to show real-time stock availability

## Database Schema Usage

### InventoryTransaction Model
```prisma
model InventoryTransaction {
  id                   String
  productId            String
  variantCombinationId String?
  salesOrderItemId     String?  // Links to sales order item
  storeId              String
  type                 InventoryTransactionType  // "OUT" for delivery
  quantity             Int
  previousStock        Int
  newStock             Int
  reason               String?  // "Sales order delivered"
  referenceNumber      String?  // SO number
  notes                String?
  createdAt            DateTime
  updatedAt            DateTime
}
```

### SalesOrderItem Model
```prisma
model SalesOrderItem {
  id                   String
  salesOrderId         String
  productId            String?
  variantCombinationId String?
  description          String
  quantity             Decimal
  deliveredQty         Decimal  // Tracks delivered quantity
  // ... other fields
  inventoryTransactions InventoryTransaction[]
}
```

## Process Flow

### 1. User Initiates Delivery
1. User views sales order detail page
2. If status is CONFIRMED, PROCESSING, or PARTIALLY_DELIVERED, "Deliver Items" button is shown
3. User clicks "Deliver Items" button
4. System navigates to delivery page

### 2. Delivery Page Loads
1. Fetches sales order with items including stock levels
2. Calculates remaining quantity for each item (ordered - delivered)
3. Displays available stock for each product/variant
4. Pre-fills delivery quantities with remaining amounts (respecting stock limits)

### 3. User Adjusts Quantities
1. User can manually adjust delivery quantities
2. System validates:
   - Quantity ≤ remaining ordered quantity
   - Quantity ≤ available stock
3. Shows warnings if stock is insufficient

### 4. Submit Delivery
1. User clicks "Record Delivery"
2. Frontend sends POST request to `/api/tenant/sales-orders/[id]/deliver`
3. Backend processes:
   - Validates all items and quantities
   - Checks stock availability
   - Updates `deliveredQty` for each item
   - Creates inventory transaction (type: OUT) for each item
   - Decrements product/variant stock
   - Updates sales order status
   - Records delivery date if fully delivered

### 5. Inventory Transaction Created
For each delivered item:
```javascript
{
  productId: item.productId,
  variantCombinationId: item.variantCombinationId || null,
  salesOrderItemId: item.id,
  storeId: salesOrder.storeId,
  type: 'OUT',  // Stock going OUT
  quantity: deliverQty,
  previousStock: currentStock,
  newStock: currentStock - deliverQty,
  reason: 'Sales order delivered',
  referenceNumber: salesOrder.soNumber,
  notes: `Delivered for SO: ${salesOrder.soNumber}`
}
```

### 6. Stock Updated
- For variant: `ProductVariantCombination.stock -= deliverQty`
- For product: `Product.stock -= deliverQty`

### 7. Status Updates
- **DELIVERED**: When all items fully delivered
- **PARTIALLY_DELIVERED**: When some items partially delivered
- **PROCESSING**: When first delivery recorded from CONFIRMED

## Comparison with Purchase Order Receipt

| Aspect | Purchase Order Receipt | Sales Order Delivery |
|--------|----------------------|---------------------|
| Direction | Stock IN | Stock OUT |
| Transaction Type | IN | OUT |
| Stock Operation | Increment (add) | Decrement (subtract) |
| Tracking Field | `receivedQty` | `deliveredQty` |
| Status Flow | SUBMITTED → PARTIALLY_RECEIVED → RECEIVED | CONFIRMED → PARTIALLY_DELIVERED → DELIVERED |
| Reference Table | `PurchaseOrderItem` | `SalesOrderItem` |
| Button Label | "Receive Items" | "Deliver Items" |
| End Status | RECEIVED | DELIVERED |

## Security & Permissions

Both pages use:
- `ModuleGuard` for "sales-orders" module access
- `PermissionGuard` for "update" action
- Tenant isolation via tenantId validation

## UI Features

### Stock Warnings
- Red badge if available stock < remaining quantity
- Warning banner at bottom of table
- Auto-adjusts "Deliver All Available" to respect stock limits

### Progress Tracking
- Sales order detail page shows delivery progress bar
- Percentage complete for each item
- Overall delivery percentage

### Buttons and Actions
- **Deliver All Available**: Smart fill considering stock limits
- **Clear All**: Reset all quantities
- **Cancel**: Navigate back without changes
- **Record Delivery**: Submit and create inventory transactions

## Testing Checklist

- [ ] Delivery page loads with correct data
- [ ] Stock levels display correctly
- [ ] Can deliver full order when stock available
- [ ] Can deliver partial order
- [ ] Cannot deliver more than ordered
- [ ] Cannot deliver more than available stock
- [ ] Inventory transaction created with type "OUT"
- [ ] Stock decremented correctly
- [ ] Status updates to PARTIALLY_DELIVERED
- [ ] Status updates to DELIVERED when complete
- [ ] Delivery date recorded when complete
- [ ] Multiple partial deliveries work correctly
- [ ] Variant stock handled correctly
- [ ] Product stock (no variant) handled correctly

## Future Enhancements

1. **Delivery Notes**: Add notes field for each delivery
2. **Delivery Batch Numbers**: Track batch/lot numbers
3. **Delivery Receipt**: Print delivery receipt
4. **Customer Signature**: Capture delivery confirmation
5. **Delivery Address**: Override delivery address
6. **Partial Delivery Approval**: Require approval for partial deliveries
7. **Delivery History**: View all deliveries for an order
8. **Backorder Handling**: Automatically create backorders for undelivered items

## Conclusion

The sales order delivery process has been successfully implemented following the same patterns as the purchase order receipt process. The system now:
- Tracks deliveries accurately
- Creates proper inventory transactions
- Maintains stock levels correctly
- Provides a user-friendly interface
- Includes robust validations and error handling
