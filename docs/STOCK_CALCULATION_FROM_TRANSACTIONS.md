# Stock Calculation from Inventory Transactions

## Overview

The stock calculation system has been refactored to use **inventory transactions as the single source of truth**. This ensures data integrity, allows for accurate stock reconciliation, and provides a complete audit trail of all stock movements.

## Architecture

### Core Principle

```
Stock = Sum of all Inventory Transactions
- IN transactions add to stock (+)
- OUT transactions reduce stock (-)
```

### Data Flow

```
Purchase Order Receipt → Inventory Transaction (IN) → Stock Increase
Sales Order Delivery → Inventory Transaction (OUT) → Stock Decrease
Stock Adjustment → Inventory Transaction (IN/OUT) → Stock Change
```

## Implementation

### Helper Functions

Located in: `lib/inventory-helpers.ts`

#### 1. `calculateStockFromTransactions()`

Calculates current stock by summing all inventory transactions for a product/variant.

```typescript
const stock = await calculateStockFromTransactions(
  tenantDb,
  productId,
  variantCombinationId // optional
)
```

**Use Case:** Verify stock accuracy, audit stock levels

#### 2. `updateStockWithTransaction()`

**Main function for all stock changes.** Creates inventory transaction and updates stock atomically.

```typescript
await updateStockWithTransaction(tenantDb, {
  productId: 'prod_123',
  variantCombinationId: 'var_456', // optional
  storeId: 'store_789',
  type: 'IN', // or 'OUT'
  quantity: 10,
  reason: 'Purchase order received',
  referenceNumber: 'PO-2024-0001',
  notes: 'Received from supplier',
  purchaseOrderItemId: 'poi_111', // optional
  salesOrderItemId: 'soi_222' // optional
})
```

**Benefits:**
- Ensures transaction is created before stock update
- Prevents negative stock
- Records previousStock and newStock
- Provides audit trail

#### 3. `syncStockFromTransactions()`

Reconciles database stock with calculated stock from transactions.

```typescript
const result = await syncStockFromTransactions(
  tenantDb,
  productId,
  variantCombinationId
)

// Returns:
// {
//   previousStock: 100,
//   newStock: 95,
//   difference: -5
// }
```

**Use Case:** Fix stock discrepancies, daily/weekly reconciliation

#### 4. `validateStockAvailability()`

Checks if sufficient stock is available before transaction.

```typescript
const check = await validateStockAvailability(
  tenantDb,
  productId,
  variantCombinationId,
  requiredQuantity
)

if (!check.available) {
  throw new Error(`Insufficient stock: ${check.currentStock} available, ${check.shortfall} short`)
}
```

## Updated Endpoints

### Purchase Order Receipt

**File:** `app/api/tenant/purchase-orders/[id]/receive/route.ts`

**Before:**
```typescript
// Directly increment stock
await tenantDb.product.update({
  where: { id: productId },
  data: { stock: { increment: qty } }
})

// Create transaction separately
await tenantDb.inventoryTransaction.create({...})
```

**After:**
```typescript
// Single atomic operation
await updateStockWithTransaction(tenantDb, {
  productId,
  type: 'IN',
  quantity: qty,
  // ... other fields
})
```

### Sales Order Delivery

**File:** `app/api/tenant/sales-orders/[id]/deliver/route.ts`

**Before:**
```typescript
// Check stock manually
const product = await tenantDb.product.findUnique({...})
if (product.stock < qty) throw new Error()

// Decrement stock
await tenantDb.product.update({
  where: { id: productId },
  data: { stock: { decrement: qty } }
})

// Create transaction separately
await tenantDb.inventoryTransaction.create({...})
```

**After:**
```typescript
// Validate stock availability
const check = await validateStockAvailability(tenantDb, productId, variantId, qty)
if (!check.available) throw new Error()

// Single atomic operation
await updateStockWithTransaction(tenantDb, {
  productId,
  type: 'OUT',
  quantity: qty,
  // ... other fields
})
```

## Stock Reconciliation

### API Endpoint

**Check Discrepancies:**
```http
GET /api/tenant/inventory/reconcile?tenantId=xxx
```

Response:
```json
{
  "totalProducts": 150,
  "totalVariants": 320,
  "totalChecked": 470,
  "discrepanciesFound": 5,
  "discrepancies": [
    {
      "type": "product",
      "id": "prod_123",
      "name": "Widget A",
      "sku": "WID-001",
      "databaseStock": 100,
      "calculatedStock": 95,
      "difference": -5
    }
  ]
}
```

**Reconcile Stock:**
```http
POST /api/tenant/inventory/reconcile
Content-Type: application/json

{
  "tenantId": "xxx"
}
```

Response:
```json
{
  "message": "Successfully reconciled 5 items",
  "reconciled": 5,
  "totalAdjusted": 23,
  "results": [...]
}
```

### Command Line Script

**File:** `scripts/reconcile-stock.ts`

```bash
# Reconcile all products/variants for a tenant
node scripts/reconcile-stock.js <userId> <tenantId>
```

