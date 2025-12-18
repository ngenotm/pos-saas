# Purchase Order Item - Inventory Transaction Relationship

## Overview
Added one-to-many relationship between `PurchaseOrderItem` and `InventoryTransaction` to track inventory movements when purchase order items are received.

## Schema Changes

### InventoryTransaction Model
Added new field:
```prisma
purchaseOrderItemId   String?  // Optional: Link to purchase order item that triggered this transaction
```

Added new relation:
```prisma
purchaseOrderItem     PurchaseOrderItem? @relation(fields: [purchaseOrderItemId], references: [id], onDelete: SetNull)
```

Added new index:
```prisma
@@index([purchaseOrderItemId])
```

### PurchaseOrderItem Model
Added new relation:
```prisma
inventoryTransactions InventoryTransaction[]  // Track inventory movements when items are received
```

## Relationship Details

- **Type**: One-to-Many
- **Parent**: `PurchaseOrderItem` (one)
- **Child**: `InventoryTransaction` (many)
- **Delete Behavior**: `SetNull` - When a PurchaseOrderItem is deleted, the `purchaseOrderItemId` in related InventoryTransactions is set to null (preserves audit trail)

## Use Cases

### 1. Track Inventory Received from Purchase Orders
When items are received from a purchase order, create inventory transactions linked to the PO item:

```typescript
// Example: Recording received items
const inventoryTransaction = await tenantDb.inventoryTransaction.create({
  data: {
    productId: poItem.productId,
    purchaseOrderItemId: poItem.id,  // Link to PO item
    storeId: purchaseOrder.storeId,
    type: 'IN',
    quantity: receivedQty,
    previousStock: currentStock,
    newStock: currentStock + receivedQty,
    reason: 'Purchase Order Receipt',
    referenceNumber: purchaseOrder.poNumber,
    notes: `Received from PO ${purchaseOrder.poNumber}`
  }
})
```

### 2. Audit Trail
Query all inventory movements for a specific purchase order item:

```typescript
const poItem = await tenantDb.purchaseOrderItem.findUnique({
  where: { id: poItemId },
  include: {
    inventoryTransactions: {
      orderBy: { createdAt: 'desc' }
    }
  }
})

// Shows all inventory transactions linked to this PO item
console.log(poItem.inventoryTransactions)
```

### 3. Inventory Reconciliation
Find which purchase order caused a specific inventory transaction:

```typescript
const transaction = await tenantDb.inventoryTransaction.findUnique({
  where: { id: transactionId },
  include: {
    purchaseOrderItem: {
      include: {
        purchaseOrder: true,
        product: true
      }
    }
  }
})

// Shows: transaction -> PO item -> PO -> details
```

### 4. Purchase Order Inventory Impact Report
Get all inventory movements from a specific purchase order:

```typescript
const purchaseOrder = await tenantDb.purchaseOrder.findUnique({
  where: { id: poId },
  include: {
    items: {
      include: {
        inventoryTransactions: true,
        product: true
      }
    }
  }
})

// Calculate total inventory impact
const totalReceived = purchaseOrder.items.reduce((sum, item) => {
  const received = item.inventoryTransactions.reduce((itemSum, txn) => 
    itemSum + txn.quantity, 0
  )
  return sum + received
}, 0)
```

## Migration Required

Run Prisma migration to apply schema changes:

```bash
# Generate migration
npx prisma migrate dev --name add_po_item_inventory_transaction_relation --schema prisma/schema-tenant.prisma

# Apply to all tenant databases
# (Use your tenant migration script)
```

## Database Changes

**New Column:**
- `inventory_transactions.purchase_order_item_id` (TEXT, nullable)

**New Index:**
- `inventory_transactions_purchase_order_item_id_idx`

**New Foreign Key:**
- `inventory_transactions.purchase_order_item_id` → `purchase_order_items.id`
- ON DELETE: SET NULL

## Benefits

1. **Complete Audit Trail**: Track exactly which PO items caused which inventory movements
2. **Inventory Accuracy**: Link stock increases to their source purchase orders
3. **Reporting**: Generate reports showing inventory received by PO
4. **Reconciliation**: Match inventory transactions to purchase orders for accounting
5. **Traceability**: Track product journey from PO → Receipt → Inventory
6. **Analytics**: Analyze receiving efficiency and patterns

## Example: Receive API Integration

Update the receive API to create inventory transactions:

```typescript
// In /api/tenant/purchase-orders/[id]/receive/route.ts

// After updating PO item received quantities
for (const item of body.items) {
  const poItem = purchaseOrder.items.find(i => i.id === item.itemId)
  
  // Update PO item
  await tenantDb.purchaseOrderItem.update({
    where: { id: item.itemId },
    data: { receivedQty: /* new quantity */ }
  })
  
  // Create inventory transaction with PO link
  if (poItem.productId) {
    const currentStock = await getCurrentStock(poItem.productId, storeId)
    
    await tenantDb.inventoryTransaction.create({
      data: {
        productId: poItem.productId,
        purchaseOrderItemId: poItem.id,  // 👈 Link to PO item
        storeId: purchaseOrder.storeId,
        type: 'IN',
        quantity: receiveQty,
        previousStock: currentStock,
        newStock: currentStock + receiveQty,
        reason: 'Purchase Order Receipt',
        referenceNumber: purchaseOrder.poNumber,
        notes: `Received ${receiveQty} units from ${purchaseOrder.poNumber}`
      }
    })
  }
}
```

## Query Examples

### Get PO with all inventory movements
```typescript
const po = await tenantDb.purchaseOrder.findUnique({
  where: { id: poId },
  include: {
    items: {
      include: {
        product: true,
        inventoryTransactions: {
          orderBy: { createdAt: 'desc' }
        }
      }
    }
  }
})
```

### Get inventory transactions from POs in date range
```typescript
const transactions = await tenantDb.inventoryTransaction.findMany({
  where: {
    purchaseOrderItemId: { not: null },
    createdAt: {
      gte: startDate,
      lte: endDate
    }
  },
  include: {
    purchaseOrderItem: {
      include: {
        purchaseOrder: {
          include: {
            supplier: true
          }
        }
      }
    },
    product: true
  }
})
```

### Get receiving history for a product
```typescript
const receivingHistory = await tenantDb.inventoryTransaction.findMany({
  where: {
    productId: productId,
    type: 'IN',
    purchaseOrderItemId: { not: null }
  },
  include: {
    purchaseOrderItem: {
      include: {
        purchaseOrder: {
          include: {
            supplier: true
          }
        }
      }
    }
  },
  orderBy: { createdAt: 'desc' }
})
```

## Testing Checklist

- [ ] Create PO and receive items - verify inventory transactions created with PO link
- [ ] Query PO items with inventory transactions - verify relationship works
- [ ] Delete PO item - verify inventory transactions set `purchaseOrderItemId` to null
- [ ] Generate receiving report - verify data includes PO information
- [ ] Check inventory audit trail - verify can trace back to source PO

## Related Documentation

- [Purchase Order Receiving](./PURCHASE_ORDER_RECEIVING.md)
- [Inventory Transaction System](./INVENTORY_TRANSACTIONS.md)
- [Purchase Order to Bill Conversion](./PURCHASE_ORDER_TO_BILL_CONVERSION.md)

---

**Date Added:** December 7, 2025
**Status:** Schema Updated - Migration Required
