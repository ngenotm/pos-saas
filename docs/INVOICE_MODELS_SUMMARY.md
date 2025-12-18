# Invoice Models Implementation Summary

## ✅ Completed

### 1. Database Models Created
I've added comprehensive invoice and billing models to your Prisma schema (`schema-tenant.prisma`):

#### **Invoice Model**
- Stores complete invoice information
- Links to orders, customers, and stores
- Tracks billing addresses (bill to/from)
- Manages amounts (subtotal, tax, discount, shipping, tip, total)
- Tracks payment status and due dates
- Audit fields (sent at, paid at, voided at, etc.)

#### **InvoiceItem Model**
- Individual line items on invoices
- Links to products and variant combinations
- Supports fractional quantities (for weight-based items)
- Tracks per-item tax and discounts
- Maintains line number for ordering

#### **InvoicePayment Model**
- Records all payments against invoices
- Links to payment methods
- Tracks transaction IDs and references
- Audit trail (who recorded payment, when)

#### **Status Enums**
- `InvoiceStatus`: DRAFT, SENT, VIEWED, PARTIALLY_PAID, PAID, OVERDUE, VOID, REFUNDED
- `InvoicePaymentStatus`: UNPAID, PARTIALLY_PAID, PAID, OVERDUE, REFUNDED

### 2. Relationships Established
- Invoice ←→ Order (one-to-one, optional)
- Invoice ←→ Customer (many-to-one)
- Invoice ←→ InvoiceItem (one-to-many)
- Invoice ←→ InvoicePayment (one-to-many)
- InvoiceItem ←→ Product (many-to-one, optional)
- InvoiceItem ←→ ProductVariantCombination (many-to-one, optional)
- InvoicePayment ←→ PaymentMethod (many-to-one, optional)

### 3. Helper Functions Created
File: `/lib/invoice-number.ts`
- `generateInvoiceNumber()` - Auto-generate sequential invoice numbers
- `validateInvoiceNumber()` - Validate format (INV-YYYY-XXXXXX)
- `parseInvoiceNumber()` - Extract year and sequence number
- `getInvoiceStats()` - Get yearly invoice statistics

### 4. Documentation Created
- **`/docs/INVOICE_BILLING_SYSTEM.md`** - Complete system documentation with:
  - Model descriptions
  - Status workflows
  - Use case examples
  - Query examples
  - Implementation guides

- **`/docs/INVOICE_SYSTEM_QUICK_REF.md`** - Quick reference with:
  - Key features
  - Common code patterns
  - Field reference
  - Testing checklist

## 📊 Database Schema

### Invoice Table Fields
```typescript
{
  id: string (cuid)
  invoiceNumber: string (unique) // INV-2024-000001
  orderId: string? (unique)
  customerId: string?
  storeId: string
  invoiceDate: DateTime
  dueDate: DateTime?
  
  // Billing Info
  billTo/billFrom: string
  billToEmail/billFromEmail: string
  // ... address fields
  
  // Amounts
  subtotal: Decimal
  taxAmount: Decimal
  discountAmount: Decimal
  shippingAmount: Decimal
  tipAmount: Decimal
  total: Decimal
  amountPaid: Decimal
  amountDue: Decimal
  
  // Status
  status: InvoiceStatus
  paymentStatus: InvoicePaymentStatus
  
  // Audit
  sentAt, paidAt, voidedAt: DateTime?
  issuedBy, voidedBy: string?
  notes, terms, footer: string?
}
```

## 🎯 Invoice Number Format

**Pattern**: `INV-YYYY-XXXXXX`

**Examples**:
- `INV-2024-000001`
- `INV-2024-000042`
- `INV-2025-000001`

**Features**:
- Auto-increments per year
- Resets each new year
- Zero-padded 6 digits
- Guaranteed unique

## 🔄 Status Workflow

### Invoice Status
```
DRAFT → SENT → VIEWED → PARTIALLY_PAID → PAID
  ↓       ↓        ↓           ↓           ↓
VOID    VOID     VOID        VOID      REFUNDED
  ↓       ↓        ↓           ↓
OVERDUE OVERDUE OVERDUE    OVERDUE
```

### Payment Status
```
UNPAID → PARTIALLY_PAID → PAID
  ↓            ↓            ↓
OVERDUE    OVERDUE      REFUNDED
```

