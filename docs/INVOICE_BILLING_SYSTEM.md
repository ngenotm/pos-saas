# Invoice & Billing System Documentation

## Overview
The invoice and billing system provides comprehensive invoicing capabilities for your POS system. It supports creating invoices from orders, standalone invoices, payment tracking, and complete billing workflows.

## Database Models

### Invoice Model
The main invoice entity that stores all invoice information.

**Key Fields:**
- `invoiceNumber` - Unique invoice number (e.g., INV-2024-001)
- `orderId` - Optional link to an order
- `customerId` - Customer this invoice is for
- `storeId` - Store that issued the invoice
- `invoiceDate` - Date invoice was created
- `dueDate` - Payment due date
- `subtotal`, `taxAmount`, `discountAmount`, `shippingAmount`, `tipAmount` - Amount breakdowns
- `total` - Total invoice amount
- `amountPaid` - Amount already paid
- `amountDue` - Remaining balance (total - amountPaid)
- `status` - Invoice status (DRAFT, SENT, PAID, etc.)
- `paymentStatus` - Payment status (UNPAID, PARTIALLY_PAID, PAID, etc.)

**Billing Address Fields:**
- `billTo*` - Customer billing information
- `billFrom*` - Business information

**Status Tracking:**
- `sentAt` - When invoice was sent to customer
- `paidAt` - When invoice was fully paid
- `voidedAt` - When invoice was cancelled
- `voidedBy` - Who cancelled the invoice
- `voidReason` - Reason for cancellation

### InvoiceItem Model
Individual line items on an invoice.

**Key Fields:**
- `invoiceId` - Parent invoice
- `productId` - Optional product reference
- `variantCombinationId` - Optional variant reference
- `description` - Item description
- `sku` - Product SKU
- `quantity` - Quantity (supports decimals: 10.5, 2.25, etc.)
- `unitPrice` - Price per unit
- `taxAmount` - Tax for this line item
- `discountAmount` - Discount for this line item
- `total` - Line item total
- `lineNumber` - Order of items in invoice

### InvoicePayment Model
Payment records for invoices.

**Key Fields:**
- `invoiceId` - Parent invoice
- `amount` - Payment amount
- `paymentMethodId` - Optional payment method reference
- `paymentMethod` - Payment method name (for display)
- `paymentDate` - When payment was received
- `transactionId` - External transaction ID
- `reference` - Payment reference number
- `status` - Payment status
- `createdBy` - Employee who recorded the payment

## Invoice Status Workflow

```
DRAFT → SENT → VIEWED → PARTIALLY_PAID → PAID
                  ↓           ↓            ↓
                VOID        VOID         VOID
                  ↓           ↓            ↓
              OVERDUE     OVERDUE      REFUNDED
```

### Status Descriptions:

1. **DRAFT** - Invoice created but not finalized
2. **SENT** - Invoice sent to customer
3. **VIEWED** - Customer viewed the invoice
4. **PARTIALLY_PAID** - Partial payment received
5. **PAID** - Fully paid
6. **OVERDUE** - Past due date and unpaid
7. **VOID** - Invoice cancelled/voided
8. **REFUNDED** - Invoice refunded

## Payment Status Workflow

```
UNPAID → PARTIALLY_PAID → PAID
   ↓           ↓            ↓
OVERDUE    OVERDUE      REFUNDED
```

### Payment Status Descriptions:

1. **UNPAID** - No payment received
2. **PARTIALLY_PAID** - Partial payment received
3. **PAID** - Fully paid
4. **OVERDUE** - Past due date
5. **REFUNDED** - Payment refunded

## Use Cases

### 1. Create Invoice from Order
When an order is completed, automatically create an invoice:

