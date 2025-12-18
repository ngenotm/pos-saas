# POS Orders API Documentation

## Overview
The Orders API provides offline-first order creation and management for POS devices. It supports order creation with payment processing, inventory updates, order listing with sync support, order details retrieval, and order voiding with inventory restoration.

## Implementation Status
✅ **Completed** - Orders API with 4 endpoints

## Endpoints

### 1. POST /api/pos/v1/orders
Create a new order with payment processing and inventory updates.

**Authentication:** Employee authentication required (X-API-Key + X-Device-ID + X-Employee-Token)

**Request Body:**
```json
{
  "localId": "offline_order_12345",
  "customerId": "cust_123",
  "orderType": "WALK_IN",
  "items": [
    {
      "productId": "prod_123",
      "variantCombinationId": "var_789",
      "quantity": 2,
      "unitType": "piece",
      "price": 19.99,
      "tax": 1.60,
      "discount": 0,
      "subtotal": 39.98,
      "modifiers": [
        {
          "name": "Extra Cheese",
          "price": 1.50
        }
      ],
      "specialInstructions": "No onions",
      "batchNumber": "BATCH001",
      "notes": "Customer request"
    }
  ],
  "payments": [
    {
      "paymentMethodId": "pm_123",
      "amount": 45.00,
      "status": "COMPLETED",
      "transactionId": "txn_abc123",
      "reference": "Card ending 1234"
    }
  ],
  "subtotal": 39.98,
  "tax": 3.20,
  "discount": 0,
  "tip": 5.00,
  "total": 48.18,
  "tableNumber": "T5",
  "guestCount": 2,
  "deliveryAddress": "123 Main St",
  "deliveryFee": 5.00,
  "notes": "Customer birthday",
  "appliedCouponCode": "SAVE10",
  "appliedGiftCardNumber": "GC123456"
}
```

**Required Fields:**
- `localId` - Unique identifier for offline sync tracking
- `items[]` - Array of order items (at least one)
- `payments[]` - Array of payments (at least one)
- `subtotal`, `tax`, `total` - Order totals

**Response:**
```json
{
  "success": true,
  "order": {
    "id": "ord_123",
    "localId": "offline_order_12345",
    "orderNumber": "ORD-STORE1-000123",
    "orderType": "WALK_IN",
    "status": "COMPLETED",
    "paymentStatus": "COMPLETED",
    "fulfillmentStatus": "COMPLETED",
    "customer": {
      "id": "cust_123",
      "firstName": "John",
      "lastName": "Doe",
      "email": "john@example.com",
      "phone": "+1234567890"
    },
    "employee": {
      "id": "emp_456",
      "firstName": "Jane",
      "lastName": "Smith"
    },
    "tableNumber": "T5",
    "guestCount": 2,
    "deliveryAddress": "123 Main St",
    "deliveryFee": 5.00,
    "items": [
      {
        "id": "item_789",
        "product": {
          "id": "prod_123",
          "name": "T-Shirt",
          "sku": "TSH-001",
          "image": "https://cdn.example.com/tshirt.jpg"
        },
        "variantCombination": {
          "id": "var_789",
          "sku": "TSH-001-L-R",
          "barcode": "1234567890130"
        },
        "quantity": 2,
        "unitType": "piece",
        "price": 19.99,
        "tax": 1.60,
        "discount": 0,
        "subtotal": 39.98,
        "modifiers": [
          {
            "name": "Extra Cheese",
            "price": 1.50
          }
        ],
        "specialInstructions": "No onions",
        "notes": "Customer request"
      }
    ],
    "payments": [
      {
        "id": "pay_101",
        "amount": 45.00,
        "paymentMethod": {
          "id": "pm_123",
          "name": "Credit Card"
        },
        "paymentStatus": "COMPLETED",
        "transactionId": "txn_abc123",
        "reference": "Card ending 1234",
        "createdAt": "2024-01-15T12:30:00Z"
      }
    ],
    "subtotal": 39.98,
    "tax": 3.20,
    "discount": 0,
    "tip": 5.00,
    "total": 48.18,
    "notes": "Customer birthday",
    "createdAt": "2024-01-15T12:30:00Z",
    "updatedAt": "2024-01-15T12:30:00Z"
  },
  "serverTime": "2024-01-15T12:30:00Z"
}
```

