# Bill & Purchase Order Quick Reference

## 📋 Models Overview

### Supplier
Vendors we buy from
```typescript
Supplier {
  id, name, email, phone, address
  taxId, registrationNo
  paymentTerms, creditLimit
  isActive
  bills[], purchaseOrders[]
}
```

### Bill (Supplier Invoice)
What we owe suppliers
```typescript
Bill {
  id, billNumber, supplierId, storeId
  billDate, dueDate, reference
  subtotal, taxAmount, total
  paidAmount, balanceDue
  status: BillStatus
  paymentStatus: BillPaymentStatus
  items[], payments[]
}
```

### BillItem
Line items on bills
```typescript
BillItem {
  id, billId, productId
  description, quantity, unitPrice
  subtotal, taxAmount, total
  taxes[] // Multiple taxes per item
}
```

### BillPayment
Payments to suppliers
```typescript
BillPayment {
  id, billId, paymentMethodId
  amount, paymentDate
  transactionId, reference
  status: PaymentStatus
}
```

### PurchaseOrder
Orders placed to suppliers
```typescript
PurchaseOrder {
  id, poNumber, supplierId, storeId
  orderDate, expectedDate, receivedDate
  subtotal, taxAmount, total
  status: PurchaseOrderStatus
  approvedBy, approvedAt
  items[]
}
```

### PurchaseOrderItem
Line items on POs
```typescript
PurchaseOrderItem {
  id, purchaseOrderId, productId
  description, quantity, unitPrice
  receivedQty // Track received quantity
  subtotal, taxAmount, total
  taxes[]
}
```

## 🔄 Status Flows

### Bill Status
```
DRAFT → RECEIVED → PARTIALLY_PAID → PAID
                ↓
             OVERDUE
                ↓
           VOID / DISPUTED
```

### Purchase Order Status
```
DRAFT → SUBMITTED → CONFIRMED → PARTIALLY_RECEIVED → RECEIVED → CLOSED
                                                           ↓
                                                     CANCELLED
```

## 💰 Accounting

### Bill Received
```
DR Expense/Inventory  $100.00
DR Tax Receivable     $ 10.00
   CR Accounts Payable       $110.00
```

### Bill Payment
```
DR Accounts Payable   $110.00
   CR Cash/Bank              $110.00
```

## 🗄️ Database Tables

### Core Tables
- `suppliers` - Supplier master data
- `bills` - Supplier bills
- `bill_items` - Bill line items
- `bill_item_taxes` - Multiple taxes per item
- `bill_payments` - Payments made
- `purchase_orders` - Purchase orders
- `purchase_order_items` - PO line items
- `purchase_order_item_taxes` - PO item taxes

### Indexes
- Foreign keys: supplierId, storeId, billId, purchaseOrderId
- Status fields: status, paymentStatus
- Dates: billDate, orderDate, paymentDate

## 🔗 Relations

### Store Relations
```typescript
Store {
  bills[]          // Bills received at this store
  purchaseOrders[] // POs placed by this store
}
```

### Product Relations
```typescript
Product {
  billItems[]          // Bill items for this product
  purchaseOrderItems[] // PO items for this product
}
```

### Tax Relations
```typescript
Tax {
  billItemTaxes[]          // Applied to bill items
  purchaseOrderItemTaxes[] // Applied to PO items
}
```

### PaymentMethod Relations
```typescript
PaymentMethod {
  billPayments[] // Payments made to suppliers
}
```

## 📝 Key Queries

### Create Bill
```typescript
const bill = await prisma.bill.create({
  data: {
    billNumber: 'BILL-2024-0001',
    supplierId: supplier.id,
    storeId: store.id,
    billDate: new Date(),
    dueDate: add30Days(new Date()),
    subtotal: 100.00,
    taxAmount: 10.00,
    total: 110.00,
    balanceDue: 110.00,
    status: 'RECEIVED',
    items: {
      create: [
        {
          productId: product.id,
          description: 'Product A',
          quantity: 10,
          unitPrice: 10.00,
          subtotal: 100.00,
          taxAmount: 10.00,
          total: 110.00,
          taxes: {
            create: [
              {
                taxId: tax.id,
                taxName: 'VAT',
                taxRate: 10,
                taxType: 'EXCLUDE',
                taxAmount: 10.00
              }
            ]
          }
        }
      ]
    }
  },
  include: {
    items: {
      include: { taxes: true }
    }
  }
})
```

