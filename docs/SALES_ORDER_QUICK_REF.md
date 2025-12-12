# Sales Order System - Quick Reference

## 📋 Models Overview

### Core Models
1. **SalesOrder** - Main order document
2. **SalesOrderItem** - Order line items
3. **SalesOrderItemTax** - Tax details per item
4. **Delivery** - Goods delivery tracking
5. **DeliveryItem** - Items per delivery

## 🔄 Complete Workflow

```
1. Create Sales Order (SO-2025-0001)
   ↓
2. Confirm Sales Order
   ↓
3. Create Delivery (DEL-2025-0001)
   ↓
4. Update Inventory (decrease stock)
   ↓
5. Create Invoice (INV-2025-0001)
   ↓
6. Record Payment
   ↓
7. Create Journal Entry
```

## 📊 Status Flow

### Sales Order Status
```
DRAFT
  ↓
CONFIRMED (customer confirms order)
  ↓
PROCESSING (preparing items)
  ↓
PARTIALLY_DELIVERED (some items shipped)
  ↓
DELIVERED (all items shipped)
  ↓
INVOICED (invoice created)
  ↓
CLOSED (payment received, complete)
```

### Delivery Status
```
PENDING
  ↓
IN_TRANSIT
  ↓
DELIVERED / FAILED / CANCELLED / RETURNED
```

## 🗂️ Key Fields

### SalesOrder
- `soNumber`: "SO-2025-0001"
- `customerId`: Link to customer
- `orderDate`: When order placed
- `expectedDeliveryDate`: Expected delivery
- `deliveryDate`: Actual delivery
- `invoiceId`: Link to invoice (when created)
- `status`: Current order status
- `total`: Order total amount

### Delivery
- `deliveryNumber`: "DEL-2025-0001"
- `salesOrderId`: Link to sales order
- `deliveryDate`: When delivered
- `trackingNumber`: Shipping tracking
- `carrier`: Shipping company
- `deliveredBy`: Employee ID
- `status`: Delivery status

## 💾 Database Relations

```
Customer
  └─ SalesOrder (1:many)
      ├─ SalesOrderItem (1:many)
      │   ├─ SalesOrderItemTax (1:many)
      │   ├─ Product (many:1)
      │   └─ DeliveryItem (1:many)
      ├─ Delivery (1:many)
      │   └─ DeliveryItem (1:many)
      └─ Invoice (1:1)
          └─ InvoicePayment (1:many)
```

## 🔢 Number Sequences

- Sales Orders: `SO-YYYY-####` (e.g., SO-2025-0001)
- Deliveries: `DEL-YYYY-####` (e.g., DEL-2025-0001)
- Invoices: `INV-YYYY-####` (e.g., INV-2025-0001)

## 📈 Calculations

### Order Total
```typescript
itemSubtotal = quantity * unitPrice
itemTaxAmount = itemSubtotal * (taxRate / 100)
itemTotal = itemSubtotal + itemTaxAmount

orderSubtotal = sum(all itemSubtotals)
orderTaxAmount = sum(all itemTaxAmounts)
orderTotal = orderSubtotal + orderTaxAmount
```

### Delivery Tracking
```typescript
deliveredQty = sum(deliveryItems.quantity)
remainingQty = salesOrderItem.quantity - deliveredQty

if (all items: deliveredQty >= quantity) {
  salesOrder.status = "DELIVERED"
} else if (any item: deliveredQty > 0) {
  salesOrder.status = "PARTIALLY_DELIVERED"
}
```

## 🛠️ Common Operations

### Create Sales Order
```typescript
await tenantClient.salesOrder.create({
  data: {
    soNumber: await generateSONumber(storeId),
    customerId,
    storeId,
    orderDate: new Date(),
    status: "DRAFT",
    subtotal, taxAmount, total,
    items: {
      create: itemsData
    }
  }
})
```

### Confirm Sales Order
```typescript
await tenantClient.salesOrder.update({
  where: { id },
  data: {
    status: "CONFIRMED",
    approvedBy: employeeId,
    approvedAt: new Date()
  }
})
```

### Create Delivery
```typescript
await tenantClient.delivery.create({
  data: {
    deliveryNumber: await generateDeliveryNumber(storeId),
    salesOrderId,
    storeId,
    deliveryDate: new Date(),
    status: "PENDING",
    items: {
      create: deliveryItemsData
    }
  }
})
```

