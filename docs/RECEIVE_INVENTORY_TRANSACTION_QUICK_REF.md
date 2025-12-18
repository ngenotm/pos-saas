# Purchase Order Receive - Inventory Transaction Quick Reference

## What It Does

When you receive items from a purchase order, the system now:

1. ✅ Updates `receivedQty` on PO item
2. ✅ Creates `InventoryTransaction` record
3. ✅ Updates stock levels (product or variant)
4. ✅ Links transaction to PO item (`purchaseOrderItemId`)
5. ✅ Tracks variant if applicable (`variantCombinationId`)

---

## File Changed

**`app/api/tenant/purchase-orders/[id]/receive/route.ts`**

---

## Flow Diagram

```
Receive API Called
       ↓
  Validate Items
       ↓
For Each Item:
  ├── Update PO Item receivedQty
  ├── Get Current Stock
  │   ├─→ If variant: Get variant.stock
  │   └─→ Else: Get product.stock
  ├── Update Stock
  │   ├─→ If variant: variant.stock += qty
  │   └─→ Else: product.stock += qty
  └── Create InventoryTransaction
      ├── productId
      ├── variantCombinationId (if variant)
      ├── purchaseOrderItemId (link)
      ├── type: 'IN'
      ├── quantity
      ├── previousStock
      └── newStock
```

---

## Code Changes

### Stock Update

```typescript
// Variant Product
if (poItem.variantCombinationId) {
  // Update variant stock
  await tenantDb.productVariantCombination.update({
    where: { id: poItem.variantCombinationId },
    data: { stock: { increment: receiveQty } }
  })
}
// Simple Product
else {
  // Update product stock
  await tenantDb.product.update({
    where: { id: poItem.productId },
    data: { stock: { increment: receiveQty } }
  })
}
```

### Transaction Creation

```typescript
await tenantDb.inventoryTransaction.create({
  data: {
    productId: poItem.productId,
    variantCombinationId: poItem.variantCombinationId || null,
    purchaseOrderItemId: poItem.id,
    storeId: purchaseOrder.storeId,
    type: 'IN',
    quantity: receiveQty,
    previousStock: currentStock,
    newStock: currentStock + receiveQty,
    reason: 'Purchase order received',
    referenceNumber: purchaseOrder.poNumber || purchaseOrder.id,
    notes: body.notes || `Received from PO: ${purchaseOrder.poNumber}`
  }
})
```

---

## Relationship

**One-to-Many**: `PurchaseOrderItem` → `InventoryTransaction[]`

```
PurchaseOrderItem (1)
  ├── InventoryTransaction #1 (Received 30 units on Dec 1)
  ├── InventoryTransaction #2 (Received 20 units on Dec 7)
  └── InventoryTransaction #3 (Returned 5 units on Dec 10)
```

---

## Quick Tests

### Test 1: Simple Product
```bash
# Receive 10 units of simple product
POST /api/tenant/purchase-orders/po-123/receive
{
  "items": [{ "itemId": "poi-456", "receiveQty": 10 }]
}

# Check:
# ✅ Product.stock += 10
# ✅ InventoryTransaction created with variantCombinationId = null
```

### Test 2: Variant Product
```bash
# Receive 10 units of variant (Size: Small, Color: Red)
POST /api/tenant/purchase-orders/po-123/receive
{
  "items": [{ "itemId": "poi-789", "receiveQty": 10 }]
}

# Check:
# ✅ ProductVariantCombination.stock += 10
# ✅ InventoryTransaction created with variantCombinationId = "var-xyz"
```

### Test 3: Partial Receiving
```bash
# Day 1: Receive 30 units
POST /receive { "items": [{ "itemId": "poi-123", "receiveQty": 30 }] }

# Day 2: Receive 20 units
POST /receive { "items": [{ "itemId": "poi-123", "receiveQty": 20 }] }

# Check:
# ✅ Two InventoryTransactions with same purchaseOrderItemId
# ✅ Stock increased by total 50
```

---

## Query Examples

### Get Transactions for PO Item

```typescript
const transactions = await tenantDb.inventoryTransaction.findMany({
  where: { purchaseOrderItemId: "poi-123" }
})
```

### Get Receiving History for Variant

```typescript
const transactions = await tenantDb.inventoryTransaction.findMany({
  where: {
    variantCombinationId: "var-789",
    type: 'IN'
  }
})
```

---

## Checklist

Before deploying:
- [ ] Test simple product receiving
- [ ] Test variant product receiving
- [ ] Test partial receiving (multiple transactions)
- [ ] Verify stock levels update correctly
- [ ] Verify transactions link to PO items
- [ ] Check variant tracking works

---

## Related Docs

📄 **Full Guide**: `RECEIVE_INVENTORY_TRANSACTION_IMPLEMENTATION.md`  
📄 **Schema**: `schema-tenant.prisma` (InventoryTransaction model)  
📄 **Variant UI**: `PURCHASE_ORDER_VARIANT_UI_QUICK_REF.md`

---

**Status**: ✅ Ready to test
