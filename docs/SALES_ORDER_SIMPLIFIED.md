# Sales Order System - Simplified Implementation (Updated)

## 🔄 Changes from Original Design

### Removed Models
- ❌ **Delivery** model removed
- ❌ **DeliveryItem** model removed  
- ❌ **DeliveryStatus** enum removed

### Simplified Approach
Instead of separate Delivery management, we now use **InventoryTransaction** directly to track sales order fulfillment.

## 📋 Current Models (3 models)

### 1. SalesOrder Model
Main sales order document tracking customer orders.

```prisma
model SalesOrder {
  id              String   @id @default(cuid())
  soNumber        String   // e.g., "SO-2024-0001"
  customerId      String
  storeId         String
  
  orderDate       DateTime
  deliveryDate    DateTime?
  expectedDeliveryDate DateTime?
  
  subtotal        Decimal  @db.Decimal(10, 2)
  taxAmount       Decimal  @db.Decimal(10, 2)
  total           Decimal  @db.Decimal(10, 2)
  
  status          SalesOrderStatus @default(DRAFT)
  invoiceId       String?  // Link to invoice when created
  
  // Relations
  customer        Customer @relation(...)
  store           Store @relation(...)
  items           SalesOrderItem[]
  invoice         Invoice? @relation(...)
  inventoryTransactions InventoryTransaction[] // Track fulfillment
}
```

### 2. SalesOrderItem Model
Line items on sales orders.

```prisma
model SalesOrderItem {
  id              String   @id @default(cuid())
  salesOrderId    String
  productId       String?
  variantCombinationId String?
  
  description     String
  quantity        Decimal  @db.Decimal(10, 3)
  unitPrice       Decimal  @db.Decimal(10, 2)
  deliveredQty    Decimal  @default(0) @db.Decimal(10, 3)
  
  subtotal        Decimal  @db.Decimal(10, 2)
  taxAmount       Decimal  @db.Decimal(10, 2)
  total           Decimal  @db.Decimal(10, 2)
  
  // Relations
  salesOrder      SalesOrder @relation(...)
  product         Product? @relation(...)
  variantCombination ProductVariantCombination? @relation(...)
  taxes           SalesOrderItemTax[]
}
```

### 3. SalesOrderItemTax Model
Tax details per item.

```prisma
model SalesOrderItemTax {
  id              String   @id @default(cuid())
  soItemId        String
  taxId           String
  
  taxName         String
  taxRate         Decimal  @db.Decimal(5, 2)
  taxType         TaxType
  taxAmount       Decimal  @db.Decimal(10, 2)
  
  // Relations
  soItem          SalesOrderItem @relation(...)
  tax             Tax @relation(...)
}
```

### 4. InventoryTransaction (Updated)
Extended to support sales orders.

```prisma
model InventoryTransaction {
  id                   String   @id @default(cuid())
  productId            String
  variantCombinationId String?
  purchaseOrderItemId  String?  // For purchases
  salesOrderId         String?  // For sales (NEW)
  storeId              String
  type                 InventoryTransactionType
  quantity             Int
  previousStock        Int
  newStock             Int
  reason               String?
  referenceNumber      String?
  notes                String?
  
  // Relations
  product            Product? @relation(...)
  variantCombination ProductVariantCombination? @relation(...)
  purchaseOrderItem  PurchaseOrderItem? @relation(...)
  salesOrder         SalesOrder? @relation(...)  // NEW
  store              Store @relation(...)
}
```

## 🔄 Simplified Workflow

```
1. Create Sales Order (SO-2025-0001)
   Status: DRAFT
   ↓
2. Confirm Sales Order
   Status: CONFIRMED → PROCESSING
   ↓
3. Fulfill/Ship Items (Create InventoryTransaction)
   Type: SALES
   Quantity: -10 (negative for sales)
   salesOrderId: Link to SO
   Update: SalesOrderItem.deliveredQty
   Update: Product.stock (decrease)
   Status: PROCESSING → DELIVERED
   ↓
4. Create Invoice from Sales Order
   Link: Invoice.id → SalesOrder.invoiceId
   Status: DELIVERED → INVOICED
   ↓
5. Record Payment
   Update: Invoice.amountPaid
   Create: Journal Entry (DR Cash, CR AR)
   Status: INVOICED → CLOSED
```

