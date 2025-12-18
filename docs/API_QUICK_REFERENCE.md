# Bills & Purchase Orders - API Quick Reference

## 🚀 Quick Start

### 1. Run RBAC Module Seeding (First Time Only)
```bash
npx tsx scripts/seed-bill-po-modules.ts
```

This creates the following modules in all tenant databases:
- `suppliers` (Supplier Management)
- `bills` (Bill Management) 
- `purchase-orders` (Purchase Order Management)

With permissions for Owner (full access) and Manager (read/write).

---

## 📡 API Endpoints

### Suppliers

```
GET    /api/tenant/suppliers              - List all suppliers
POST   /api/tenant/suppliers              - Create supplier
GET    /api/tenant/suppliers/[id]         - Get supplier details
PATCH  /api/tenant/suppliers/[id]         - Update supplier
DELETE /api/tenant/suppliers/[id]         - Delete supplier
```

### Bills

```
GET    /api/tenant/bills                  - List all bills
POST   /api/tenant/bills                  - Create bill
GET    /api/tenant/bills/[id]             - Get bill details
PATCH  /api/tenant/bills/[id]             - Update bill
DELETE /api/tenant/bills/[id]             - Delete bill (DRAFT only)
GET    /api/tenant/bills/[id]/payments    - List payments
POST   /api/tenant/bills/[id]/payments    - Record payment
```

### Purchase Orders

```
GET    /api/tenant/purchase-orders                      - List all POs
POST   /api/tenant/purchase-orders                      - Create PO
GET    /api/tenant/purchase-orders/[id]                 - Get PO details
PATCH  /api/tenant/purchase-orders/[id]                 - Update PO
DELETE /api/tenant/purchase-orders/[id]                 - Delete PO (DRAFT only)
POST   /api/tenant/purchase-orders/[id]/receive         - Receive items
POST   /api/tenant/purchase-orders/[id]/convert-to-bill - Convert to bill
```

---

## 📋 Common Patterns

### List with Pagination
```typescript
const response = await fetch(
  `/api/tenant/bills?page=1&limit=10&tenantId=${tenantId}`
)
const { bills, pagination } = await response.json()
```

### Create with Items
```typescript
const response = await fetch('/api/tenant/bills', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    supplierId: 'supplier_123',
    storeId: 'store_456',
    billDate: new Date(),
    subtotal: 1000,
    taxAmount: 100,
    total: 1100,
    items: [{
      description: 'Item 1',
      quantity: 10,
      unitPrice: 100,
      subtotal: 1000,
      taxAmount: 100,
      total: 1100,
      taxes: [{
        taxId: 'tax_123',
        taxName: 'VAT',
        taxRate: 10,
        taxType: 'EXCLUDE',
        taxAmount: 100
      }]
    }]
  })
})
```

---

## 🔍 Query Parameters

### List Endpoints (GET /api/tenant/bills, /api/tenant/purchase-orders)

| Parameter | Type | Description | Example |
|-----------|------|-------------|---------|
| `page` | number | Page number (1-indexed) | `?page=1` |
| `limit` | number | Items per page | `?limit=20` |
| `search` | string | Search in number, reference, supplier | `?search=BILL-2025` |
| `supplierId` | string | Filter by supplier | `?supplierId=supplier_123` |
| `storeId` | string | Filter by store | `?storeId=store_456` |
| `status` | string | Filter by status | `?status=DRAFT` |
| `startDate` | date | Filter from date | `?startDate=2025-01-01` |
| `endDate` | date | Filter to date | `?endDate=2025-12-31` |

---

## 📊 Status Enums

### BillStatus
```typescript
'DRAFT'          // Bill created but not finalized
'RECEIVED'       // Bill received from supplier
'PARTIALLY_PAID' // Partial payment made
'PAID'           // Fully paid
'OVERDUE'        // Past due date and unpaid
'VOID'           // Bill cancelled/voided
'DISPUTED'       // Disputed with supplier
```

### BillPaymentStatus
```typescript
'UNPAID'         // No payment made
'PARTIALLY_PAID' // Partial payment made
'PAID'           // Fully paid
'OVERDUE'        // Past due date
```

### PurchaseOrderStatus
```typescript
'DRAFT'              // PO created but not submitted
'SUBMITTED'          // PO submitted to supplier
'CONFIRMED'          // Supplier confirmed the order
'PARTIALLY_RECEIVED' // Some items received
'RECEIVED'           // All items received
'CANCELLED'          // PO cancelled
'CLOSED'             // PO closed (completed)
```

### PaymentStatus
```typescript
'PENDING'    // Payment pending
'COMPLETED'  // Payment completed
'FAILED'     // Payment failed
'REFUNDED'   // Payment refunded
```

---

## 🎯 Common Workflows

### 1. Create and Pay a Bill

```typescript
// Step 1: Create bill
const bill = await createBill({
  supplierId: 'supplier_123',
  storeId: 'store_456',
  billDate: new Date(),
  dueDate: addDays(new Date(), 30),
  total: 1100,
  items: [/* ... */]
})

// Step 2: Record payment
const payment = await recordPayment(bill.id, {
  amount: 550, // Partial payment
  paymentMethodId: 'method_123',
  paymentDate: new Date()
})

// Bill status automatically becomes PARTIALLY_PAID

// Step 3: Record remaining payment
const finalPayment = await recordPayment(bill.id, {
  amount: 550,
  paymentMethodId: 'method_123'
})

// Bill status automatically becomes PAID
```