### Record Payment
```typescript
const payment = await prisma.billPayment.create({
  data: {
    billId: bill.id,
    amount: 110.00,
    paymentMethodId: paymentMethod.id,
    paymentDate: new Date(),
    status: 'COMPLETED'
  }
})

// Update bill
await prisma.bill.update({
  where: { id: bill.id },
  data: {
    paidAmount: bill.paidAmount + 110.00,
    balanceDue: bill.balanceDue - 110.00,
    paymentStatus: bill.balanceDue - 110.00 === 0 ? 'PAID' : 'PARTIALLY_PAID'
  }
})
```

### Create Purchase Order
```typescript
const po = await prisma.purchaseOrder.create({
  data: {
    poNumber: 'PO-2024-0001',
    supplierId: supplier.id,
    storeId: store.id,
    orderDate: new Date(),
    expectedDate: add7Days(new Date()),
    subtotal: 100.00,
    taxAmount: 10.00,
    total: 110.00,
    status: 'DRAFT',
    items: {
      create: [
        {
          productId: product.id,
          description: 'Product A',
          quantity: 10,
          unitPrice: 10.00,
          receivedQty: 0,
          subtotal: 100.00,
          taxAmount: 10.00,
          total: 110.00,
          taxes: {
            create: [...]
          }
        }
      ]
    }
  }
})
```

### Convert PO to Bill
```typescript
// Mark PO items as received
await prisma.purchaseOrderItem.updateMany({
  where: { purchaseOrderId: po.id },
  data: { receivedQty: quantity }
})

// Update PO status
await prisma.purchaseOrder.update({
  where: { id: po.id },
  data: { 
    status: 'RECEIVED',
    receivedDate: new Date()
  }
})

// Create bill from PO
const bill = await prisma.bill.create({
  data: {
    billNumber: generateBillNumber(),
    supplierId: po.supplierId,
    storeId: po.storeId,
    reference: po.poNumber,
    billDate: new Date(),
    subtotal: po.subtotal,
    taxAmount: po.taxAmount,
    total: po.total,
    balanceDue: po.total,
    status: 'RECEIVED',
    items: {
      create: po.items.map(item => ({
        productId: item.productId,
        description: item.description,
        quantity: item.receivedQty,
        unitPrice: item.unitPrice,
        subtotal: item.subtotal,
        taxAmount: item.taxAmount,
        total: item.total,
        taxes: {
          create: item.taxes.map(tax => ({
            taxId: tax.taxId,
            taxName: tax.taxName,
            taxRate: tax.taxRate,
            taxType: tax.taxType,
            taxAmount: tax.taxAmount
          }))
        }
      }))
    }
  }
})
```

## 🎨 UI Components Needed

### Forms
- `SupplierForm` - Create/edit supplier
- `BillForm` - Create/edit bill (similar to InvoiceForm)
- `PurchaseOrderForm` - Create/edit PO

### Lists
- `SupplierList` - List suppliers with filters
- `BillList` - List bills with status filters
- `PurchaseOrderList` - List POs with status

### Detail Views
- `BillDetail` - View bill with items and payments
- `PurchaseOrderDetail` - View PO with received status

## 🛠️ API Endpoints Needed

```
/api/tenant/suppliers
  GET    - List suppliers
  POST   - Create supplier
  
/api/tenant/suppliers/[id]
  GET    - Get supplier
  PATCH  - Update supplier
  DELETE - Delete supplier

/api/tenant/bills
  GET    - List bills (with filters)
  POST   - Create bill

/api/tenant/bills/[id]
  GET    - Get bill with items
  PATCH  - Update bill
  DELETE - Delete bill

/api/tenant/bills/[id]/payments
  POST   - Record payment

/api/tenant/bills/[id]/status
  PATCH  - Update status

/api/tenant/purchase-orders
  GET    - List POs
  POST   - Create PO

/api/tenant/purchase-orders/[id]
  GET    - Get PO with items
  PATCH  - Update PO
  DELETE - Delete PO

/api/tenant/purchase-orders/[id]/receive
  POST   - Mark items as received

/api/tenant/purchase-orders/[id]/convert-to-bill
  POST   - Convert PO to Bill
```

