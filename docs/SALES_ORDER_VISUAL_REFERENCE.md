# Sales Order System - Visual Reference

## 🗂️ Database Schema Diagram

```
┌──────────────────────────────────────────────────────────────────────────┐
│                         SALES ORDER SYSTEM                                │
└──────────────────────────────────────────────────────────────────────────┘

┌─────────────────┐
│   Customer      │
│─────────────────│
│ id              │──────┐
│ firstName       │      │
│ lastName        │      │
│ email           │      │
│ phone           │      │
│ ...             │      │
└─────────────────┘      │
                         │ 1:N
                         │
                    ┌────▼────────────┐
                    │  SalesOrder     │
                    │─────────────────│
                    │ id              │──────┐
                    │ soNumber        │      │
                    │ customerId      │      │
                    │ storeId         │      │ 1:N
                    │ orderDate       │      │
                    │ deliveryDate    │      │
                    │ expectedDate    │      ├───────┐
                    │ subtotal        │      │       │
                    │ taxAmount       │      │       │
                    │ total           │      │       │
                    │ status          │      │       │
                    │ invoiceId       │──┐   │       │
                    │ createdBy       │  │   │       │
                    │ approvedBy      │  │   │       │
                    └─────────────────┘  │   │       │
                                         │   │       │
                    ┌─────────────────┐  │   │       │
                    │   Invoice       │  │   │       │
                    │─────────────────│  │   │       │
                    │ id              │◄─┘   │       │
                    │ invoiceNumber   │      │       │
                    │ customerId      │      │       │
                    │ total           │      │       │
                    │ status          │      │       │
                    └─────────────────┘      │       │
                                             │       │
                         ┌───────────────────┘       │
                         │                           │
                    ┌────▼────────────────┐          │
                    │ SalesOrderItem      │          │
                    │─────────────────────│          │
                    │ id                  │──────┐   │
                    │ salesOrderId        │      │   │
                    │ productId           │──┐   │   │
                    │ variantCombinationId│──┼┐  │   │
                    │ description         │  ││  │   │
                    │ quantity            │  ││  │   │
                    │ unitPrice           │  ││  │   │
                    │ deliveredQty        │  ││  │   │
                    │ subtotal            │  ││  │   │
                    │ taxAmount           │  ││  │   │
                    │ total               │  ││  │   │
                    └─────────────────────┘  ││  │   │
                              │ 1:N          ││  │   │
                              │              ││  │   │
                    ┌─────────▼──────────┐   ││  │   │
                    │ SalesOrderItemTax  │   ││  │   │
                    │────────────────────│   ││  │   │
                    │ id                 │   ││  │   │
                    │ soItemId           │   ││  │   │
                    │ taxId              │   ││  │   │
                    │ taxName            │   ││  │   │
                    │ taxRate            │   ││  │   │
                    │ taxAmount          │   ││  │   │
                    └────────────────────┘   ││  │   │
                                             ││  │   │
        ┌────────────────┐                   ││  │   │
        │   Product      │                   ││  │   │
        │────────────────│◄──────────────────┘│  │   │
        │ id             │                    │  │   │
        │ name           │                    │  │   │
        │ sku            │                    │  │   │
        │ price          │                    │  │   │
        └────────────────┘                    │  │   │
                │                             │  │   │
                │ 1:N                         │  │   │
                │                             │  │   │
        ┌───────▼──────────────────┐          │  │   │
        │ ProductVariantCombination│◄─────────┘  │   │
        │──────────────────────────│             │   │
        │ id                       │             │   │
        │ productId                │             │   │
        │ sku                      │             │   │
        │ price                    │             │   │
        │ stock                    │             │   │
        └──────────────────────────┘             │   │
                                                 │   │
                                                 │   │
                    ┌────────────────────┐       │   │
                    │    Delivery        │◄──────┘   │
                    │────────────────────│           │
                    │ id                 │───────┐   │
                    │ deliveryNumber     │       │   │
                    │ salesOrderId       │       │   │
                    │ storeId            │       │   │
                    │ deliveryDate       │       │   │
                    │ plannedDate        │       │   │
                    │ trackingNumber     │       │   │
                    │ carrier            │       │   │
                    │ status             │       │   │
                    │ deliveredBy        │       │   │
                    └────────────────────┘       │   │
                              │ 1:N              │   │
                              │                  │   │
                    ┌─────────▼────────────┐     │   │
                    │   DeliveryItem       │     │   │
                    │──────────────────────│     │   │
                    │ id                   │     │   │
                    │ deliveryId           │     │   │
                    │ salesOrderItemId     │─────┤   │
                    │ quantity             │     │   │
                    └──────────────────────┘     │   │
                                                 │   │
                              ┌──────────────────┘   │
                              │                      │
                    ┌─────────▼──────────────┐       │
                    │ InventoryTransaction   │◄──────┘
                    │────────────────────────│
                    │ id                     │
                    │ productId              │
                    │ deliveryId             │
                    │ type: SALES            │
                    │ quantity               │
                    │ previousStock          │
                    │ newStock               │
                    └────────────────────────┘
```