```typescript
const invoice = await prisma.invoice.create({
  data: {
    invoiceNumber: await generateInvoiceNumber(),
    orderId: order.id,
    customerId: order.customerId,
    storeId: order.storeId,
    invoiceDate: new Date(),
    dueDate: addDays(new Date(), 30), // Due in 30 days
    subtotal: order.subtotal,
    taxAmount: order.tax,
    discountAmount: order.discount,
    tipAmount: order.tip,
    total: order.total,
    amountPaid: 0,
    amountDue: order.total,
    status: 'DRAFT',
    paymentStatus: 'UNPAID',
    // Copy customer billing info
    billTo: `${customer.firstName} ${customer.lastName}`,
    billToEmail: customer.email,
    billToPhone: customer.phone,
    billToAddress: customer.address,
    // ... other fields
    items: {
      create: order.items.map((item, index) => ({
        productId: item.productId,
        variantCombinationId: item.variantCombinationId,
        description: item.product.name,
        sku: item.product.sku,
        quantity: item.quantity,
        unitPrice: item.price,
        taxAmount: item.tax,
        discountAmount: item.discount,
        total: item.subtotal,
        lineNumber: index + 1,
      })),
    },
  },
})
```

### 2. Create Standalone Invoice
Create an invoice without an order:

```typescript
const invoice = await prisma.invoice.create({
  data: {
    invoiceNumber: await generateInvoiceNumber(),
    customerId: customer.id,
    storeId: store.id,
    invoiceDate: new Date(),
    dueDate: addDays(new Date(), 30),
    status: 'DRAFT',
    paymentStatus: 'UNPAID',
    items: {
      create: [
        {
          description: 'Consulting Services',
          quantity: 10,
          unitPrice: 150.00,
          total: 1500.00,
          lineNumber: 1,
        },
        {
          description: 'Software License',
          quantity: 1,
          unitPrice: 500.00,
          total: 500.00,
          lineNumber: 2,
        },
      ],
    },
  },
})

// Calculate totals
const subtotal = invoice.items.reduce((sum, item) => sum + item.total, 0)
const tax = subtotal * 0.1 // 10% tax
const total = subtotal + tax

await prisma.invoice.update({
  where: { id: invoice.id },
  data: {
    subtotal,
    taxAmount: tax,
    total,
    amountDue: total,
  },
})
```

### 3. Record Payment
Record a payment against an invoice:

```typescript
const payment = await prisma.invoicePayment.create({
  data: {
    invoiceId: invoice.id,
    amount: 500.00,
    paymentMethodId: paymentMethod.id,
    paymentMethod: paymentMethod.name,
    paymentDate: new Date(),
    transactionId: 'TXN-12345',
    reference: 'Check #1001',
    status: 'COMPLETED',
    createdBy: employee.id,
  },
})

// Update invoice amounts
const totalPaid = await prisma.invoicePayment.aggregate({
  where: { invoiceId: invoice.id },
  _sum: { amount: true },
})

const amountPaid = totalPaid._sum.amount || 0
const amountDue = invoice.total - amountPaid

await prisma.invoice.update({
  where: { id: invoice.id },
  data: {
    amountPaid,
    amountDue,
    paymentStatus: amountDue === 0 ? 'PAID' : 'PARTIALLY_PAID',
    status: amountDue === 0 ? 'PAID' : invoice.status,
    paidAt: amountDue === 0 ? new Date() : null,
  },
})
```

### 4. Send Invoice to Customer
Mark invoice as sent:

```typescript
await prisma.invoice.update({
  where: { id: invoice.id },
  data: {
    status: 'SENT',
    sentAt: new Date(),
  },
})

// Send email to customer
await sendInvoiceEmail(invoice)
```

### 5. Void Invoice
Cancel an invoice:

```typescript
await prisma.invoice.update({
  where: { id: invoice.id },
  data: {
    status: 'VOID',
    voidedAt: new Date(),
    voidedBy: employee.id,
    voidReason: 'Duplicate invoice created',
  },
})
```

### 6. Check for Overdue Invoices
Find and mark overdue invoices:

```typescript
const overdueInvoices = await prisma.invoice.findMany({
  where: {
    dueDate: { lt: new Date() },
    paymentStatus: { in: ['UNPAID', 'PARTIALLY_PAID'] },
    status: { notIn: ['VOID', 'PAID'] },
  },
})

// Update status to OVERDUE
await prisma.invoice.updateMany({
  where: {
    id: { in: overdueInvoices.map(i => i.id) },
  },
  data: {
    status: 'OVERDUE',
    paymentStatus: 'OVERDUE',
  },
})
```

## Invoice Number Generation

Create a helper function to generate unique invoice numbers:

