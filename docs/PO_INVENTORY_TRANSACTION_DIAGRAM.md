# Purchase Order Item ↔ Inventory Transaction Relationship Diagram

## Entity Relationship

```
┌─────────────────────────────────────────────────────────────────────┐
│                    ONE-TO-MANY RELATIONSHIP                          │
└─────────────────────────────────────────────────────────────────────┘

┌──────────────────────────┐              ┌──────────────────────────┐
│   PurchaseOrderItem      │              │  InventoryTransaction    │
│  (Parent - One)          │              │  (Child - Many)          │
├──────────────────────────┤              ├──────────────────────────┤
│ id (PK)                  │◄─────────────│ id (PK)                  │
│ purchaseOrderId (FK)     │      1:N     │ purchaseOrderItemId (FK) │
│ productId (FK)           │              │ productId (FK)           │
│ description              │              │ storeId (FK)             │
│ quantity                 │              │ type (IN/OUT)            │
│ unitPrice                │              │ quantity                 │
│ receivedQty              │              │ previousStock            │
│ subtotal                 │              │ newStock                 │
│ taxAmount                │              │ reason                   │
│ total                    │              │ referenceNumber          │
│ createdAt                │              │ notes                    │
│ updatedAt                │              │ createdAt                │
│                          │              │ updatedAt                │
├──────────────────────────┤              ├──────────────────────────┤
│ Relations:               │              │ Relations:               │
│ - purchaseOrder          │              │ - purchaseOrderItem      │
│ - product                │              │ - product                │
│ - taxes[]                │              │ - store                  │
│ - inventoryTransactions[]│              │ - variantCombination     │
└──────────────────────────┘              └──────────────────────────┘

Delete Behavior: ON DELETE SET NULL
(Preserves inventory audit trail even if PO item is deleted)
```

## Data Flow: Receiving Items

```
┌─────────────────────────────────────────────────────────────────────┐
│              PURCHASE ORDER RECEIVING WORKFLOW                       │
└─────────────────────────────────────────────────────────────────────┘

1. Receive Items from Supplier
   ↓
┌──────────────────────────┐
│ User enters received qty │
│ on receive page          │
└──────────┬───────────────┘
           ↓
2. Update PurchaseOrderItem
   ↓
┌──────────────────────────────────┐
│ UPDATE purchase_order_items      │
│ SET receivedQty = receivedQty +  │
│     newReceiveQty                │
│ WHERE id = itemId                │
└──────────┬───────────────────────┘
           ↓
3. Create InventoryTransaction (NEW!)
   ↓
┌──────────────────────────────────────────────────┐
│ INSERT INTO inventory_transactions               │
│   productId = poItem.productId                   │
│   purchaseOrderItemId = poItem.id  ◄─ LINK!     │
│   storeId = po.storeId                           │
│   type = 'IN'                                    │
│   quantity = receiveQty                          │
│   previousStock = currentStock                   │
│   newStock = currentStock + receiveQty           │
│   reason = 'Purchase Order Receipt'              │
│   referenceNumber = po.poNumber                  │
└──────────┬───────────────────────────────────────┘
           ↓
4. Update Inventory
   ↓
┌──────────────────────────┐
│ UPDATE inventory         │
│ SET quantity = quantity  │
│     + receiveQty         │
│ WHERE productId, storeId │
└──────────────────────────┘
```

## Query Patterns

### Pattern 1: Get PO Item with Inventory History

```typescript
const poItem = await prisma.purchaseOrderItem.findUnique({
  where: { id: itemId },
  include: {
    purchaseOrder: {
      include: {
        supplier: true
      }
    },
    product: true,
    inventoryTransactions: {
      orderBy: { createdAt: 'desc' }
    }
  }
})

// Result structure:
{
  id: "po-item-123",
  description: "Widget A",
  quantity: 100,
  receivedQty: 75,
  inventoryTransactions: [
    {
      id: "txn-1",
      type: "IN",
      quantity: 50,
      createdAt: "2024-01-15T10:00:00Z",
      reason: "Purchase Order Receipt"
    },
    {
      id: "txn-2",
      type: "IN",
      quantity: 25,
      createdAt: "2024-01-20T14:30:00Z",
      reason: "Purchase Order Receipt"
    }
  ]
}
```