## 📋 Status Flow Diagram

### Sales Order Status Flow
```
     [DRAFT]
        │
        │ confirm()
        ↓
   [CONFIRMED]
        │
        │ start processing
        ↓
   [PROCESSING]
        │
        │ create partial delivery
        ↓
[PARTIALLY_DELIVERED]
        │
        │ complete all deliveries
        ↓
   [DELIVERED]
        │
        │ create invoice
        ↓
   [INVOICED]
        │
        │ receive payment
        ↓
    [CLOSED]

    (cancel() → [CANCELLED])
```

### Delivery Status Flow
```
    [PENDING]
        │
        │ ship goods
        ↓
   [IN_TRANSIT]
        │
        ├─→ success → [DELIVERED]
        ├─→ failed  → [FAILED]
        └─→ cancel  → [CANCELLED]
        
    [DELIVERED]
        │
        │ customer returns
        ↓
    [RETURNED]
```

## 🔄 Complete Business Process

```
┌─────────────────────────────────────────────────────────────────┐
│ STEP 1: CREATE SALES ORDER                                      │
└─────────────────────────────────────────────────────────────────┘
    Customer: John Doe
    Order Date: 2025-12-07
    
    Items:
    - Product A × 10 @ $100 = $1,000
    - Product B × 5  @ $50  = $250
    
    Subtotal: $1,250
    Tax (10%): $125
    Total: $1,375
    
    Status: DRAFT → CONFIRMED

┌─────────────────────────────────────────────────────────────────┐
│ STEP 2: CREATE DELIVERY                                         │
└─────────────────────────────────────────────────────────────────┘
    Delivery #: DEL-2025-0001
    Sales Order: SO-2025-0001
    Carrier: DHL
    Tracking: 1234567890
    
    Items to Deliver:
    - Product A × 10
    - Product B × 5
    
    Status: PENDING → IN_TRANSIT → DELIVERED

┌─────────────────────────────────────────────────────────────────┐
│ STEP 3: UPDATE INVENTORY                                        │
└─────────────────────────────────────────────────────────────────┘
    InventoryTransaction (SALES):
    - Product A: 100 → 90 (−10)
    - Product B: 50 → 45 (−5)

┌─────────────────────────────────────────────────────────────────┐
│ STEP 4: CREATE JOURNAL ENTRY (COGS)                            │
└─────────────────────────────────────────────────────────────────┘
    Date: 2025-12-07
    Reference: DEL-2025-0001
    
    DR  Cost of Goods Sold    $800
        CR  Inventory                  $800

┌─────────────────────────────────────────────────────────────────┐
│ STEP 5: CREATE INVOICE                                          │
└─────────────────────────────────────────────────────────────────┘
    Invoice #: INV-2025-0001
    Customer: John Doe
    Due Date: 2026-01-06 (30 days)
    
    Amount: $1,375
    Status: SENT
    Payment Status: UNPAID

┌─────────────────────────────────────────────────────────────────┐
│ STEP 6: CREATE JOURNAL ENTRY (AR/REVENUE)                      │
└─────────────────────────────────────────────────────────────────┘
    Date: 2025-12-07
    Reference: INV-2025-0001
    
    DR  Accounts Receivable   $1,375
        CR  Sales Revenue              $1,250
        CR  Output Tax Payable         $125

┌─────────────────────────────────────────────────────────────────┐
│ STEP 7: RECORD PAYMENT                                          │
└─────────────────────────────────────────────────────────────────┘
    Payment Date: 2025-12-10
    Method: Bank Transfer
    Amount: $1,375
    
    Invoice Status: PAID

┌─────────────────────────────────────────────────────────────────┐
│ STEP 8: CREATE JOURNAL ENTRY (PAYMENT)                         │
└─────────────────────────────────────────────────────────────────┘
    Date: 2025-12-10
    Reference: INV-2025-0001-PAY-1
    
    DR  Cash/Bank Account     $1,375
        CR  Accounts Receivable        $1,375

┌─────────────────────────────────────────────────────────────────┐
│ STEP 9: CLOSE SALES ORDER                                       │
└─────────────────────────────────────────────────────────────────┘
    Sales Order Status: CLOSED
    All items delivered ✓
    Invoice paid ✓
    Transaction complete ✓
```

## 🔢 Key Calculations