```typescript
// lib/invoice-number.ts
import { prisma } from '@/lib/prisma-tenant'

export async function generateInvoiceNumber(tenantDb: any): Promise<string> {
  const year = new Date().getFullYear()
  const prefix = `INV-${year}-`
  
  // Get the last invoice for this year
  const lastInvoice = await tenantDb.invoice.findFirst({
    where: {
      invoiceNumber: {
        startsWith: prefix,
      },
    },
    orderBy: {
      invoiceNumber: 'desc',
    },
  })
  
  let nextNumber = 1
  if (lastInvoice) {
    const lastNumber = parseInt(lastInvoice.invoiceNumber.split('-')[2])
    nextNumber = lastNumber + 1
  }
  
  return `${prefix}${nextNumber.toString().padStart(6, '0')}`
}
```

## Relationships

```
Invoice
  ├── 1:1 with Order (optional)
  ├── N:1 with Customer
  ├── 1:N with InvoiceItem
  └── 1:N with InvoicePayment

InvoiceItem
  ├── N:1 with Invoice
  ├── N:1 with Product (optional)
  └── N:1 with ProductVariantCombination (optional)

InvoicePayment
  ├── N:1 with Invoice
  └── N:1 with PaymentMethod (optional)
```

## Queries

### Get Invoice with All Details
```typescript
const invoice = await prisma.invoice.findUnique({
  where: { id: invoiceId },
  include: {
    customer: true,
    order: {
      include: {
        employee: true,
        store: true,
      },
    },
    items: {
      include: {
        product: true,
        variantCombination: {
          include: {
            options: {
              include: {
                option: true,
              },
            },
          },
        },
      },
      orderBy: {
        lineNumber: 'asc',
      },
    },
    payments: {
      include: {
        paymentMethodRef: true,
      },
      orderBy: {
        paymentDate: 'desc',
      },
    },
  },
})
```

### Get Customer Invoices
```typescript
const customerInvoices = await prisma.invoice.findMany({
  where: {
    customerId: customer.id,
  },
  include: {
    items: true,
    payments: true,
  },
  orderBy: {
    invoiceDate: 'desc',
  },
})
```

### Get Unpaid Invoices
```typescript
const unpaidInvoices = await prisma.invoice.findMany({
  where: {
    paymentStatus: {
      in: ['UNPAID', 'PARTIALLY_PAID'],
    },
    status: {
      notIn: ['VOID', 'REFUNDED'],
    },
  },
  include: {
    customer: true,
  },
  orderBy: {
    dueDate: 'asc',
  },
})
```

## Reports

### Revenue Report by Invoice Date
```typescript
const revenue = await prisma.invoice.aggregate({
  where: {
    invoiceDate: {
      gte: startDate,
      lte: endDate,
    },
    status: {
      notIn: ['VOID', 'REFUNDED'],
    },
  },
  _sum: {
    total: true,
    amountPaid: true,
  },
  _count: true,
})
```

### Outstanding Balance Report
```typescript
const outstanding = await prisma.invoice.aggregate({
  where: {
    paymentStatus: {
      in: ['UNPAID', 'PARTIALLY_PAID'],
    },
    status: {
      notIn: ['VOID'],
    },
  },
  _sum: {
    amountDue: true,
  },
})
```

## Next Steps

1. **Run Migration**: Generate and apply the Prisma migration
   ```bash
   npx prisma generate
   npx prisma db push
   ```

2. **Create API Endpoints**:
   - `/api/tenant/invoices` - List and create invoices
   - `/api/tenant/invoices/[id]` - Get, update, delete invoice
   - `/api/tenant/invoices/[id]/pdf` - Generate PDF
   - `/api/tenant/invoices/[id]/email` - Send invoice email
   - `/api/tenant/invoices/[id]/payments` - Record payment

3. **Create UI Components**:
   - Invoice list page
   - Invoice detail/view page
   - Invoice creation form
   - Payment recording form
   - Invoice PDF template

4. **Implement Features**:
   - PDF generation (using jsPDF or Puppeteer)
   - Email sending (using Resend or Nodemailer)
   - Automated invoice generation from orders
   - Payment reminders for overdue invoices
   - Invoice templates customization

---

**Date**: December 6, 2025  
**Status**: ✅ Models Created - Ready for Migration
