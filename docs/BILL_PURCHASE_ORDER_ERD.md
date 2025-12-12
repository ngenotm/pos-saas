# Bill & Purchase Order - Entity Relationship Diagram

## Visual Overview

```
┌─────────────┐
│   Supplier  │◄─────────────┐
│             │              │
│ - id        │              │
│ - name      │              │
│ - email     │         1    │    N
│ - taxId     │         ┌────┴────┐
│ - creditLim │         │  Bill   │
└─────────────┘         │         │
                        │ - billNumber
       1                │ - billDate
       │                │ - dueDate
       │                │ - total
       │                │ - paidAmount
       │           N    │ - balanceDue
┌──────┴──────┐    ┌───┤ - status
│    Store    │◄───┤   │ - paymentStatus
│             │    │   └───┬────────┐
│ - id        │    │       │        │
│ - name      │    │   1   │        │    N
│ - address   │    │   │   │    ┌───┴───────────┐
└──────┬──────┘    │   └───┼───►│  BillItem     │
       │           │       │    │               │
       │           │       │    │ - description │
       │     N     │       │    │ - quantity    │
       └───────────┘       │    │ - unitPrice   │
                           │    │ - subtotal    │
       ┌───────────────────┘    │ - taxAmount   │
       │                        │ - total       │
       │                        └───┬───────────┘
   1   │    N                       │
┌──────┴──────────┐                 │    1
│ BillPayment     │                 │
│                 │                 │
│ - amount        │                 │    N
│ - paymentDate   │         ┌───────┴────────────┐
│ - reference     │         │  BillItemTax       │
│ - status        │         │                    │
└─────────────────┘         │ - taxName          │
                            │ - taxRate          │
                            │ - taxType          │
       ┌────────────────────┤ - taxAmount        │
       │                    └────────────────┬───┘
       │                                     │
   N   │    1                            N   │    1
┌──────┴──────────┐                  ┌──────┴──────┐
│ PaymentMethod   │                  │     Tax     │
│                 │                  │             │
│ - name          │                  │ - name      │
│ - isCash        │                  │ - amount    │
│ - isActive      │                  │ - type      │
└─────────────────┘                  │ - isActive  │
                                     └──────┬──────┘
                                            │
                                            │ 1
                                            │
═══════════════════════════════════════════╪════════════════════
                                            │
                                            │ N
       ┌────────────────────────────────────┘
       │
┌──────┴──────────┐
│ PurchaseOrder   │
│                 │
│ - poNumber      │
│ - orderDate     │
│ - expectedDate  │
│ - receivedDate  │
│ - total         │
│ - status        │
│ - approvedBy    │
│ - approvedAt    │
└───┬─────────┬───┘
    │         │
1   │         │    1
    │         └────────────┐
N   │                      │
┌───┴────────────────┐     │
│ PurchaseOrderItem  │     │
│                    │     │
│ - description      │     │
│ - quantity         │     │
│ - unitPrice        │     │
│ - receivedQty      │     │
│ - subtotal         │     │
│ - taxAmount        │     │
│ - total            │     │
└───┬────────────────┘     │
    │                      │
1   │                      │
    │    N                 │    N
┌───┴──────────────────┐   │
│PurchaseOrderItemTax  │   │
│                      │   │
│ - taxName            │   │
│ - taxRate            │   │
│ - taxType            │   │
│ - taxAmount          │   │
└──────────────────────┘   │
                           │
                           │
                           │    1
                    ┌──────┴──────┐
                    │   Supplier  │
                    │             │
                    │ (same as    │
                    │  above)     │
                    └─────────────┘
```

## Key Relationships

### Bill Relationships
- **Supplier → Bill**: One supplier can have many bills (1:N)
- **Store → Bill**: One store can have many bills (1:N)
- **Bill → BillItem**: One bill has many items (1:N)
- **Bill → BillPayment**: One bill has many payments (1:N)
- **BillItem → BillItemTax**: One item has many taxes (1:N)
- **Tax → BillItemTax**: One tax can be used on many items (1:N)
- **Product → BillItem**: One product can be on many bill items (1:N, optional)
- **PaymentMethod → BillPayment**: One payment method used in many payments (1:N, optional)