## ✅ Implementation Checklist

### Database
- [x] Add models to schema-tenant.prisma
- [x] Add enums (BillStatus, BillPaymentStatus, PurchaseOrderStatus)
- [x] Update relations (Store, Product, Tax, PaymentMethod)
- [x] Add migration SQL in tenant-database-manager.ts

### Backend APIs
- [ ] Supplier CRUD endpoints
- [ ] Bill CRUD endpoints
- [ ] Bill payment recording
- [ ] Bill status updates
- [ ] Purchase Order CRUD endpoints
- [ ] PO receiving workflow
- [ ] PO to Bill conversion

### Frontend UI
- [ ] Supplier management page
- [ ] Bill list page
- [ ] Bill form component
- [ ] Bill detail view
- [ ] Payment recording dialog
- [ ] Purchase Order list page
- [ ] PO form component
- [ ] PO detail view
- [ ] PO receiving interface

### Accounting Integration
- [ ] Create journal entries for bills
- [ ] Create journal entries for payments
- [ ] Update Accounts Payable balance
- [ ] Track tax receivable (input tax)

### Testing
- [ ] Test bill creation with multiple taxes
- [ ] Test payment recording and balance updates
- [ ] Test PO workflow (create → receive → convert to bill)
- [ ] Test supplier credit limit checks
- [ ] Test overdue bill detection
- [ ] Test journal entry creation

## 📚 Related Files

### Schema
- `prisma/schema-tenant.prisma` - Model definitions

### Migration
- `lib/tenant-database-manager.ts` - Database migration

### Accounting
- `lib/accounting/invoice-journal-entry.ts` - Journal entry functions

### Documentation
- `BILL_PURCHASE_ORDER_IMPLEMENTATION.md` - Full documentation
- `INVOICE_COMPLETE_IMPLEMENTATION.md` - Invoice system (customer side)
- `JOURNAL_ENTRY_COMPLETE_SUMMARY.md` - Accounting system

## 🔑 Key Differences: Bill vs Invoice

| Feature | Invoice (Sales) | Bill (Purchases) |
|---------|----------------|------------------|
| Party | Customer | Supplier |
| We are | Seller | Buyer |
| Account | Accounts Receivable | Accounts Payable |
| Direction | Money coming in | Money going out |
| Accounting | DR A/R, CR Revenue | DR Expense, CR A/P |
| Payment | We receive | We pay |
| Tax | We collect (output tax) | We pay (input tax) |
| Model | Invoice | Bill |
| Status | InvoiceStatus | BillStatus |

## 💡 Usage Examples

### Scenario 1: Receive supplier bill
1. Supplier sends invoice for $110 (includes $10 tax)
2. Create Bill with status RECEIVED
3. Journal entry created automatically
4. Bill appears in Accounts Payable

### Scenario 2: Pay supplier bill
1. Select bill to pay
2. Record payment with amount and method
3. Update bill paidAmount and balanceDue
4. If fully paid, status → PAID
5. Journal entry for payment created

### Scenario 3: Purchase Order workflow
1. Create PO for 100 units @ $10 = $1,000
2. Submit PO to supplier (status → SUBMITTED)
3. Supplier confirms (status → CONFIRMED)
4. Goods arrive, mark received (status → RECEIVED)
5. Convert PO to Bill
6. Pay the bill

### Scenario 4: Multiple taxes on bill item
```typescript
BillItem: Widget x 10 @ $10.00 = $100.00
  + VAT (10%) = $10.00
  + City Tax (2%) = $2.00
Total: $112.00
```

## 🚀 Next Steps
1. Create API endpoints for suppliers
2. Create API endpoints for bills
3. Build bill form UI (reuse invoice form patterns)
4. Add payment recording functionality
5. Create PO management UI
6. Integrate with accounting journal entries
7. Add reporting (supplier balances, aged payables, etc.)