### Pattern 2: Get Inventory Transaction with Source PO

```typescript
const transaction = await prisma.inventoryTransaction.findUnique({
  where: { id: txnId },
  include: {
    product: true,
    store: true,
    purchaseOrderItem: {
      include: {
        purchaseOrder: {
          include: {
            supplier: true
          }
        }
      }
    }
  }
})

// Result structure:
{
  id: "txn-1",
  type: "IN",
  quantity: 50,
  product: { name: "Widget A" },
  store: { name: "Main Store" },
  purchaseOrderItem: {
    id: "po-item-123",
    description: "Widget A",
    purchaseOrder: {
      poNumber: "PO-2024-0001",
      supplier: {
        name: "ABC Suppliers"
      }
    }
  }
}
```

### Pattern 3: Receiving History Report

```typescript
// Get all inventory received from POs in date range
const receivingReport = await prisma.inventoryTransaction.findMany({
  where: {
    type: 'IN',
    purchaseOrderItemId: { not: null },
    createdAt: {
      gte: startDate,
      lte: endDate
    }
  },
  include: {
    product: true,
    store: true,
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

// Group by supplier
const bySupplier = receivingReport.reduce((acc, txn) => {
  const supplier = txn.purchaseOrderItem.purchaseOrder.supplier.name
  if (!acc[supplier]) acc[supplier] = []
  acc[supplier].push(txn)
  return acc
}, {})
```

## Use Case Examples

### Use Case 1: Audit Trail

**Scenario**: Accounting needs to verify where inventory came from

```
Question: "Where did we get 100 units of Product X?"

Query:
SELECT 
  it.quantity,
  it.createdAt,
  po.poNumber,
  s.name as supplier
FROM inventory_transactions it
JOIN purchase_order_items poi ON it.purchase_order_item_id = poi.id
JOIN purchase_orders po ON poi.purchase_order_id = po.id
JOIN suppliers s ON po.supplier_id = s.id
WHERE it.product_id = 'product-x-id'
  AND it.type = 'IN'
ORDER BY it.createdAt DESC

Answer:
- 50 units from PO-2024-0001 (ABC Suppliers) on Jan 15
- 50 units from PO-2024-0012 (XYZ Suppliers) on Jan 20
```

### Use Case 2: Cost Tracking

**Scenario**: Calculate average cost of inventory received

```typescript
const receivedItems = await prisma.inventoryTransaction.findMany({
  where: {
    productId: 'product-x-id',
    type: 'IN',
    purchaseOrderItemId: { not: null }
  },
  include: {
    purchaseOrderItem: {
      select: {
        unitPrice: true,
        quantity: true
      }
    }
  }
})

// Calculate weighted average cost
const totalCost = receivedItems.reduce((sum, txn) => 
  sum + (txn.quantity * txn.purchaseOrderItem.unitPrice), 0
)
const totalQty = receivedItems.reduce((sum, txn) => 
  sum + txn.quantity, 0
)
const avgCost = totalCost / totalQty
```

### Use Case 3: Supplier Performance

**Scenario**: Analyze which suppliers we receive most from

```typescript
const supplierStats = await prisma.supplier.findMany({
  include: {
    purchaseOrders: {
      include: {
        items: {
          include: {
            inventoryTransactions: {
              where: {
                type: 'IN',
                createdAt: {
                  gte: lastYear
                }
              }
            }
          }
        }
      }
    }
  }
})

// Calculate per supplier
const stats = supplierStats.map(supplier => {
  const totalReceived = supplier.purchaseOrders
    .flatMap(po => po.items)
    .flatMap(item => item.inventoryTransactions)
    .reduce((sum, txn) => sum + txn.quantity, 0)
  
  return {
    supplier: supplier.name,
    totalReceived,
    poCount: supplier.purchaseOrders.length
  }
})
```