## 📊 Status Flow (Unchanged)

```
DRAFT
  ↓
CONFIRMED
  ↓
PROCESSING
  ↓
PARTIALLY_DELIVERED
  ↓
DELIVERED
  ↓
INVOICED
  ↓
CLOSED

(CANCELLED at any point)
```

## 💾 How to Track Fulfillment

### When Fulfilling a Sales Order

```typescript
// 1. Create inventory transaction for each item
for (const item of salesOrder.items) {
  await tenantClient.inventoryTransaction.create({
    data: {
      productId: item.productId,
      variantCombinationId: item.variantCombinationId,
      salesOrderId: salesOrder.id,  // Link to sales order
      storeId: salesOrder.storeId,
      type: "SALES",
      quantity: -item.quantity,  // Negative for sales
      previousStock: product.stock,
      newStock: product.stock - item.quantity,
      referenceNumber: salesOrder.soNumber,
      notes: `Fulfilled from ${salesOrder.soNumber}`
    }
  })

  // 2. Update product stock
  await tenantClient.product.update({
    where: { id: item.productId },
    data: {
      stock: { decrement: item.quantity }
    }
  })

  // 3. Update delivered quantity
  await tenantClient.salesOrderItem.update({
    where: { id: item.id },
    data: {
      deliveredQty: item.quantity
    }
  })
}

// 4. Update sales order status
await tenantClient.salesOrder.update({
  where: { id: salesOrder.id },
  data: {
    status: "DELIVERED",
    deliveryDate: new Date()
  }
})
```

## 📈 Advantages of Simplified Approach

### ✅ Pros
1. **Simpler data model** - 3 models instead of 5
2. **Direct tracking** - InventoryTransaction directly links to SalesOrder
3. **Fewer tables** - Easier to maintain and query
4. **Reuses existing pattern** - Same as PurchaseOrder approach
5. **Less complex relationships** - No intermediate delivery model

### ⚠️ Limitations
1. **No delivery tracking** - Can't track shipment status (IN_TRANSIT, etc.)
2. **No carrier info** - No place to store tracking numbers or carrier details
3. **No partial shipments** - All items fulfilled at once (or manual tracking)
4. **No delivery dates** - Only sales order deliveryDate field
5. **No delivery employee** - Can't track who physically delivered

### 💡 Workarounds

**For Tracking Numbers:**
```typescript
// Use inventoryTransaction.referenceNumber
await tenantClient.inventoryTransaction.create({
  data: {
    ...
    referenceNumber: "TRACKING-1234567890",
    notes: "Shipped via DHL"
  }
})
```

**For Partial Shipments:**
```typescript
// Create multiple inventory transactions
// Transaction 1: Partial shipment
await createInventoryTransaction({
  salesOrderId,
  productId,
  quantity: -5,  // Ship 5 out of 10
  notes: "Partial shipment 1 of 2"
})

// Update delivered qty
await updateSalesOrderItem({
  deliveredQty: { increment: 5 }
})

// Transaction 2: Complete shipment later
await createInventoryTransaction({
  salesOrderId,
  productId,
  quantity: -5,  // Ship remaining 5
  notes: "Final shipment 2 of 2"
})
```

**For Delivery Employee:**
```typescript
// Use inventoryTransaction.notes
await tenantClient.inventoryTransaction.create({
  data: {
    ...
    notes: `Delivered by: ${employeeName} (${employeeId})`
  }
})
```

## 🔢 Calculations

### Check Fulfillment Status
```typescript
// Calculate delivered quantity from inventory transactions
const transactions = await tenantClient.inventoryTransaction.findMany({
  where: {
    salesOrderId: salesOrder.id,
    productId: item.productId,
    type: "SALES"
  }
})

const totalShipped = transactions.reduce((sum, t) => 
  sum + Math.abs(t.quantity), 0
)

const remainingToShip = item.quantity - totalShipped

if (remainingToShip === 0) {
  status = "DELIVERED"
} else if (totalShipped > 0) {
  status = "PARTIALLY_DELIVERED"
}
```

## 📒 Journal Entries

