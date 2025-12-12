# Sales Order System - Complete Implementation Guide

## Overview
The Sales Order system mirrors the Purchase Order system but for sales transactions. It follows the complete flow: **Sales Order → Delivery → Invoice → Payment**.

## Database Models Created

### 1. SalesOrder Model
Main sales order document tracking customer orders.

```prisma
model SalesOrder {
  id              String   @id @default(cuid())
  soNumber        String   // e.g., "SO-2024-0001"
  customerId      String
  storeId         String
  
  // Order details
  orderDate       DateTime
  deliveryDate    DateTime?
  expectedDeliveryDate DateTime?
  reference       String?  // Customer's PO or reference number
  
  // Financial
  subtotal        Decimal  @db.Decimal(10, 2)
  taxAmount       Decimal  @db.Decimal(10, 2)
  total           Decimal  @db.Decimal(10, 2)
  
  // Status
  status          SalesOrderStatus @default(DRAFT)
  
  // Invoice tracking
  invoiceId       String?  // Link to invoice when created
  
  // Metadata
  notes           String?
  createdBy       String?  // Employee who created the SO
  approvedBy      String?  // Employee who approved the SO
  approvedAt      DateTime?
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
  
  // Relations
  customer        Customer @relation(...)
  store           Store    @relation(...)
  items           SalesOrderItem[]
  deliveries      Delivery[]
  invoice         Invoice? @relation(...)
}
```

**Key Features:**
- Unique SO number per store (e.g., "SO-2025-0001")
- Links to customer and store
- Tracks order, expected delivery, and actual delivery dates
- Multiple deliveries supported (partial fulfillment)
- Links to invoice when created
- Approval workflow with approvedBy/approvedAt

### 2. SalesOrderItem Model
Line items on sales orders with variant support.

```prisma
model SalesOrderItem {
  id              String   @id @default(cuid())
  salesOrderId    String
  productId       String?
  variantCombinationId String?  // Variant support
  
  // Item details
  description     String
  quantity        Decimal  @db.Decimal(10, 3)
  unitPrice       Decimal  @db.Decimal(10, 2)
  deliveredQty    Decimal  @default(0) @db.Decimal(10, 3)  // Track fulfillment
  
  // Amounts
  subtotal        Decimal  @db.Decimal(10, 2)
  taxAmount       Decimal  @db.Decimal(10, 2)
  total           Decimal  @db.Decimal(10, 2)
  
  // Relations
  salesOrder      SalesOrder @relation(...)
  product         Product?   @relation(...)
  variantCombination ProductVariantCombination? @relation(...)
  taxes           SalesOrderItemTax[]
  deliveryItems   DeliveryItem[]
}
```

**Key Features:**
- Supports product variants
- Tracks delivered quantity vs ordered quantity
- Tax calculation per item
- Links to deliveries

### 3. SalesOrderItemTax Model
Junction table for multiple taxes per item.

```prisma
model SalesOrderItemTax {
  id              String   @id @default(cuid())
  soItemId        String
  taxId           String
  
  // Tax details snapshot
  taxName         String
  taxRate         Decimal  @db.Decimal(5, 2)
  taxType         TaxType
  taxAmount       Decimal  @db.Decimal(10, 2)
  
  // Relations
  soItem          SalesOrderItem @relation(...)
  tax             Tax @relation(...)
}
```

### 4. Delivery Model
Tracks goods delivery/shipment for sales orders.

```prisma
model Delivery {
  id              String   @id @default(cuid())
  deliveryNumber  String   // e.g., "DEL-2024-0001"
  salesOrderId    String
  storeId         String
  
  // Delivery details
  deliveryDate    DateTime
  plannedDate     DateTime?
  trackingNumber  String?
  carrier         String?
  
  // Status
  status          DeliveryStatus @default(PENDING)
  
  // Metadata
  notes           String?
  deliveredBy     String?  // Employee who handled delivery
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
  
  // Relations
  salesOrder      SalesOrder @relation(...)
  store           Store @relation(...)
  items           DeliveryItem[]
  inventoryTransactions InventoryTransaction[]
}
```

**Key Features:**
- Unique delivery number per store
- Tracking number for shipping
- Carrier information
- Employee tracking (who delivered)
- Links to inventory transactions
- Multiple deliveries per sales order supported

### 5. DeliveryItem Model
Items in each delivery (for partial fulfillment).

```prisma
model DeliveryItem {
  id              String   @id @default(cuid())
  deliveryId      String
  salesOrderItemId String
  
  // Quantity details
  quantity        Decimal  @db.Decimal(10, 3)
  
  // Metadata
  notes           String?
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
  
  // Relations
  delivery        Delivery @relation(...)
  salesOrderItem  SalesOrderItem @relation(...)
}
```

**Key Features:**
- Links delivery to specific sales order items
- Supports partial deliveries
- Tracks quantity per delivery

## Enums

