# Bill and Purchase Order Implementation

## Overview
This document describes the implementation of Bill and Purchase Order models for handling supplier purchases and managing Accounts Payable.

## Implementation Date
Implemented: 2024

## Models Added

### 1. Supplier Model
Represents vendors/suppliers we purchase from.

**Fields:**
- Basic info: name, email, phone, address, city, state, zipCode, country
- Business: taxId, registrationNo
- Payment terms: paymentTerms, creditLimit
- Status: isActive
- Metadata: notes, createdAt, updatedAt

**Relations:**
- `bills[]` - Bills received from this supplier
- `purchaseOrders[]` - Purchase orders placed with this supplier

### 2. Bill Model
Represents supplier invoices (what we owe to suppliers).

**Fields:**
- Identification: id, billNumber, supplierId, storeId
- Dates: billDate, dueDate
- Reference: reference (supplier's invoice number)
- Financial: subtotal, taxAmount, total, paidAmount, balanceDue
- Status: status (BillStatus), paymentStatus (BillPaymentStatus)
- Metadata: notes, createdBy, createdAt, updatedAt

**Status Values:**
- `BillStatus`: DRAFT, RECEIVED, PARTIALLY_PAID, PAID, OVERDUE, VOID, DISPUTED
- `BillPaymentStatus`: UNPAID, PARTIALLY_PAID, PAID, OVERDUE

**Relations:**
- `supplier` - Supplier who sent the bill
- `store` - Store that received the bill
- `items[]` - Line items on the bill
- `payments[]` - Payments made on this bill

**Unique Constraint:** billNumber + storeId (each store has unique bill numbers)

### 3. BillItem Model
Line items on supplier bills.

**Fields:**
- Identification: id, billId, productId
- Details: description, quantity, unitPrice
- Amounts: subtotal, taxAmount, total
- Metadata: createdAt, updatedAt

**Relations:**
- `bill` - Parent bill
- `product` - Product being purchased (optional)
- `taxes[]` - Multiple taxes applied to this item

### 4. BillItemTax Model
Junction table for multiple taxes per bill item.

**Fields:**
- id, billItemId, taxId
- Tax details: taxName, taxRate, taxType, taxAmount
- Metadata: createdAt

**Relations:**
- `billItem` - Parent bill item
- `tax` - Tax definition applied

### 5. BillPayment Model
Payments made to suppliers for bills.

**Fields:**
- Identification: id, billId, paymentMethodId
- Payment details: amount, paymentDate, transactionId, reference
- Status: status (PaymentStatus)
- Metadata: notes, createdBy, createdAt, updatedAt

**Relations:**
- `bill` - Bill being paid
- `paymentMethodRef` - Payment method used

### 6. PurchaseOrder Model
Orders placed to suppliers (before receiving goods).

**Fields:**
- Identification: id, poNumber, supplierId, storeId
- Dates: orderDate, expectedDate, receivedDate
- Reference: reference (supplier's quote/order reference)
- Financial: subtotal, taxAmount, total
- Status: status (PurchaseOrderStatus)
- Approval: approvedBy, approvedAt
- Metadata: notes, createdBy, createdAt, updatedAt

**Status Values:**
- `PurchaseOrderStatus`: DRAFT, SUBMITTED, CONFIRMED, PARTIALLY_RECEIVED, RECEIVED, CANCELLED, CLOSED

**Relations:**
- `supplier` - Supplier for this order
- `store` - Store placing the order
- `items[]` - Items being ordered

**Unique Constraint:** poNumber + storeId

### 7. PurchaseOrderItem Model
Line items on purchase orders.

**Fields:**
- Identification: id, purchaseOrderId, productId
- Details: description, quantity, unitPrice, receivedQty
- Amounts: subtotal, taxAmount, total
- Metadata: createdAt, updatedAt

**Relations:**
- `purchaseOrder` - Parent purchase order
- `product` - Product being ordered (optional)
- `taxes[]` - Multiple taxes on this item

### 8. PurchaseOrderItemTax Model
Junction table for multiple taxes per PO item.

**Fields:**
- id, poItemId, taxId
- Tax details: taxName, taxRate, taxType, taxAmount
- Metadata: createdAt

**Relations:**
- `poItem` - Parent PO item
- `tax` - Tax definition applied

## Database Schema Updates

### Schema Files Modified
1. **prisma/schema-tenant.prisma**
   - Added Supplier, Bill, BillItem, BillItemTax, BillPayment models
   - Added PurchaseOrder, PurchaseOrderItem, PurchaseOrderItemTax models
   - Added enums: BillStatus, BillPaymentStatus, PurchaseOrderStatus
   - Updated Store model: Added `bills[]` and `purchaseOrders[]` relations
   - Updated Tax model: Added `billItemTaxes[]` and `purchaseOrderItemTaxes[]` relations
   - Updated Product model: Added `billItems[]` and `purchaseOrderItems[]` relations
   - Updated PaymentMethod model: Added `billPayments[]` relation

### Migration Script Updated
2. **lib/tenant-database-manager.ts**
   - Added enum creation for BillStatus, BillPaymentStatus, PurchaseOrderStatus
   - Added CREATE TABLE statements for all new models
   - Added indexes for performance optimization
   - Added foreign key constraints for referential integrity

## Database Tables Created

### Tables Added
1. `suppliers` - Supplier master data
2. `bills` - Supplier bills/invoices
3. `bill_items` - Bill line items
4. `bill_item_taxes` - Multiple taxes per bill item
5. `bill_payments` - Payments made to suppliers
6. `purchase_orders` - Purchase orders
7. `purchase_order_items` - PO line items
8. `purchase_order_item_taxes` - Multiple taxes per PO item
9. `invoice_item_taxes` - Multiple taxes per invoice item (added for consistency)

### Indexes Added
Performance indexes on:
- Foreign keys (supplierId, storeId, billId, etc.)
- Status fields (status, paymentStatus)
- Date fields (billDate, orderDate, paymentDate)

## Workflow

### Bill Workflow
1. **DRAFT**: Bill created, can be edited
2. **RECEIVED**: Bill received from supplier, ready for approval
3. **PARTIALLY_PAID**: Some payment made
4. **PAID**: Fully paid
5. **OVERDUE**: Past due date
6. **VOID**: Cancelled
7. **DISPUTED**: Disputed with supplier

### Purchase Order Workflow
1. **DRAFT**: PO created, can be edited
2. **SUBMITTED**: PO sent to supplier
3. **CONFIRMED**: Supplier confirmed the order
4. **PARTIALLY_RECEIVED**: Some items received
5. **RECEIVED**: All items received (can convert to Bill)
6. **CANCELLED**: Order cancelled
7. **CLOSED**: Completed and closed

## Accounting Integration

### Bill Journal Entries
When a bill is received:
```
DR Expense Account        $100.00
DR Tax Receivable         $ 10.00
   CR Accounts Payable           $110.00
```

When bill is paid:
```
DR Accounts Payable       $110.00
   CR Cash/Bank                  $110.00
```

### Tax Handling
- Both INCLUDE and EXCLUDE tax types supported
- Multiple taxes per line item
- Tax amounts tracked separately for reporting
- Tax receivable (input tax) tracked for VAT systems

## API Endpoints to Create

### Suppliers
- `GET /api/tenant/suppliers` - List suppliers
- `POST /api/tenant/suppliers` - Create supplier
- `GET /api/tenant/suppliers/[id]` - Get supplier
- `PATCH /api/tenant/suppliers/[id]` - Update supplier
- `DELETE /api/tenant/suppliers/[id]` - Delete supplier

### Bills
- `GET /api/tenant/bills` - List bills
- `POST /api/tenant/bills` - Create bill
- `GET /api/tenant/bills/[id]` - Get bill with items
- `PATCH /api/tenant/bills/[id]` - Update bill
- `DELETE /api/tenant/bills/[id]` - Delete bill
- `POST /api/tenant/bills/[id]/payments` - Record payment
- `PATCH /api/tenant/bills/[id]/status` - Update status

### Purchase Orders
- `GET /api/tenant/purchase-orders` - List POs
- `POST /api/tenant/purchase-orders` - Create PO
- `GET /api/tenant/purchase-orders/[id]` - Get PO with items
- `PATCH /api/tenant/purchase-orders/[id]` - Update PO
- `DELETE /api/tenant/purchase-orders/[id]` - Delete PO
- `POST /api/tenant/purchase-orders/[id]/receive` - Mark items as received
- `POST /api/tenant/purchase-orders/[id]/convert-to-bill` - Convert received PO to Bill

## UI Components to Create

### Forms
1. `components/tenant/suppliers/supplier-form.tsx` - Create/edit supplier
2. `components/tenant/bills/bill-form.tsx` - Create/edit bill
3. `components/tenant/purchase-orders/purchase-order-form.tsx` - Create/edit PO

### Lists
1. `components/tenant/suppliers/supplier-list.tsx` - List of suppliers
2. `components/tenant/bills/bill-list.tsx` - List of bills with filters
3. `components/tenant/purchase-orders/purchase-order-list.tsx` - List of POs

### Detail Views
1. `components/tenant/bills/bill-detail.tsx` - View bill details
2. `components/tenant/purchase-orders/purchase-order-detail.tsx` - View PO details

## Key Features

### Multiple Tax Support
- Each line item can have multiple taxes
- Taxes stored in junction tables (bill_item_taxes, purchase_order_item_taxes)
- Supports both INCLUDE and EXCLUDE tax types
- Tax amounts calculated and stored separately

### Payment Tracking
- Track multiple payments per bill
- Payment history with dates and methods
- Automatic calculation of balance due
- Payment status updates automatically

### Purchase Order to Bill Conversion
- Create PO for ordering
- Track received quantities
- Convert received PO to Bill
- Link Bill back to original PO

### Supplier Management
- Track supplier details and payment terms
- Credit limit tracking
- Business registration info
- Active/inactive status

## Migration Steps

### For Existing Tenants
1. Run migration on main database: `npx prisma migrate dev`
2. For each tenant database:
   - Connect to tenant database
   - Run `TenantDatabaseManager.migrateTenantDatabase(tenantDbUrl)`
   - Verify tables created with `\dt` in psql
3. Test creating a supplier
4. Test creating a bill
5. Test creating a purchase order

### For New Tenants
- All tables will be created automatically during tenant provisioning

## Testing Checklist

- [ ] Create supplier
- [ ] Create bill with multiple items
- [ ] Add multiple taxes to bill items
- [ ] Test INCLUDE vs EXCLUDE tax calculations
- [ ] Record bill payment
- [ ] Create purchase order
- [ ] Mark PO items as received
- [ ] Convert PO to Bill
- [ ] Test journal entry creation for bills
- [ ] Test supplier credit limit checks
- [ ] Test bill overdue status updates

## Next Steps

1. ✅ Add models to schema-tenant.prisma
2. ✅ Update tenant-database-manager.ts for migrations
3. ⏳ Create API endpoints for Suppliers
4. ⏳ Create API endpoints for Bills
5. ⏳ Create API endpoints for Purchase Orders
6. ⏳ Create UI forms and lists
7. ⏳ Integrate with accounting journal entries
8. ⏳ Add bill payment processing
9. ⏳ Add PO receiving workflow
10. ⏳ Add reporting (bills by status, supplier balances, etc.)

## Related Documentation
- [INVOICE_COMPLETE_IMPLEMENTATION.md](./INVOICE_COMPLETE_IMPLEMENTATION.md) - Invoice system (customer side)
- [JOURNAL_ENTRY_COMPLETE_SUMMARY.md](./JOURNAL_ENTRY_COMPLETE_SUMMARY.md) - Accounting integration
- [FINANCIAL_REPORTS_IMPLEMENTATION.md](./FINANCIAL_REPORTS_IMPLEMENTATION.md) - Financial reporting

## Notes

### Design Decisions
1. **Separate Bill vs Invoice**: Bills are for purchases (payables), Invoices are for sales (receivables)
2. **Purchase Orders**: Optional step before bills, allows ordering workflow
3. **Multiple Taxes**: Junction tables allow flexible tax combinations per item
4. **Supplier-centric**: Each bill/PO links to a supplier (vs customer for invoices)
5. **Store-level**: Each store can have its own bills and POs

### Future Enhancements
- Purchase requisitions (request before PO)
- Bill approval workflow
- Recurring bills
- Bill templates
- Supplier price lists
- Purchase history analytics
- Supplier performance metrics
- Automated reordering based on stock levels