### Complete Delivery
```typescript
// 1. Update delivery status
await tenantClient.delivery.update({
  where: { id },
  data: { status: "DELIVERED" }
})

// 2. Update delivered quantities
for (const item of deliveryItems) {
  await tenantClient.salesOrderItem.update({
    where: { id: item.salesOrderItemId },
    data: {
      deliveredQty: { increment: item.quantity }
    }
  })
}

// 3. Create inventory transactions
await createInventoryTransactions(delivery)

// 4. Update sales order status
await updateSalesOrderStatus(salesOrderId)
```

### Create Invoice from SO
```typescript
const invoice = await tenantClient.invoice.create({
  data: {
    invoiceNumber: await generateInvoiceNumber(storeId),
    customerId: salesOrder.customerId,
    storeId: salesOrder.storeId,
    subtotal: salesOrder.subtotal,
    taxAmount: salesOrder.taxAmount,
    total: salesOrder.total,
    amountDue: salesOrder.total,
    status: "SENT",
    items: {
      create: salesOrder.items.map(mapToInvoiceItem)
    }
  }
})

await tenantClient.salesOrder.update({
  where: { id: salesOrder.id },
  data: {
    invoiceId: invoice.id,
    status: "INVOICED"
  }
})
```

## 📒 Journal Entries

### On Delivery (COGS)
```
DR  Cost of Goods Sold         $XXX
    CR  Inventory                     $XXX
```

### On Invoice Creation
```
DR  Accounts Receivable        $XXX
    CR  Sales Revenue                 $XXX
    CR  Output Tax Payable            $XX
```

### On Payment Received
```
DR  Cash/Bank                  $XXX
    CR  Accounts Receivable           $XXX
```

## 🎯 Account Mappings Needed

Create in `account_mappings` table:
```json
{
  "salesMappings": {
    "accountsReceivableAccountId": "acc_1100",  // AR account
    "salesRevenueAccountId": "acc_4000",        // Revenue account
    "outputTaxAccountId": "acc_2100",           // Sales Tax Payable
    "cogsAccountId": "acc_5000"                 // Cost of Goods Sold
  }
}
```

## 🔐 Permissions Required

Module: `sales-orders`
Actions:
- `view` - View sales orders
- `create` - Create sales orders
- `update` - Edit sales orders
- `delete` - Delete sales orders
- `approve` - Approve sales orders

Module: `deliveries`
Actions:
- `view` - View deliveries
- `create` - Create deliveries
- `update` - Edit deliveries
- `delete` - Delete deliveries
- `complete` - Complete deliveries

## 📁 File Structure

```
app/api/tenant/
├── sales-orders/
│   ├── route.ts (GET, POST)
│   └── [id]/
│       ├── route.ts (GET, PUT, DELETE)
│       ├── confirm/route.ts
│       ├── cancel/route.ts
│       └── create-invoice/route.ts
└── deliveries/
    ├── route.ts (GET, POST)
    └── [id]/
        ├── route.ts (GET, PUT, DELETE)
        ├── complete/route.ts
        └── cancel/route.ts

app/dashboard/
├── sales-orders/
│   ├── page.tsx (List)
│   ├── [id]/
│   │   ├── page.tsx (Details)
│   │   ├── edit/page.tsx
│   │   └── deliver/page.tsx
│   └── new/page.tsx
└── deliveries/
    ├── page.tsx (List)
    ├── [id]/page.tsx (Details)
    └── new/page.tsx
```

## 🧪 Testing Checklist

- [ ] Create sales order with items
- [ ] Add taxes to items
- [ ] Confirm sales order
- [ ] Create delivery for SO
- [ ] Complete delivery (full)
- [ ] Create delivery (partial)
- [ ] Verify inventory reduction
- [ ] Create invoice from SO
- [ ] Record payment on invoice
- [ ] Verify journal entries created
- [ ] Check account balances updated
- [ ] Test cancellation scenarios

## 📖 Related Documentation

- [SALES_ORDER_SYSTEM.md](./SALES_ORDER_SYSTEM.md) - Complete guide
- [JOURNAL_ENTRY_IMPLEMENTATION.md](./JOURNAL_ENTRY_IMPLEMENTATION.md) - Journal entries
- [INVOICE_SYSTEM_QUICK_REF.md](./INVOICE_SYSTEM_QUICK_REF.md) - Invoice system

## 🚀 Next Steps

1. Run migration: `npx prisma migrate dev --schema prisma/schema-tenant.prisma`
2. Generate Prisma client: `npx prisma generate --schema prisma/schema-tenant.prisma`
3. Create API routes for sales orders
4. Create API routes for deliveries
5. Build UI pages for sales orders
6. Build UI pages for deliveries
7. Implement journal entry automation
8. Add permissions and access control
9. Create reports and analytics

---

**Status:** Schema Ready ✅  
**Last Updated:** 2025-12-07