### SalesOrderStatus
```prisma
enum SalesOrderStatus {
  DRAFT              // SO created but not finalized
  CONFIRMED          // SO confirmed by customer
  PROCESSING         // Order being processed
  PARTIALLY_DELIVERED // Some items delivered
  DELIVERED          // All items delivered
  INVOICED           // Invoice created from SO
  CANCELLED          // SO cancelled
  CLOSED             // SO closed (completed)
}
```

### DeliveryStatus
```prisma
enum DeliveryStatus {
  PENDING        // Delivery scheduled but not started
  IN_TRANSIT     // Delivery in progress
  DELIVERED      // Successfully delivered
  FAILED         // Delivery failed
  CANCELLED      // Delivery cancelled
  RETURNED       // Delivery returned
}
```

## Complete Workflow

### Phase 1: Create Sales Order
```
1. Customer places order
2. Create SalesOrder with status=DRAFT
3. Add SalesOrderItems with products/variants
4. Calculate taxes for each item
5. Calculate totals (subtotal, taxAmount, total)
6. Status transitions: DRAFT → CONFIRMED → PROCESSING
```

### Phase 2: Deliver Goods
```
1. Create Delivery record for the sales order
2. Add DeliveryItems linking to SalesOrderItems
3. Update SalesOrderItem.deliveredQty
4. Create InventoryTransaction to reduce stock
5. Update Delivery.status: PENDING → IN_TRANSIT → DELIVERED
6. Update SalesOrder.status:
   - PARTIALLY_DELIVERED (if some items delivered)
   - DELIVERED (if all items delivered)
```

### Phase 3: Create Invoice
```
1. After delivery (or before, depending on business process)
2. Create Invoice from SalesOrder
3. Link Invoice.id to SalesOrder.invoiceId
4. Copy invoice items from sales order items
5. Set Invoice.status = DRAFT or SENT
6. Update SalesOrder.status = INVOICED
```

### Phase 4: Process Payment
```
1. Customer makes payment
2. Create InvoicePayment record
3. Update Invoice.amountPaid
4. Calculate Invoice.amountDue = total - amountPaid
5. Update Invoice.paymentStatus:
   - PARTIALLY_PAID (if partial)
   - PAID (if full)
6. Create journal entry (DR: Cash/Bank, CR: Accounts Receivable)
7. Update SalesOrder.status = CLOSED when complete
```

## Comparison with Purchase Order System

| Feature | Purchase Order (Buying) | Sales Order (Selling) |
|---------|------------------------|----------------------|
| **Main Model** | PurchaseOrder | SalesOrder |
| **Party** | Supplier | Customer |
| **Document Number** | PO-2025-0001 | SO-2025-0001 |
| **Goods Movement** | Receive Goods (GR) | Deliver Goods (Delivery) |
| **Quantity Field** | receivedQty | deliveredQty |
| **Financial Document** | Bill (Accounts Payable) | Invoice (Accounts Receivable) |
| **Payment Direction** | We pay supplier | Customer pays us |
| **Inventory Impact** | Increase stock | Decrease stock |
| **Journal Entry** | DR Inventory, CR AP | DR AR, CR Revenue |
| **Status Flow** | DRAFT → SUBMITTED → CONFIRMED → RECEIVED | DRAFT → CONFIRMED → PROCESSING → DELIVERED |

## API Endpoints to Create

### Sales Orders
- `POST /api/tenant/sales-orders` - Create sales order
- `GET /api/tenant/sales-orders` - List sales orders
- `GET /api/tenant/sales-orders/[id]` - Get sales order details
- `PUT /api/tenant/sales-orders/[id]` - Update sales order
- `DELETE /api/tenant/sales-orders/[id]` - Delete sales order
- `POST /api/tenant/sales-orders/[id]/confirm` - Confirm sales order
- `POST /api/tenant/sales-orders/[id]/cancel` - Cancel sales order

### Deliveries
- `POST /api/tenant/deliveries` - Create delivery
- `GET /api/tenant/deliveries` - List deliveries
- `GET /api/tenant/deliveries/[id]` - Get delivery details
- `PUT /api/tenant/deliveries/[id]` - Update delivery
- `POST /api/tenant/deliveries/[id]/complete` - Mark delivery as completed
- `POST /api/tenant/deliveries/[id]/cancel` - Cancel delivery

### Invoice from Sales Order
- `POST /api/tenant/sales-orders/[id]/create-invoice` - Generate invoice from SO

## Database Migration

Run the following to apply the schema changes:

```bash
# Generate migration
npx prisma migrate dev --name add_sales_order_system --schema prisma/schema-tenant.prisma

# Or if already have databases, use the migration script
node scripts/migrate-tenant-databases.js
```

## Frontend Pages to Create

### Sales Order Management
```
/dashboard/sales-orders
├── index (List all sales orders)
├── [id] (View sales order details)
├── [id]/edit (Edit sales order)
├── new (Create new sales order)
└── [id]/deliver (Create delivery for SO)
```