### 2. Create PO, Receive, and Convert to Bill

```typescript
// Step 1: Create purchase order
const po = await createPurchaseOrder({
  supplierId: 'supplier_123',
  storeId: 'store_456',
  orderDate: new Date(),
  expectedDate: addDays(new Date(), 7),
  items: [
    {
      description: 'Product A',
      quantity: 100,
      unitPrice: 10
    }
  ]
})

// Step 2: Submit to supplier
await updatePurchaseOrder(po.id, {
  status: 'SUBMITTED'
})

// Step 3: Receive items (partial)
await receiveItems(po.id, {
  items: [
    { itemId: 'item_1', receivedQty: 50 }
  ]
})
// PO status becomes PARTIALLY_RECEIVED

// Step 4: Receive remaining items
await receiveItems(po.id, {
  items: [
    { itemId: 'item_1', receivedQty: 50 }
  ]
})
// PO status becomes RECEIVED

// Step 5: Convert to bill
const bill = await convertToBill(po.id, {
  billDate: new Date(),
  dueDate: addDays(new Date(), 30),
  useReceivedQuantities: true
})
// PO status becomes CLOSED
// Bill created with status RECEIVED
```

---

## 🛡️ Business Rules

### Bills
- ✅ Can create with status DRAFT or RECEIVED
- ✅ Can update DRAFT, RECEIVED, PARTIALLY_PAID, OVERDUE, DISPUTED
- ❌ Cannot update PAID or VOID bills
- ✅ Can delete DRAFT bills with no payments
- ❌ Cannot delete bills with payments (void instead)
- ✅ Payments cannot exceed balance due
- ✅ Status auto-updates based on payments

### Purchase Orders
- ✅ Can create with status DRAFT
- ✅ Can update DRAFT, SUBMITTED, CONFIRMED, PARTIALLY_RECEIVED
- ❌ Cannot update RECEIVED, CANCELLED, or CLOSED
- ✅ Can delete DRAFT POs only
- ❌ Cannot delete POs in other statuses (cancel instead)
- ✅ Received qty cannot exceed ordered qty
- ✅ Status auto-updates based on receiving
- ✅ Can convert to bill when SUBMITTED, CONFIRMED, PARTIALLY_RECEIVED, or RECEIVED
- ❌ Cannot convert DRAFT or CANCELLED POs

### Suppliers
- ✅ Name must be unique per tenant
- ✅ Can archive with isActive: false
- ❌ Cannot delete if has bills or POs
- ✅ Get stats: total bills, total POs, outstanding balance

---

## 🧪 Test Data Examples

### Minimal Supplier
```json
{
  "name": "ABC Suppliers Ltd",
  "storeId": "store_123",
  "isActive": true
}
```

### Full Supplier
```json
{
  "name": "XYZ Corporation",
  "email": "contact@xyz.com",
  "phone": "+1234567890",
  "address": "123 Main St",
  "city": "New York",
  "state": "NY",
  "zipCode": "10001",
  "country": "USA",
  "taxId": "TAX-12345",
  "registrationNo": "REG-67890",
  "paymentTerms": "Net 30",
  "creditLimit": 50000,
  "notes": "Preferred supplier",
  "storeId": "store_123",
  "isActive": true
}
```

### Minimal Bill
```json
{
  "supplierId": "supplier_123",
  "storeId": "store_456",
  "billDate": "2025-12-07",
  "subtotal": 100,
  "taxAmount": 10,
  "total": 110,
  "items": [
    {
      "description": "Service Fee",
      "quantity": 1,
      "unitPrice": 100,
      "subtotal": 100,
      "taxAmount": 10,
      "total": 110,
      "taxes": [
        {
          "taxId": "tax_123",
          "taxName": "VAT",
          "taxRate": 10,
          "taxType": "EXCLUDE",
          "taxAmount": 10
        }
      ]
    }
  ]
}
```

---

## 🐛 Common Issues

### Issue: "Cannot edit paid bill"
**Solution**: Bills with status PAID cannot be edited. You can only void them by updating status to VOID.

### Issue: "Cannot receive more than ordered"
**Solution**: Check the ordered quantity vs already received quantity. The sum of all receives cannot exceed ordered quantity.

### Issue: "Cannot delete supplier with bills"
**Solution**: Suppliers with bills or POs cannot be deleted. Set `isActive: false` to archive instead.

### Issue: "Payment exceeds balance due"
**Solution**: Check the bill's `balanceDue` field. Payment amount must be <= balance due.

### Issue: "Supplier not found"
**Solution**: Verify the supplierId exists and belongs to the correct tenant.

---

## 📚 Related Documentation

- [Schema Models](./BILL_PURCHASE_ORDER_MODELS.md)
- [Migration Guide](./MIGRATION_SCRIPT_COMPLETE.md)
- [RBAC Setup](./BILL_PO_FILES_PROGRESS.md)
- [API Complete](./API_LAYER_COMPLETE.md)

---

## 🎉 Ready to Build!

Your API layer is complete and ready for:
1. Frontend integration
2. UI components
3. User workflows
4. Production deployment

Happy coding! 🚀