**Error Responses:**
- `400 LOCAL_ID_REQUIRED` - localId is required for offline sync
- `400 ITEMS_REQUIRED` - Order must have at least one item
- `400 PAYMENTS_REQUIRED` - Order must have at least one payment
- `409 DUPLICATE_ORDER` - Order with this localId already exists
- `401 INVALID_SESSION_TOKEN` - Invalid or expired employee session
- `500 ORDER_CREATION_FAILED` - Server error

**Features:**
- ✅ Offline-first with localId tracking
- ✅ Automatic order number generation (ORD-{storeId}-{count})
- ✅ Multiple payment methods support
- ✅ Inventory deduction (products and variants)
- ✅ Inventory transaction logging
- ✅ Product modifiers support (JSON)
- ✅ Special instructions per item
- ✅ Batch/serial number tracking
- ✅ Multiple order types (WALK_IN, DINE_IN, TAKEAWAY, DELIVERY)
- ✅ Table service support (tableNumber, guestCount)
- ✅ Delivery support (address, fee)
- ✅ Coupon/gift card tracking
- ✅ Duplicate detection

---

### 2. GET /api/pos/v1/orders
List orders with filtering and offline sync support.

**Authentication:** Employee authentication required (X-API-Key + X-Device-ID + X-Employee-Token)

**Query Parameters:**
- `lastSync` (optional): ISO 8601 timestamp for incremental sync
- `status` (optional): Filter by order status (PENDING, PROCESSING, COMPLETED, CANCELLED, REFUNDED)
- `paymentStatus` (optional): Filter by payment status (PENDING, COMPLETED, FAILED, REFUNDED)
- `orderType` (optional): Filter by order type (WALK_IN, DINE_IN, TAKEAWAY, DELIVERY, RESERVATION, WHOLESALE)
- `limit` (optional): Number of results per page (default: 50, max: 200)
- `offset` (optional): Pagination offset (default: 0)
- `includeItems` (optional): Include order items (default: true)

**Request Example:**
```http
GET /api/pos/v1/orders?status=COMPLETED&limit=20&lastSync=2024-01-15T10:00:00Z
X-API-Key: pos_live_abc123...
X-Device-ID: device-789
X-Employee-Token: session_token_xyz...
```

**Response:**
```json
{
  "success": true,
  "orders": [
    {
      "id": "ord_123",
      "orderNumber": "ORD-STORE1-000123",
      "orderType": "WALK_IN",
      "status": "COMPLETED",
      "paymentStatus": "COMPLETED",
      "fulfillmentStatus": "COMPLETED",
      "customer": {
        "id": "cust_123",
        "firstName": "John",
        "lastName": "Doe",
        "email": "john@example.com",
        "phone": "+1234567890"
      },
      "employee": {
        "id": "emp_456",
        "firstName": "Jane",
        "lastName": "Smith"
      },
      "tableNumber": null,
      "guestCount": null,
      "deliveryAddress": null,
      "deliveryFee": 0,
      "items": [
        {
          "id": "item_789",
          "product": {
            "id": "prod_123",
            "name": "T-Shirt",
            "sku": "TSH-001",
            "image": "https://cdn.example.com/tshirt.jpg"
          },
          "quantity": 2,
          "unitType": "piece",
          "price": 19.99,
          "tax": 1.60,
          "discount": 0,
          "subtotal": 39.98,
          "modifiers": null,
          "specialInstructions": null
        }
      ],
      "payments": [
        {
          "id": "pay_101",
          "amount": 45.00,
          "paymentMethod": {
            "id": "pm_123",
            "name": "Credit Card"
          },
          "paymentStatus": "COMPLETED",
          "createdAt": "2024-01-15T12:30:00Z"
        }
      ],
      "subtotal": 39.98,
      "tax": 3.20,
      "discount": 0,
      "tip": 5.00,
      "total": 48.18,
      "notes": null,
      "isSuspended": false,
      "isRefund": false,
      "createdAt": "2024-01-15T12:30:00Z",
      "updatedAt": "2024-01-15T12:30:00Z"
    }
  ],
  "pagination": {
    "limit": 20,
    "offset": 0,
    "total": 150,
    "hasMore": true
  },
  "sync": {
    "syncToken": "sync_orders_store-456_1736944800000",
    "lastSync": "2024-01-15T10:00:00Z",
    "serverTime": "2024-01-15T12:00:00Z",
    "isIncremental": true
  }
}
```