### Delivery Management
```
/dashboard/deliveries
├── index (List all deliveries)
├── [id] (View delivery details)
├── [id]/edit (Edit delivery)
└── new (Create new delivery)
```

## Example: Create Sales Order

```typescript
// Create sales order
const salesOrder = await tenantClient.salesOrder.create({
  data: {
    soNumber: "SO-2025-0001",
    customerId: "customer_id",
    storeId: "store_id",
    orderDate: new Date(),
    expectedDeliveryDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
    status: "DRAFT",
    subtotal: 1000.00,
    taxAmount: 100.00,
    total: 1100.00,
    createdBy: "employee_id",
    items: {
      create: [
        {
          productId: "product_id",
          description: "Product Name",
          quantity: 10,
          unitPrice: 100.00,
          subtotal: 1000.00,
          taxAmount: 100.00,
          total: 1100.00,
          taxes: {
            create: [
              {
                taxId: "tax_id",
                taxName: "VAT",
                taxRate: 10.00,
                taxType: "PERCENTAGE",
                taxAmount: 100.00
              }
            ]
          }
        }
      ]
    }
  },
  include: {
    items: {
      include: {
        taxes: true,
        product: true
      }
    },
    customer: true
  }
})
```

## Example: Create Delivery

```typescript
// Create delivery for sales order
const delivery = await tenantClient.delivery.create({
  data: {
    deliveryNumber: "DEL-2025-0001",
    salesOrderId: salesOrder.id,
    storeId: "store_id",
    deliveryDate: new Date(),
    plannedDate: new Date(),
    status: "PENDING",
    carrier: "DHL",
    trackingNumber: "1234567890",
    deliveredBy: "employee_id",
    items: {
      create: [
        {
          salesOrderItemId: salesOrder.items[0].id,
          quantity: 10
        }
      ]
    }
  }
})

// Update sales order item delivered quantity
await tenantClient.salesOrderItem.update({
  where: { id: salesOrder.items[0].id },
  data: {
    deliveredQty: {
      increment: 10
    }
  }
})

// Update sales order status
await tenantClient.salesOrder.update({
  where: { id: salesOrder.id },
  data: {
    status: "DELIVERED",
    deliveryDate: new Date()
  }
})
```

## Example: Create Invoice from Sales Order

```typescript
// Create invoice from sales order
const invoice = await tenantClient.invoice.create({
  data: {
    invoiceNumber: "INV-2025-0001",
    customerId: salesOrder.customerId,
    storeId: salesOrder.storeId,
    invoiceDate: new Date(),
    dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
    subtotal: salesOrder.subtotal,
    taxAmount: salesOrder.taxAmount,
    total: salesOrder.total,
    amountDue: salesOrder.total,
    status: "SENT",
    paymentStatus: "UNPAID",
    items: {
      create: salesOrder.items.map(item => ({
        productId: item.productId,
        variantCombinationId: item.variantCombinationId,
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        subtotal: item.subtotal,
        taxAmount: item.taxAmount,
        total: item.total
      }))
    }
  }
})

// Link invoice to sales order
await tenantClient.salesOrder.update({
  where: { id: salesOrder.id },
  data: {
    invoiceId: invoice.id,
    status: "INVOICED"
  }
})
```

## Journal Entries for Sales Order Flow

### 1. When Goods are Delivered
```
DR  Cost of Goods Sold (COGS)       $X,XXX.XX
    CR  Inventory                              $X,XXX.XX
(Record cost of goods delivered to customer)
```

### 2. When Invoice is Created
```
DR  Accounts Receivable             $X,XXX.XX
    CR  Sales Revenue                          $X,XXX.XX
    CR  Output Tax Payable                     $XXX.XX
(Record sales revenue and tax)
```

### 3. When Payment is Received
```
DR  Cash/Bank Account               $X,XXX.XX
    CR  Accounts Receivable                    $X,XXX.XX
(Record payment received from customer)
```

## Next Steps

1. ✅ **Schema Created** - Sales Order models added to schema-tenant.prisma
2. ⏳ **Run Migration** - Apply schema changes to databases
3. ⏳ **Create API Routes** - Build CRUD endpoints for sales orders and deliveries
4. ⏳ **Build UI Components** - Create forms and tables for management
5. ⏳ **Implement Journal Entries** - Auto-create journal entries for sales transactions
6. ⏳ **Add Permissions** - Configure module permissions for sales orders
7. ⏳ **Create Reports** - Build sales order reports and analytics

## Summary

The Sales Order system provides a complete sales workflow:
- **Sales Orders** track customer orders with items, taxes, and amounts
- **Deliveries** manage fulfillment with tracking and partial delivery support
- **Invoices** link to sales orders for billing
- **Payments** complete the cycle with journal entry automation
- **Inventory** automatically adjusted when deliveries are completed
- **Accounting** integrated with journal entries for proper financial tracking

This mirrors the Purchase Order system's structure and provides a complete Order-to-Cash (O2C) workflow.