### Purchase Order Relationships
- **Supplier → PurchaseOrder**: One supplier can have many POs (1:N)
- **Store → PurchaseOrder**: One store can have many POs (1:N)
- **PurchaseOrder → PurchaseOrderItem**: One PO has many items (1:N)
- **PurchaseOrderItem → PurchaseOrderItemTax**: One item has many taxes (1:N)
- **Tax → PurchaseOrderItemTax**: One tax can be used on many items (1:N)
- **Product → PurchaseOrderItem**: One product can be on many PO items (1:N, optional)

### Shared Resources
- **Store**: Used by both Bills and PurchaseOrders
- **Supplier**: Linked to both Bills and PurchaseOrders
- **Tax**: Used by both Bill and PO items
- **Product**: Referenced by both Bill and PO items (optional)
- **PaymentMethod**: Used for Bill payments

## Data Flow

### Purchase Order → Bill Flow
```
1. Create Purchase Order
   ├─ Status: DRAFT
   └─ Add items with quantities

2. Submit to Supplier
   ├─ Status: SUBMITTED
   └─ Supplier reviews

3. Supplier Confirms
   ├─ Status: CONFIRMED
   └─ Wait for delivery

4. Goods Received
   ├─ Status: PARTIALLY_RECEIVED or RECEIVED
   ├─ Update receivedQty on items
   └─ receivedDate set

5. Convert to Bill
   ├─ Create new Bill from PO
   ├─ Copy items (use receivedQty as quantity)
   ├─ Copy taxes
   ├─ Set reference to PO number
   └─ Status: RECEIVED

6. Pay Bill
   ├─ Create BillPayment records
   ├─ Update paidAmount and balanceDue
   └─ Status: PAID when balanceDue = 0

7. Close PO
   └─ Status: CLOSED
```

### Tax Calculation Flow
```
For each Bill/PO Item:

1. Base Amount
   subtotal = quantity × unitPrice

2. Calculate Each Tax (from item.taxes[])
   For EXCLUDE tax:
     taxAmount = subtotal × (taxRate / 100)
     
   For INCLUDE tax:
     // Tax already in price, calculate backwards
     taxAmount = subtotal - (subtotal / (1 + taxRate/100))

3. Sum All Taxes
   totalTaxAmount = sum(all tax amounts)

4. Calculate Item Total
   For EXCLUDE taxes:
     item.total = subtotal + totalTaxAmount
     
   For INCLUDE taxes:
     item.total = subtotal
     // Tax is separated but not added

5. Document Level
   bill.subtotal = sum(all item.subtotal)
   bill.taxAmount = sum(all item.taxAmount)
   bill.total = sum(all item.total)
```

## Status State Machines

### Bill Status Transitions
```
    ┌─────┐
    │START│
    └──┬──┘
       │
       ▼
    ┌──────┐
    │DRAFT │────────┐
    └───┬──┘        │
        │           ▼
        │        ┌──────┐
        │        │ VOID │
        │        └──────┘
        ▼
    ┌──────────┐
    │ RECEIVED │
    └────┬─────┘
         │
         ├──────────────────┐
         │                  │
         ▼                  ▼
    ┌─────────────┐    ┌──────────┐
    │PARTIALLY_   │    │ OVERDUE  │
    │   PAID      │    └────┬─────┘
    └──────┬──────┘         │
           │                │
           ├────────────────┘
           │
           ▼
       ┌───────┐
       │ PAID  │
       └───────┘
           │
           ▼
       ┌──────────┐
       │ DISPUTED │
       └──────────┘
```