## 📝 Quick Usage Examples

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
    invoiceDate: new Date(),
    dueDate: addDays(new Date(), 30),
    subtotal: order.subtotal,
    taxAmount: order.tax,
    total: order.total,
    amountDue: order.total,
    status: 'DRAFT',
    paymentStatus: 'UNPAID',
  }
})
```

### Record Payment
```typescript
await tenantDb.invoicePayment.create({
  data: {
    invoiceId: invoice.id,
    amount: 500.00,
    paymentMethod: 'Credit Card',
    paymentDate: new Date(),
    status: 'COMPLETED',
  }
})

// Update balance
await tenantDb.invoice.update({
  where: { id: invoice.id },
  data: {
    amountPaid: { increment: 500.00 },
    amountDue: { decrement: 500.00 },
  }
})
```

## ⏭️ Next Steps

### 1. Apply Database Migration ✅ READY
```bash
npx prisma db push --schema=prisma/schema-tenant.prisma
```

This will create these tables:
- `invoices`
- `invoice_items`
- `invoice_payments`

### 2. Create UI Components (Next Phase)
- Invoice list page (`/dashboard/invoices`)
- Invoice detail/view page
- Invoice creation form
- Payment recording dialog
- Invoice dialog (print/PDF/email)

### 3. Create API Endpoints (Next Phase)
- `GET /api/tenant/invoices` - List invoices
- `POST /api/tenant/invoices` - Create invoice
- `GET /api/tenant/invoices/[id]` - Get invoice
- `PUT /api/tenant/invoices/[id]` - Update invoice
- `GET /api/tenant/invoices/[id]/pdf` - Generate PDF
- `POST /api/tenant/invoices/[id]/email` - Send email
- `POST /api/tenant/invoices/[id]/payments` - Record payment

### 4. Implement Features (Future)
- PDF generation (jsPDF or Puppeteer)
- Email sending (Resend or Nodemailer)
- Automated invoice creation from orders
- Payment reminders
- Invoice templates
- Multi-currency support

## 📁 Files Created/Modified

✅ **Modified**:
- `prisma/schema-tenant.prisma` - Added invoice models

✅ **Created**:
- `lib/invoice-number.ts` - Invoice number generator
- `docs/INVOICE_BILLING_SYSTEM.md` - Complete documentation
- `docs/INVOICE_SYSTEM_QUICK_REF.md` - Quick reference
- `docs/INVOICE_MODELS_SUMMARY.md` - This summary

## 🧪 Testing

After applying the migration, test with:

```typescript
// Test invoice number generation
const invoiceNum = await generateInvoiceNumber(tenantDb)
console.log(invoiceNum) // INV-2024-000001

// Create test invoice
const invoice = await tenantDb.invoice.create({
  data: {
    invoiceNumber: invoiceNum,
    storeId: 'store-id',
    subtotal: 100,
    total: 110,
    amountDue: 110,
    status: 'DRAFT',
    paymentStatus: 'UNPAID',
  }
})

console.log('Invoice created:', invoice)
```

## 💡 Key Benefits

1. **Complete Invoice Management** - Full lifecycle from draft to paid
2. **Flexible Design** - Works with or without orders
3. **Payment Tracking** - Multiple payments per invoice
4. **Audit Trail** - Track who did what and when
5. **Status Management** - Clear status progression
6. **Extensible** - Easy to add features (PDF, email, etc.)

## ⚠️ Important Notes

1. **Unique Invoice Numbers** - Never reuse or manually set invoice numbers
2. **Balance Calculations** - Keep `amountPaid` and `amountDue` synchronized
3. **Status Updates** - Update both `status` and `paymentStatus` appropriately
4. **Date Tracking** - Set `sentAt`, `paidAt`, `voidedAt` when status changes
5. **Voiding** - Always provide `voidReason` when voiding invoices

## 🎉 Ready to Use!

The invoice models are complete and ready for implementation. You can now:
1. Apply the migration to create the tables
2. Start building the UI components
3. Create API endpoints
4. Implement invoice generation from orders

All the foundational work is done. The models are production-ready and follow best practices for invoice and billing systems.

---

**Date**: December 6, 2025  
**Status**: ✅ Models Complete - Ready for Migration  
**Next**: Apply migration, then build UI/API