**Error Responses:**
- `400 INVALID_LAST_SYNC` - Invalid lastSync timestamp format
- `401 INVALID_SESSION_TOKEN` - Invalid or expired employee session
- `500 ORDERS_FETCH_FAILED` - Server error

**Features:**
- ✅ Incremental sync (only updated orders)
- ✅ Filter by status, payment status, order type
- ✅ Pagination support
- ✅ Optional item inclusion
- ✅ Sync token tracking
- ✅ Store-specific orders only

---

### 3. GET /api/pos/v1/orders/[id]
Get detailed information about a specific order.

**Authentication:** Employee authentication required (X-API-Key + X-Device-ID + X-Employee-Token)

**URL Parameters:**
- `id`: Order ID

**Request Example:**
```http
GET /api/pos/v1/orders/ord_123
X-API-Key: pos_live_abc123...
X-Device-ID: device-789
X-Employee-Token: session_token_xyz...
```

**Response:**
```json
{
  "success": true,
  "order": {
    "id": "ord_123",
    "orderNumber": "ORD-STORE1-000123",
    "orderType": "DINE_IN",
    "status": "COMPLETED",
    "paymentStatus": "COMPLETED",
    "fulfillmentStatus": "COMPLETED",
    "customer": {
      "id": "cust_123",
      "firstName": "John",
      "lastName": "Doe",
      "email": "john@example.com",
      "phone": "+1234567890",
      "address": "123 Main St",
      "city": "New York",
      "state": "NY",
      "zipCode": "10001"
    },
    "employee": {
      "id": "emp_456",
      "firstName": "Jane",
      "lastName": "Smith",
      "role": "Cashier"
    },
    "posDevice": {
      "id": "device-789",
      "deviceName": "Register 1",
      "deviceCode": "POS-STORE1-001"
    },
    "tableNumber": "T5",
    "guestCount": 2,
    "deliveryAddress": null,
    "deliveryFee": 0,
    "items": [
      {
        "id": "item_789",
        "product": {
          "id": "prod_123",
          "name": "Burger",
          "description": "Deluxe burger with fries",
          "sku": "FOOD-001",
          "barcode": "1234567890123",
          "image": "https://cdn.example.com/burger.jpg"
        },
        "variantCombination": null,
        "quantity": 1,
        "unitType": "piece",
        "price": 12.99,
        "tax": 1.04,
        "discount": 0,
        "subtotal": 12.99,
        "refundedQty": 0,
        "modifiers": [
          {
            "name": "Extra Cheese",
            "price": 1.50
          }
        ],
        "specialInstructions": "Medium rare",
        "batchNumber": null,
        "serialNumber": null,
        "notes": null,
        "createdAt": "2024-01-15T12:30:00Z"
      }
    ],
    "payments": [
      {
        "id": "pay_101",
        "amount": 15.00,
        "paymentMethod": {
          "id": "pm_123",
          "name": "Credit Card"
        },
        "paymentStatus": "COMPLETED",
        "transactionId": "txn_abc123",
        "reference": "Visa ending 1234",
        "notes": null,
        "createdAt": "2024-01-15T12:30:00Z"
      }
    ],
    "subtotal": 12.99,
    "tax": 1.04,
    "discount": 0,
    "tip": 2.00,
    "total": 16.03,
    "notes": "Customer requested extra napkins",
    "isSuspended": false,
    "suspendedAt": null,
    "suspendedBy": null,
    "isRefund": false,
    "originalOrderId": null,
    "appliedCouponCode": null,
    "appliedGiftCardNumber": null,
    "createdBy": "emp_456",
    "createdAt": "2024-01-15T12:30:00Z",
    "updatedAt": "2024-01-15T12:30:00Z"
  },
  "serverTime": "2024-01-15T12:35:00Z"
}
```

**Error Responses:**
- `400 ORDER_ID_REQUIRED` - Order ID is required
- `404 ORDER_NOT_FOUND` - Order not found or not in this store
- `401 INVALID_SESSION_TOKEN` - Invalid or expired employee session
- `500 ORDER_FETCH_FAILED` - Server error