Output:
```
🔄 Starting stock reconciliation for tenant: tenant_123

📦 Found 150 products with stock tracking

⚠️  Widget A (WID-001):
   Database: 100 → Calculated: 95 (Diff: -5)

⚠️  Gadget B (GAD-002):
   Database: 50 → Calculated: 53 (Diff: +3)

📦 Found 320 product variants

📊 Reconciliation Summary:
   Total items checked: 470
   Discrepancies found: 5
   Total adjustments: 23 units
   Items with correct stock: 465

✅ Stock levels have been reconciled!
```

## Benefits

### 1. Data Integrity
- Stock is always calculated from transactions
- No manual stock field updates
- Audit trail for every change

### 2. Reconciliation
- Easy to identify discrepancies
- Automated reconciliation process
- Historical accuracy verification

### 3. Debugging
- Complete history of stock movements
- Trace any stock level to its sources
- Identify data entry errors

### 4. Compliance
- Full audit trail required for accounting
- Trace product movement for recalls
- Regulatory compliance for inventory

### 5. Scalability
- Works with any number of transactions
- Supports product variants
- Multi-store inventory tracking

## Best Practices

### 1. Always Use Helper Functions

❌ **Don't:**
```typescript
await tenantDb.product.update({
  data: { stock: { increment: 10 } }
})
```

✅ **Do:**
```typescript
await updateStockWithTransaction(tenantDb, {
  productId,
  type: 'IN',
  quantity: 10,
  reason: 'Reason here'
})
```

### 2. Validate Before Stock Reduction

```typescript
// Always validate before OUT transactions
const check = await validateStockAvailability(
  tenantDb, productId, variantId, qty
)

if (!check.available) {
  return res.status(400).json({
    error: `Insufficient stock. Available: ${check.currentStock}`
  })
}
```

### 3. Regular Reconciliation

Run reconciliation:
- Daily (automated)
- After bulk imports
- After system migrations
- When discrepancies suspected

### 4. Monitor Inventory Transactions

Keep transactions table optimized:
- Index on productId, variantCombinationId, createdAt
- Archive old transactions (>2 years)
- Regular VACUUM on PostgreSQL

### 5. Handle Edge Cases

```typescript
try {
  await updateStockWithTransaction(...)
} catch (error) {
  if (error.message.includes('Insufficient stock')) {
    // Handle stock shortage
  } else {
    // Handle other errors
  }
}
```

## Migration Guide

### Existing Systems

If you have existing stock data without proper transactions:

1. **Create Initial Transactions**
   ```typescript
   // For each product with stock > 0
   await tenantDb.inventoryTransaction.create({
     productId,
     type: 'IN',
     quantity: currentStock,
     previousStock: 0,
     newStock: currentStock,
     reason: 'Initial stock',
     referenceNumber: 'INIT-' + Date.now()
   })
   ```

2. **Run Reconciliation**
   ```bash
   node scripts/reconcile-stock.js <userId> <tenantId>
   ```

3. **Verify Results**
   ```http
   GET /api/tenant/inventory/reconcile?tenantId=xxx
   ```

## Troubleshooting

### Problem: Stock Discrepancies

**Solution:**
```bash
# Check discrepancies
curl GET /api/tenant/inventory/reconcile?tenantId=xxx

# Reconcile
curl -X POST /api/tenant/inventory/reconcile \
  -H "Content-Type: application/json" \
  -d '{"tenantId":"xxx"}'
```

### Problem: Negative Stock

**Cause:** Transaction created without proper validation

**Solution:**
```typescript
// Always validate first
const check = await validateStockAvailability(...)
if (!check.available) {
  throw new Error('Insufficient stock')
}
```

### Problem: Missing Transactions

**Cause:** Direct stock updates bypassing helper functions

**Solution:**
1. Identify affected products
2. Review stock history
3. Create correcting transactions
4. Run reconciliation

## Performance Considerations

### Transaction Count

For products with many transactions (>10,000):
- Consider archiving old transactions
- Use indexed queries
- Cache calculated stock (with invalidation)

### Optimization

```typescript
// Batch reconciliation
const products = await tenantDb.product.findMany({
  where: { trackInventory: true }
})

await Promise.all(
  products.map(p => 
    syncStockFromTransactions(tenantDb, p.id, null)
  )
)
```

## Future Enhancements

1. **Stock Snapshots**
   - Daily stock snapshots for faster calculation
   - Only sum transactions since last snapshot

2. **Real-time Stock Updates**
   - WebSocket notifications for stock changes
   - Live stock availability on product pages

3. **Predictive Stock Alerts**
   - ML-based low stock predictions
   - Automated reorder suggestions

4. **Multi-warehouse Support**
   - Transfer transactions between warehouses
   - Store-specific stock levels

5. **Batch Operations**
   - Bulk stock adjustments
   - Import/export inventory

## Conclusion

The refactored stock calculation system provides:
- ✅ Accurate stock levels
- ✅ Complete audit trail
- ✅ Easy reconciliation
- ✅ Better debugging
- ✅ Compliance ready

All stock changes now flow through inventory transactions, ensuring data integrity and traceability throughout the system.