### Order Totals
```javascript
// For each item
itemSubtotal = quantity × unitPrice
itemTaxAmount = itemSubtotal × (taxRate / 100)
itemTotal = itemSubtotal + itemTaxAmount

// For order
orderSubtotal = Σ(itemSubtotal)
orderTaxAmount = Σ(itemTaxAmount)
orderTotal = orderSubtotal + orderTaxAmount
```

### Delivery Progress
```javascript
// For each sales order item
deliveredQty = Σ(deliveryItems.quantity)
remainingQty = salesOrderItem.quantity - deliveredQty
percentDelivered = (deliveredQty / quantity) × 100

// For sales order
if (all items: deliveredQty >= quantity) {
  status = "DELIVERED"
} else if (any item: deliveredQty > 0) {
  status = "PARTIALLY_DELIVERED"
} else {
  status = "PROCESSING"
}
```

### Inventory Impact
```javascript
// When delivery is completed
for (each deliveryItem) {
  product = getProduct(deliveryItem.productId)
  
  transaction = createInventoryTransaction({
    type: "SALES",
    productId: deliveryItem.productId,
    deliveryId: delivery.id,
    quantity: -deliveryItem.quantity, // Negative for sales
    previousStock: product.stock,
    newStock: product.stock - deliveryItem.quantity
  })
  
  updateProduct({
    stock: product.stock - deliveryItem.quantity
  })
}
```

## 📊 Account Mappings Structure

```json
{
  "id": "mapping_id",
  "tenantId": "tenant_id",
  "salesMappings": {
    "accountsReceivableAccountId": "acc_1100",
    "salesRevenueAccountId": "acc_4000",
    "outputTaxAccountId": "acc_2100",
    "cogsAccountId": "acc_5000"
  },
  "billMappings": { ... },
  "paymentMappings": { ... }
}
```

### Required Accounts in Chart of Accounts

```
Asset Accounts:
├─ 1100 - Accounts Receivable (AR)
└─ 1000 - Cash/Bank

Liability Accounts:
└─ 2100 - Output Tax Payable (Sales Tax)

Revenue Accounts:
└─ 4000 - Sales Revenue

Expense Accounts:
└─ 5000 - Cost of Goods Sold (COGS)
```

## 🎯 API Response Examples

### Create Sales Order Response
```json
{
  "salesOrder": {
    "id": "so_123",
    "soNumber": "SO-2025-0001",
    "customerId": "cust_123",
    "status": "DRAFT",
    "orderDate": "2025-12-07T00:00:00Z",
    "subtotal": 1250.00,
    "taxAmount": 125.00,
    "total": 1375.00,
    "items": [
      {
        "id": "item_1",
        "productId": "prod_123",
        "description": "Product A",
        "quantity": 10,
        "unitPrice": 100.00,
        "deliveredQty": 0,
        "subtotal": 1000.00,
        "taxAmount": 100.00,
        "total": 1100.00,
        "taxes": [
          {
            "taxName": "VAT",
            "taxRate": 10.00,
            "taxAmount": 100.00
          }
        ]
      }
    ],
    "customer": {
      "id": "cust_123",
      "firstName": "John",
      "lastName": "Doe",
      "email": "john@example.com"
    }
  }
}
```

### Create Delivery Response
```json
{
  "delivery": {
    "id": "del_123",
    "deliveryNumber": "DEL-2025-0001",
    "salesOrderId": "so_123",
    "status": "PENDING",
    "deliveryDate": "2025-12-07T10:00:00Z",
    "trackingNumber": "1234567890",
    "carrier": "DHL",
    "items": [
      {
        "id": "delitem_1",
        "salesOrderItemId": "item_1",
        "quantity": 10
      }
    ],
    "inventoryTransactions": [
      {
        "id": "trans_1",
        "type": "SALES",
        "productId": "prod_123",
        "quantity": -10,
        "previousStock": 100,
        "newStock": 90
      }
    ]
  },
  "salesOrder": {
    "status": "DELIVERED",
    "deliveryDate": "2025-12-07T10:00:00Z"
  }
}
```

## 📝 Summary

The Sales Order system provides:
- ✅ Complete order-to-cash workflow
- ✅ Flexible delivery management (full or partial)
- ✅ Automatic inventory tracking
- ✅ Integrated accounting with journal entries
- ✅ Customer relationship management
- ✅ Product variant support
- ✅ Multi-tax calculations
- ✅ Complete audit trail

**Total Models:** 5 (SalesOrder, SalesOrderItem, SalesOrderItemTax, Delivery, DeliveryItem)  
**Total Relations:** 15+ connections to existing models  
**Status States:** 14 (8 for SO, 6 for Delivery)  

---

**Schema Status:** ✅ Validated & Ready  
**Documentation:** Complete  
**Last Updated:** 2025-12-07