**Features:**
- ✅ Complete order details
- ✅ Customer full information
- ✅ Employee details
- ✅ POS device information
- ✅ Item details with refund tracking
- ✅ Payment details
- ✅ Suspend/hold information
- ✅ Refund tracking

---

### 4. POST /api/pos/v1/orders/[id]/void
Void/cancel an order and restore inventory.

**Authentication:** Employee authentication required with void permission (X-API-Key + X-Device-ID + X-Employee-Token)
**Permission Required:** `canVoidOrders = true`

**URL Parameters:**
- `id`: Order ID

**Request Body:**
```json
{
  "reason": "Customer changed mind"
}
```

**Request Example:**
```http
POST /api/pos/v1/orders/ord_123/void
X-API-Key: pos_live_abc123...
X-Device-ID: device-789
X-Employee-Token: session_token_xyz...
Content-Type: application/json

{
  "reason": "Order placed by mistake"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Order voided successfully",
  "order": {
    "id": "ord_123",
    "orderNumber": "ORD-STORE1-000123",
    "status": "CANCELLED",
    "paymentStatus": "REFUNDED",
    "voidReason": "Order placed by mistake",
    "voidedBy": "emp_456",
    "voidedAt": "2024-01-15T13:00:00Z"
  },
  "serverTime": "2024-01-15T13:00:00Z"
}
```

**Error Responses:**
- `400 ORDER_ID_REQUIRED` - Order ID is required
- `400 REASON_REQUIRED` - Void reason is required
- `400 ORDER_ALREADY_VOIDED` - Order is already cancelled or refunded
- `403 PERMISSION_DENIED` - Employee does not have void permission
- `404 ORDER_NOT_FOUND` - Order not found
- `401 INVALID_SESSION_TOKEN` - Invalid or expired employee session
- `500 ORDER_VOID_FAILED` - Server error

**Features:**
- ✅ Manager permission check
- ✅ Inventory restoration (products and variants)
- ✅ Inventory transaction logging
- ✅ Payment status update to REFUNDED
- ✅ Reason tracking in order notes
- ✅ Prevent double void
- ✅ Respects refunded quantity (only restores unrefunded items)

---

## Order Types

```typescript
enum OrderType {
  WALK_IN      // Walk-in customer sale
  TAKEAWAY     // Takeaway/pickup order
  DELIVERY     // Delivery order
  DINE_IN      // Dine-in (table service)
  RESERVATION  // Service appointment/reservation
  WHOLESALE    // Wholesale/B2B order
}
```

---

## Order Status

```typescript
enum OrderStatus {
  PENDING      // Order created, awaiting processing
  PROCESSING   // Order is being prepared
  COMPLETED    // Order completed
  CANCELLED    // Order cancelled/voided
  REFUNDED     // Order refunded
}
```

---

## Payment Status

```typescript
enum PaymentStatus {
  PENDING      // Payment not yet received
  COMPLETED    // Payment completed
  FAILED       // Payment failed
  REFUNDED     // Payment refunded
}
```

---

## Fulfillment Status

```typescript
enum FulfillmentStatus {
  PENDING      // Not yet started
  PROCESSING   // Being prepared
  READY        // Ready for pickup/delivery
  COMPLETED    // Fulfilled
  CANCELLED    // Cancelled
}
```

---

## Offline-First Architecture

### Local ID Tracking
Each order created offline must include a `localId` for sync tracking:

```json
{
  "localId": "offline_order_${deviceId}_${timestamp}_${random}",
  "items": [...],
  "payments": [...]
}
```

### Conflict Detection
- Server checks for duplicate `localId`
- Returns `409 DUPLICATE_ORDER` if found
- POS can then use the existing `orderId` for sync

### Sync Strategy
1. **Create orders offline** with unique `localId`
2. **Upload to server** when online
3. **Server returns** server-side `id`
4. **POS maps** `localId` → `id` in local database
5. **Incremental sync** using `lastSync` parameter

---

## Inventory Management

### Automatic Deduction
When an order is created:
1. For each item with `trackInventory = true`:
   - **Variant:** Decrement `ProductVariantCombination.stock`
   - **Product:** Decrement `Inventory.quantity` for store