### On Fulfillment (Create InventoryTransaction)
```
Date: 2025-12-07
Reference: SO-2025-0001

DR  Cost of Goods Sold       $800
    CR  Inventory                   $800
```

### On Invoice Creation
```
Date: 2025-12-07
Reference: INV-2025-0001

DR  Accounts Receivable     $1,375
    CR  Sales Revenue               $1,250
    CR  Output Tax Payable          $125
```

### On Payment Received
```
Date: 2025-12-10
Reference: INV-2025-0001-PAY-1

DR  Cash/Bank Account       $1,375
    CR  Accounts Receivable         $1,375
```

## 🎯 API Endpoints Needed

### Sales Orders
- `POST /api/tenant/sales-orders` - Create sales order
- `GET /api/tenant/sales-orders` - List sales orders
- `GET /api/tenant/sales-orders/[id]` - Get details
- `PUT /api/tenant/sales-orders/[id]` - Update
- `DELETE /api/tenant/sales-orders/[id]` - Delete
- `POST /api/tenant/sales-orders/[id]/confirm` - Confirm order
- `POST /api/tenant/sales-orders/[id]/fulfill` - Fulfill order (create inventory transactions)
- `POST /api/tenant/sales-orders/[id]/create-invoice` - Generate invoice

### Inventory Transactions
- `GET /api/tenant/inventory-transactions?salesOrderId=[id]` - Get fulfillment history

## 📁 Frontend Pages Needed

```
/dashboard/sales-orders
├── page.tsx (List)
├── new/page.tsx (Create)
└── [id]/
    ├── page.tsx (Details)
    ├── edit/page.tsx (Edit)
    ├── fulfill/page.tsx (Create inventory transactions)
    └── create-invoice/page.tsx (Generate invoice)
```

## 🧪 Testing Checklist

- [ ] Create sales order with items
- [ ] Add multiple taxes to items
- [ ] Confirm sales order
- [ ] Fulfill order completely (all items)
- [ ] Verify inventory reduced
- [ ] Verify inventory transactions created
- [ ] Fulfill order partially (some items)
- [ ] Verify partial fulfillment status
- [ ] Create invoice from sales order
- [ ] Record payment on invoice
- [ ] Verify journal entries created
- [ ] Test cancellation

## 📖 Comparison: Before vs After

| Feature | With Delivery Models | Simplified (Current) |
|---------|---------------------|---------------------|
| **Models** | 5 (SO, SOItem, SOItemTax, Delivery, DeliveryItem) | 3 (SO, SOItem, SOItemTax) |
| **Fulfillment Tracking** | Delivery model | InventoryTransaction |
| **Tracking Numbers** | delivery.trackingNumber | transaction.referenceNumber |
| **Carrier Info** | delivery.carrier | transaction.notes |
| **Partial Shipments** | Multiple DeliveryItems | Multiple InventoryTransactions |
| **Status Tracking** | DeliveryStatus enum | SalesOrderStatus only |
| **Employee Tracking** | delivery.deliveredBy | transaction.notes |
| **Complexity** | Higher | Lower |
| **Query Complexity** | Join through Delivery | Direct join to SO |

## 🚀 Next Steps

1. ✅ **Schema Updated** - Delivery models removed
2. ✅ **Schema Validated** - No errors
3. ⏳ **Run Migration** - Apply changes to databases
4. ⏳ **Build API Routes** - Sales order CRUD
5. ⏳ **Build Fulfillment API** - Create inventory transactions
6. ⏳ **Build Frontend** - Sales order management UI
7. ⏳ **Implement Journal Entries** - Auto-create on fulfillment

## 📝 Summary

The simplified Sales Order system:
- ✅ Uses **3 models** instead of 5
- ✅ Leverages existing **InventoryTransaction** for fulfillment
- ✅ Maintains **all core functionality** (orders, items, taxes, fulfillment)
- ✅ Simplifies **data relationships** and queries
- ✅ Reduces **complexity** while keeping flexibility
- ⚠️ Trades **dedicated delivery tracking** for simpler architecture

**Status:** ✅ Schema Updated & Validated  
**Ready For:** Migration and API Development  
**Last Updated:** 2025-12-07