### Purchase Order Status Transitions
```
    ┌─────┐
    │START│
    └──┬──┘
       │
       ▼
    ┌──────┐
    │DRAFT │───────────┐
    └───┬──┘           │
        │              ▼
        │          ┌──────────┐
        │          │CANCELLED │
        │          └──────────┘
        ▼
    ┌───────────┐
    │ SUBMITTED │
    └─────┬─────┘
          │
          ▼
    ┌───────────┐
    │ CONFIRMED │
    └─────┬─────┘
          │
          ▼
    ┌──────────────────┐
    │ PARTIALLY_       │
    │   RECEIVED       │
    └────────┬─────────┘
             │
             ▼
       ┌──────────┐
       │ RECEIVED │
       └────┬─────┘
            │
            ▼
        ┌────────┐
        │ CLOSED │
        └────────┘
```

## Junction Tables (Many-to-Many)

### Why Junction Tables?

**BillItemTax** (instead of single tax field):
- ✅ Supports multiple taxes per item
- ✅ Captures tax details at time of transaction
- ✅ Allows different tax rates over time
- ✅ Enables tax reporting and analysis

**PurchaseOrderItemTax** (similar benefits):
- ✅ Multiple taxes per PO item
- ✅ Tax details preserved
- ✅ Accurate tax calculations

**InvoiceItemTax** (for customer invoices):
- ✅ Consistent with Bill and PO structure
- ✅ Multiple taxes per invoice item
- ✅ Same benefits as above

## Database Normalization

### Primary Keys
All models use `String @id @default(cuid())`:
- Globally unique identifiers
- No auto-increment conflicts in distributed systems
- Easy to reference across tables

### Unique Constraints
- `Bill`: (billNumber, storeId) - Each store has unique bill numbers
- `PurchaseOrder`: (poNumber, storeId) - Each store has unique PO numbers

### Foreign Keys
All relations have proper foreign key constraints:
- `CASCADE` for child records (items cascade when parent deleted)
- `SET NULL` for optional references (product can be deleted, item remains)
- `RESTRICT` for critical references (can't delete store with bills)

## Indexes for Performance

### Critical Indexes
```sql
-- Foreign keys (automatic lookups)
CREATE INDEX bills_supplierId_idx ON bills(supplierId);
CREATE INDEX bills_storeId_idx ON bills(storeId);
CREATE INDEX bill_items_billId_idx ON bill_items(billId);
CREATE INDEX bill_items_productId_idx ON bill_items(productId);

-- Status filtering (common queries)
CREATE INDEX bills_status_idx ON bills(status);
CREATE INDEX bills_paymentStatus_idx ON bills(paymentStatus);
CREATE INDEX purchase_orders_status_idx ON purchase_orders(status);

-- Date range queries
CREATE INDEX bills_billDate_idx ON bills(billDate);
CREATE INDEX bills_dueDate_idx ON bills(dueDate);
CREATE INDEX purchase_orders_orderDate_idx ON purchase_orders(orderDate);
CREATE INDEX bill_payments_paymentDate_idx ON bill_payments(paymentDate);
```

## Accounting Integration Points

### Journal Entry Triggers

**When Bill Received** (Status → RECEIVED):
```
DR Expense Account       $100.00
DR Tax Receivable        $ 10.00
   CR Accounts Payable          $110.00
```

**When Payment Made**:
```
DR Accounts Payable      $110.00
   CR Cash/Bank                 $110.00
```

**When Bill Voided**:
```
DR Accounts Payable      $110.00
   CR Expense Account            $100.00
   CR Tax Receivable             $ 10.00
```

## Summary

### Models: 9 new + 1 updated
- Supplier, Bill, BillItem, BillItemTax, BillPayment
- PurchaseOrder, PurchaseOrderItem, PurchaseOrderItemTax
- InvoiceItemTax (added for consistency)

### Enums: 3 new
- BillStatus, BillPaymentStatus, PurchaseOrderStatus

### Relations: 5 models updated
- Store, Tax, Product, PaymentMethod, InvoiceItem

### Tables: 9 new
- suppliers, bills, bill_items, bill_item_taxes, bill_payments
- purchase_orders, purchase_order_items, purchase_order_item_taxes
- invoice_item_taxes

### Indexes: ~40 created
- All foreign keys
- All status fields
- All date fields

**Status**: ✅ Complete and ready for API development
