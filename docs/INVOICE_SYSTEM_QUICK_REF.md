# Invoice System Quick Reference

## ✅ What's Been Created

### 1. **Database Models** (Prisma Schema)
- ✅ `Invoice` - Main invoice table
- ✅ `InvoiceItem` - Invoice line items
- ✅ `InvoicePayment` - Payment records
- ✅ `InvoiceStatus` - Status enum (DRAFT, SENT, PAID, etc.)
- ✅ `InvoicePaymentStatus` - Payment status enum

### 2. **Helper Functions**
- ✅ `generateInvoiceNumber()` - Auto-generate invoice numbers
- ✅ `validateInvoiceNumber()` - Validate format
- ✅ `parseInvoiceNumber()` - Extract year and sequence
- ✅ `getInvoiceStats()` - Get yearly statistics

### 3. **Documentation**
- ✅ Complete system documentation
- ✅ Usage examples
- ✅ Workflow diagrams
- ✅ API query examples

## 📋 Next Steps

### Step 1: Apply Database Migration
```bash
npx prisma db push --schema=prisma/schema-tenant.prisma
```

This will create the new tables in your tenant databases:
- `invoices`
- `invoice_items`
- `invoice_payments`

### Step 2: Verify Migration
Check that tables were created successfully in your database.

### Step 3: Test Invoice Creation
Use the examples in `/docs/INVOICE_BILLING_SYSTEM.md` to test creating invoices.

## 🔑 Key Features

### Invoice Statuses
```
DRAFT → SENT → VIEWED → PARTIALLY_PAID → PAID
  ↓       ↓        ↓           ↓           ↓
VOID    VOID     VOID        VOID      REFUNDED
  ↓       ↓        ↓           ↓
OVERDUE OVERDUE OVERDUE    OVERDUE
```

### Payment Statuses
```
UNPAID → PARTIALLY_PAID → PAID
  ↓            ↓            ↓
OVERDUE    OVERDUE      REFUNDED
```

## 💡 Common Use Cases

### Create Invoice from Order
```typescript
import { generateInvoiceNumber } from '@/lib/invoice-number'

const invoiceNumber = await generateInvoiceNumber(tenantDb)
const invoice = await tenantDb.invoice.create({
  data: {
    invoiceNumber,
    orderId: order.id,
    customerId: order.customerId,
    storeId: order.storeId,
    // ... other fields
  }
})
```

### Record Payment
```typescript
const payment = await tenantDb.invoicePayment.create({
  data: {
    invoiceId: invoice.id,
    amount: 500.00,
    paymentMethod: 'Credit Card',
    // ... other fields
  }
})

// Update invoice balance
await tenantDb.invoice.update({
  where: { id: invoice.id },
  data: {
    amountPaid: { increment: payment.amount },
    amountDue: { decrement: payment.amount },
  }
})
```

### Get Invoice with Details
```typescript
const invoice = await tenantDb.invoice.findUnique({
  where: { id: invoiceId },
  include: {
    customer: true,
    items: {
      include: {
        product: true,
      },
      orderBy: {
        lineNumber: 'asc',
      },
    },
    payments: {
      orderBy: {
        paymentDate: 'desc',
      },
    },
  },
})
```

## 📊 Invoice Fields Reference

### Required Fields
- `invoiceNumber` - Unique (auto-generated)
- `storeId` - Store that issued invoice
- `subtotal` - Before tax/discount
- `total` - Final amount
- `amountDue` - Outstanding balance
- `status` - Current status
- `paymentStatus` - Payment status

### Optional Fields
- `orderId` - Link to order
- `customerId` - Customer reference
- `dueDate` - Payment deadline
- `taxAmount` - Tax
- `discountAmount` - Discounts
- `shippingAmount` - Shipping costs
- `tipAmount` - Tips
- `notes` - Internal notes
- `terms` - Payment terms
- `footer` - Invoice footer text

### Billing Information
- `billTo*` - Customer info
- `billFrom*` - Business info

## 🎨 Invoice Number Format

**Format**: `INV-YYYY-XXXXXX`

**Examples**:
- `INV-2024-000001` - First invoice of 2024
- `INV-2024-000042` - 42nd invoice of 2024
- `INV-2025-000001` - First invoice of 2025

**Auto-Generation**:
- Automatically generates sequential numbers
- Resets each year
- Zero-padded to 6 digits
- Handles concurrent requests safely

## 🔗 Relationships

```
Order (1) ←→ (0-1) Invoice
Customer (1) ←→ (N) Invoice
Invoice (1) ←→ (N) InvoiceItem
Invoice (1) ←→ (N) InvoicePayment
Product (1) ←→ (N) InvoiceItem
```

## 📱 API Endpoints to Create

1. **List Invoices** - `GET /api/tenant/invoices`
2. **Get Invoice** - `GET /api/tenant/invoices/[id]`
3. **Create Invoice** - `POST /api/tenant/invoices`
4. **Update Invoice** - `PUT /api/tenant/invoices/[id]`
5. **Delete Invoice** - `DELETE /api/tenant/invoices/[id]`
6. **Generate PDF** - `GET /api/tenant/invoices/[id]/pdf`
7. **Send Email** - `POST /api/tenant/invoices/[id]/email`
8. **Record Payment** - `POST /api/tenant/invoices/[id]/payments`
9. **Get Payments** - `GET /api/tenant/invoices/[id]/payments`

## 🧪 Testing Checklist

- [ ] Create invoice from order
- [ ] Create standalone invoice
- [ ] Add line items
- [ ] Record payment
- [ ] Check balance calculation
- [ ] Mark as sent
- [ ] Check overdue status
- [ ] Void invoice
- [ ] Generate invoice number
- [ ] Query invoices

## 📚 Files Reference

| File | Purpose |
|------|---------|
| `prisma/schema-tenant.prisma` | Database models |
| `lib/invoice-number.ts` | Invoice number generator |
| `docs/INVOICE_BILLING_SYSTEM.md` | Complete documentation |
| `docs/INVOICE_SYSTEM_QUICK_REF.md` | This quick reference |

## ⚠️ Important Notes

1. **Invoice Numbers are Unique** - Never reuse invoice numbers
2. **Status Management** - Update status when sending/paying
3. **Balance Tracking** - Keep `amountPaid` and `amountDue` in sync
4. **Date Tracking** - Record `sentAt`, `paidAt`, `voidedAt`
5. **Audit Trail** - Track who created, sent, voided invoices

## 🚀 Ready to Implement

The database models are ready. Next steps:
1. ✅ Apply migration: `npx prisma db push --schema=prisma/schema-tenant.prisma`
2. ⏭️ Create UI components
3. ⏭️ Create API endpoints
4. ⏭️ Implement PDF generation
5. ⏭️ Implement email sending

---

**Created**: December 6, 2025  
**Status**: ✅ Models Ready - Apply Migration Next