2. Create `InventoryTransaction` record (type: OUT)

### Void Order Restoration
When an order is voided:
1. Calculate quantity to restore: `quantity - refundedQty`
2. For each item:
   - **Variant:** Increment `ProductVariantCombination.stock`
   - **Product:** Increment `Inventory.quantity` for store
3. Create `InventoryTransaction` record (type: IN)

---

## Payment Processing

### Multiple Payments
Orders can have multiple payments:
```json
{
  "payments": [
    {
      "paymentMethodId": "pm_cash",
      "amount": 20.00
    },
    {
      "paymentMethodId": "pm_card",
      "amount": 30.00
    }
  ]
}
```

### Payment Status Calculation
- `COMPLETED`: Total payments >= order total
- `PENDING`: Total payments < order total

---

## Testing Examples

### Using cURL (PowerShell)

**Create Order:**
```powershell
$body = @{
  localId = "offline_order_12345"
  items = @(
    @{
      productId = "prod_123"
      quantity = 2
      price = 19.99
      tax = 1.60
      subtotal = 39.98
    }
  )
  payments = @(
    @{
      paymentMethodId = "pm_123"
      amount = 45.00
    }
  )
  subtotal = 39.98
  tax = 3.20
  total = 43.18
} | ConvertTo-Json -Depth 10

curl -X POST "http://localhost:3000/api/pos/v1/orders" `
  -H "X-API-Key: pos_live_abc123..." `
  -H "X-Device-ID: device-789" `
  -H "X-Employee-Token: session_token_xyz..." `
  -H "Content-Type: application/json" `
  -d $body
```

**List Orders:**
```powershell
curl -X GET "http://localhost:3000/api/pos/v1/orders?status=COMPLETED&limit=20" `
  -H "X-API-Key: pos_live_abc123..." `
  -H "X-Device-ID: device-789" `
  -H "X-Employee-Token: session_token_xyz..."
```

**Get Order Details:**
```powershell
curl -X GET "http://localhost:3000/api/pos/v1/orders/ord_123" `
  -H "X-API-Key: pos_live_abc123..." `
  -H "X-Device-ID: device-789" `
  -H "X-Employee-Token: session_token_xyz..."
```

**Void Order:**
```powershell
$body = @{
  reason = "Customer changed mind"
} | ConvertTo-Json

curl -X POST "http://localhost:3000/api/pos/v1/orders/ord_123/void" `
  -H "X-API-Key: pos_live_abc123..." `
  -H "X-Device-ID: device-789" `
  -H "X-Employee-Token: session_token_xyz..." `
  -H "Content-Type: application/json" `
  -d $body
```

---

## Next Steps

The following API endpoints still need to be implemented:

1. **Sync API** (Priority: HIGH)
   - POST /api/pos/v1/sync/upload - Batch upload operations
   - GET /api/pos/v1/sync/download - Batch download updates
   - GET /api/pos/v1/sync/status - Check sync status

2. **Cash Drawer API** (Priority: MEDIUM)
   - POST /api/pos/v1/cash-drawer/open - Open drawer session
   - POST /api/pos/v1/cash-drawer/close - Close drawer session
   - POST /api/pos/v1/cash-drawer/actions - Record cash in/out
   - GET /api/pos/v1/cash-drawer/status - Get drawer status
   - GET /api/pos/v1/cash-drawer/history - Get drawer history

3. **Reports API** (Priority: LOW)
   - GET /api/pos/v1/reports/eod - End of day report
   - GET /api/pos/v1/reports/sales - Sales summary
   - GET /api/pos/v1/reports/products - Product performance

---

## Changelog

### Version 1.0 (2024-01-15)
- ✅ Initial implementation
- ✅ POST /api/pos/v1/orders - Create order
- ✅ GET /api/pos/v1/orders - List orders
- ✅ GET /api/pos/v1/orders/[id] - Get order details
- ✅ POST /api/pos/v1/orders/[id]/void - Void order
- ✅ Offline-first with localId tracking
- ✅ Inventory management (deduction and restoration)
- ✅ Multiple payment methods
- ✅ Order type support (6 types)
- ✅ Manager permission for void
- ✅ Incremental sync support