### Use Case 4: Receiving Discrepancies

**Scenario**: Find items ordered vs actually received

```typescript
const discrepancies = await prisma.purchaseOrderItem.findMany({
  where: {
    purchaseOrder: {
      status: 'RECEIVED'
    }
  },
  include: {
    product: true,
    purchaseOrder: {
      include: {
        supplier: true
      }
    },
    inventoryTransactions: true
  }
})

// Find mismatches
const issues = discrepancies
  .filter(item => {
    const totalReceived = item.inventoryTransactions
      .reduce((sum, txn) => sum + txn.quantity, 0)
    return totalReceived !== item.quantity
  })
  .map(item => ({
    poNumber: item.purchaseOrder.poNumber,
    supplier: item.purchaseOrder.supplier.name,
    product: item.product.name,
    ordered: item.quantity,
    received: item.receivedQty,
    difference: item.quantity - item.receivedQty
  }))
```

## Benefits Summary

```
┌─────────────────────────────────────────────────────────────────────┐
│                    RELATIONSHIP BENEFITS                             │
└─────────────────────────────────────────────────────────────────────┘

1. 🔍 Complete Audit Trail
   ├─ Track every inventory movement back to source PO
   ├─ Know which supplier provided which stock
   └─ Maintain history even if PO is deleted

2. 📊 Enhanced Reporting
   ├─ Receiving reports by supplier
   ├─ Cost analysis of received inventory
   ├─ Supplier performance metrics
   └─ Discrepancy reports (ordered vs received)

3. 💰 Accurate Cost Tracking
   ├─ Link inventory costs to purchase prices
   ├─ Calculate weighted average costs
   └─ Track cost changes over time

4. ✅ Data Integrity
   ├─ Maintain referential integrity
   ├─ Prevent orphaned records
   └─ Preserve audit trail with SetNull

5. 🔗 Better Integration
   ├─ Connect purchasing to inventory
   ├─ Link to accounting journal entries
   └─ Support FIFO/LIFO cost methods

6. 📈 Business Intelligence
   ├─ Analyze receiving patterns
   ├─ Forecast based on historical data
   └─ Optimize supplier relationships
```

## Migration Steps

### 1. Generate Migration
```bash
npx prisma migrate dev --name add_po_item_inventory_transaction_relation --schema prisma/schema-tenant.prisma
```

### 2. Review Migration SQL
```sql
-- Expected migration SQL:
ALTER TABLE "inventory_transactions" 
ADD COLUMN "purchase_order_item_id" TEXT;

CREATE INDEX "inventory_transactions_purchase_order_item_id_idx" 
ON "inventory_transactions"("purchase_order_item_id");

ALTER TABLE "inventory_transactions" 
ADD CONSTRAINT "inventory_transactions_purchase_order_item_id_fkey" 
FOREIGN KEY ("purchase_order_item_id") 
REFERENCES "purchase_order_items"("id") 
ON DELETE SET NULL 
ON UPDATE CASCADE;
```

### 3. Apply to All Tenant Databases
```bash
# Your tenant migration script here
```

### 4. Update Receive API
Add code to create inventory transactions when receiving items (see documentation)

### 5. Test
- Create PO and receive items
- Verify inventory transactions created with PO link
- Query relationships both ways
- Test delete scenarios

---

**Relationship Type:** One-to-Many
**Parent:** PurchaseOrderItem (one)
**Child:** InventoryTransaction (many)
**Cascade:** ON DELETE SET NULL (preserves audit trail)
**Index:** Added on purchaseOrderItemId for performance
**Status:** Schema Ready - Migration Required

**Date:** December 7, 2025
