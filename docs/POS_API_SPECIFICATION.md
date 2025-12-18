# POS API Specification - High Priority Endpoints

## Authentication

All endpoints require authentication via session token:
```
Authorization: Bearer {session_token}
X-Tenant-ID: {tenant_id}
```

## 1. Barcode Scanning

### Search Product by Barcode
Search for products using barcode scanner.

```http
GET /api/tenant/products/search/barcode?code={barcode}
```

**Query Parameters:**
- `code` (required): Barcode to search for

**Response: 200 OK**
```json
{
  "product": {
    "id": "prod-123",
    "name": "Product Name",
    "sku": "SKU-001",
    "barcode": "1234567890",
    "price": 19.99,
    "stock": 100,
    "category": {
      "id": "cat-456",
      "name": "Category Name"
    },
    "images": ["url1", "url2"],
    "variants": [
      {
        "id": "var-789",
        "sku": "SKU-001-S",
        "barcode": "1234567891",
        "price": 19.99,
        "stock": 50,
        "options": [
          { "dimension": "Size", "value": "Small" }
        ]
      }
    ]
  }
}
```

**Response: 404 Not Found**
```json
{
  "error": "Product not found",
  "barcode": "1234567890"
}
```

---

## 2. Cart Management (Suspend/Resume)

### Suspend Order
Put an order on hold to serve another customer.

```http
POST /api/tenant/orders/{orderId}/suspend
```

**Request Body:**
```json
{
  "suspendedBy": "emp-123",
  "notes": "Customer stepped away"
}
```

**Response: 200 OK**
```json
{
  "id": "order-456",
  "orderNumber": "ORD-2024-001",
  "isSuspended": true,
  "suspendedAt": "2024-01-15T10:30:00Z",
  "suspendedBy": "emp-123"
}
```

### Resume Order
Resume a suspended order.

```http
POST /api/tenant/orders/{orderId}/resume
```

**Response: 200 OK**
```json
{
  "id": "order-456",
  "orderNumber": "ORD-2024-001",
  "isSuspended": false,
  "suspendedAt": null,
  "suspendedBy": null
}
```

### List Suspended Orders
Get all suspended orders for the current shift.

```http
GET /api/tenant/orders/suspended?storeId={storeId}&posDeviceId={posDeviceId}
```

**Query Parameters:**
- `storeId` (optional): Filter by store
- `posDeviceId` (optional): Filter by POS device
- `employeeId` (optional): Filter by employee

**Response: 200 OK**
```json
{
  "orders": [
    {
      "id": "order-456",
      "orderNumber": "ORD-2024-001",
      "isSuspended": true,
      "suspendedAt": "2024-01-15T10:30:00Z",
      "suspendedBy": "emp-123",
      "total": 45.99,
      "customer": {
        "id": "cust-789",
        "firstName": "John",
        "lastName": "Doe"
      },
      "items": [
        {
          "id": "item-001",
          "product": {
            "name": "Product 1"
          },
          "quantity": 2,
          "price": 19.99
        }
      ]
    }
  ]
}
```

---

## 3. Enhanced Order Creation

### Create Order with Order Type
Create orders with specific types and additional metadata.

```http
POST /api/tenant/orders
```

**Request Body - Walk-In:**
```json
{
  "tenantId": "tenant-123",
  "storeId": "store-456",
  "customerId": "customer-789",
  "employeeId": "emp-001",
  "posDeviceId": "pos-001",
  "orderType": "WALK_IN",
  "items": [
    {
      "productId": "prod-123",
      "variantCombinationId": "var-456",
      "quantity": 2,
      "unitType": "piece",
      "price": 19.99,
      "tax": 2.00,
      "discount": 0,
      "modifiers": null,
      "specialInstructions": null
    }
  ],
  "subtotal": 39.98,
  "tax": 4.00,
  "discount": 0,
  "tip": 0,
  "total": 43.98,
  "paymentMethod": "pm-cash",
  "notes": "Quick sale"
}
```

**Request Body - Dine-In:**
```json
{
  "orderType": "DINE_IN",
  "tableNumber": "T-05",
  "guestCount": 4,
  "items": [
    {
      "productId": "prod-burger",
      "quantity": 2,
      "modifiers": "[{\"name\":\"Extra Cheese\",\"price\":1.50},{\"name\":\"No Onions\",\"price\":0}]",
      "specialInstructions": "Well done"
    },
    {
      "productId": "prod-fries",
      "quantity": 2
    }
  ],
  ...
}
```

**Request Body - Delivery:**
```json
{
  "orderType": "DELIVERY",
  "deliveryAddress": "123 Main St, Apt 4B, Jakarta",
  "deliveryFee": 15000,
  "items": [...],
  ...
}
```

**Request Body - Wholesale:**
```json
{
  "orderType": "WHOLESALE",
  "customerId": "customer-corporate-123",
  "items": [
    {
      "productId": "prod-123",
      "quantity": 100,
      "unitType": "carton",
      "price": 150.00
    }
  ],
  ...
}
```

**Response: 201 Created**
```json
{
  "id": "order-new-001",
  "orderNumber": "ORD-2024-0042",
  "orderType": "DINE_IN",
  "tableNumber": "T-05",
  "guestCount": 4,
  "status": "PENDING",
  "paymentStatus": "COMPLETED",
  "fulfillmentStatus": "PENDING",
  "subtotal": 45.00,
  "tax": 4.50,
  "total": 49.50,
  "customer": {...},
  "items": [...],
  "payments": [...],
  "createdAt": "2024-01-15T12:00:00Z"
}
```

---

## 4. Cash Drawer Management

### Open Cash Drawer Session
Open a new shift with starting float.

```http
POST /api/tenant/cash-drawer-sessions
```

**Request Body:**
```json
{
  "storeId": "store-456",
  "posDeviceId": "pos-001",
  "employeeId": "emp-123",
  "openingFloat": 200.00,
  "notes": "Morning shift"
}
```

**Response: 201 Created**
```json
{
  "id": "cds-789",
  "sessionNumber": "CDS-2024-001",
  "storeId": "store-456",
  "posDeviceId": "pos-001",
  "employeeId": "emp-123",
  "openingFloat": 200.00,
  "closingFloat": null,
  "expectedFloat": 200.00,
  "totalCashSales": 0,
  "totalCardSales": 0,
  "totalOtherSales": 0,
  "totalCashIn": 0,
  "totalCashOut": 0,
  "totalRefunds": 0,
  "cashVariance": null,
  "isOpen": true,
  "openedAt": "2024-01-15T09:00:00Z",
  "closedAt": null
}
```

### Record Cash Drawer Action
Record cash movements (cash in, cash out, payouts).

```http
POST /api/tenant/cash-drawer-sessions/{sessionId}/actions
```

**Request Body - Cash In:**
```json
{
  "actionType": "CASH_IN",
  "amount": 50.00,
  "reason": "Additional float needed",
  "notes": "Peak hour",
  "performedBy": "emp-123"
}
```

**Request Body - Cash Out:**
```json
{
  "actionType": "CASH_OUT",
  "amount": 100.00,
  "reason": "Bank deposit",
  "performedBy": "emp-123"
}
```

**Request Body - Payout:**
```json
{
  "actionType": "PAYOUT",
  "amount": 25.00,
  "reason": "Petty cash - office supplies",
  "performedBy": "emp-123"
}
```

**Response: 201 Created**
```json
{
  "id": "cda-001",
  "cashDrawerSessionId": "cds-789",
  "actionType": "CASH_IN",
  "amount": 50.00,
  "reason": "Additional float needed",
  "notes": "Peak hour",
  "performedBy": "emp-123",
  "createdAt": "2024-01-15T12:00:00Z"
}
```

### Close Cash Drawer Session
Close the shift and record final counts.

```http
PUT /api/tenant/cash-drawer-sessions/{sessionId}/close
```

**Request Body:**
```json
{
  "closingFloat": 1250.00,
  "notes": "All counted and verified"
}
```

**Response: 200 OK**
```json
{
  "id": "cds-789",
  "sessionNumber": "CDS-2024-001",
  "openingFloat": 200.00,
  "closingFloat": 1250.00,
  "expectedFloat": 1245.00,
  "cashVariance": 5.00,
  "totalCashSales": 1095.00,
  "totalCardSales": 543.00,
  "totalOtherSales": 102.00,
  "totalCashIn": 50.00,
  "totalCashOut": 100.00,
  "totalRefunds": 0,
  "isOpen": false,
  "openedAt": "2024-01-15T09:00:00Z",
  "closedAt": "2024-01-15T21:00:00Z"
}
```

### Get Cash Drawer Summary
Get current shift summary.

```http
GET /api/tenant/cash-drawer-sessions/{sessionId}/summary
```

**Response: 200 OK**
```json
{
  "session": {
    "id": "cds-789",
    "sessionNumber": "CDS-2024-001",
    "openingFloat": 200.00,
    "currentCash": 1245.00,
    "expectedCash": 1245.00,
    "isOpen": true
  },
  "summary": {
    "totalOrders": 48,
    "totalCashSales": 1095.00,
    "totalCardSales": 543.00,
    "totalOtherSales": 102.00,
    "totalSales": 1740.00,
    "averageOrderValue": 36.25
  },
  "actions": [
    {
      "actionType": "OPEN_SHIFT",
      "amount": 200.00,
      "createdAt": "2024-01-15T09:00:00Z"
    },
    {
      "actionType": "CASH_IN",
      "amount": 50.00,
      "reason": "Additional float",
      "createdAt": "2024-01-15T12:00:00Z"
    }
  ]
}
```

---

## 5. Split Payments

### Add Payment to Order
Add a payment to an existing order (supports split payments).

```http
POST /api/tenant/orders/{orderId}/payments
```

**Request Body - First Payment:**
```json
{
  "tenantId": "tenant-123",
  "amount": 50.00,
  "paymentMethodId": "pm-cash",
  "transactionId": null,
  "reference": null,
  "notes": "Partial payment - cash"
}
```

**Request Body - Second Payment:**
```json
{
  "tenantId": "tenant-123",
  "amount": 49.50,
  "paymentMethodId": "pm-card",
  "transactionId": "txn-stripe-xyz",
  "reference": "CARD-XXXX-1234",
  "notes": "Partial payment - card"
}
```

**Response: 201 Created**
```json
{
  "payment": {
    "id": "pay-002",
    "orderId": "order-123",
    "amount": 49.50,
    "paymentMethodId": "pm-card",
    "paymentStatus": "COMPLETED",
    "transactionId": "txn-stripe-xyz",
    "createdAt": "2024-01-15T12:05:00Z"
  },
  "order": {
    "id": "order-123",
    "total": 99.50,
    "paymentStatus": "COMPLETED",
    "payments": [
      {
        "id": "pay-001",
        "amount": 50.00,
        "paymentMethod": { "name": "Cash" }
      },
      {
        "id": "pay-002",
        "amount": 49.50,
        "paymentMethod": { "name": "Credit Card" }
      }
    ]
  },
  "totalPaid": 99.50,
  "balance": 0.00
}
```

**Error - Overpayment: 400 Bad Request**
```json
{
  "error": "Payment amount exceeds remaining balance of $10.00",
  "remainingBalance": 10.00,
  "totalPaid": 89.50,
  "orderTotal": 99.50
}
```

---

## 6. Receipt Generation

### Generate Receipt
Generate a receipt for an order.

```http
POST /api/tenant/orders/{orderId}/receipt
```

**Request Body:**
```json
{
  "templateId": "receipt-template-default",
  "format": "html" // or "json", "thermal"
}
```

**Response: 200 OK (HTML format)**
```json
{
  "receiptHtml": "<html>...</html>",
  "orderNumber": "ORD-2024-001",
  "receiptNumber": "REC-2024-001",
  "generatedAt": "2024-01-15T12:10:00Z"
}
```

**Response: 200 OK (Thermal format - ESC/POS)**
```json
{
  "receiptData": "base64-encoded-escpos-commands",
  "orderNumber": "ORD-2024-001",
  "receiptNumber": "REC-2024-001"
}
```

### Email Receipt
Send receipt via email.

```http
POST /api/tenant/orders/{orderId}/receipt/email
```

**Request Body:**
```json
{
  "email": "customer@example.com",
  "templateId": "receipt-template-default"
}
```

**Response: 200 OK**
```json
{
  "success": true,
  "message": "Receipt sent to customer@example.com",
  "messageId": "email-msg-123"
}
```

### SMS Receipt
Send receipt via SMS.

```http
POST /api/tenant/orders/{orderId}/receipt/sms
```

**Request Body:**
```json
{
  "phone": "+628123456789"
}
```

**Response: 200 OK**
```json
{
  "success": true,
  "message": "Receipt sent to +628123456789",
  "messageId": "sms-msg-456"
}
```

---

## 7. Refunds

### Create Refund
Process a refund for an order.

```http
POST /api/tenant/refunds
```

**Request Body:**
```json
{
  "originalOrderId": "order-123",
  "customerId": "customer-456",
  "employeeId": "emp-789",
  "storeId": "store-001",
  "reason": "CUSTOMER_REQUEST",
  "reasonNotes": "Customer changed mind",
  "restockItems": true,
  "items": [
    {
      "productId": "prod-123",
      "variantCombinationId": "var-456",
      "quantity": 1,
      "price": 19.99,
      "tax": 2.00,
      "subtotal": 21.99
    }
  ],
  "subtotal": 19.99,
  "tax": 2.00,
  "total": 21.99
}
```

**Response: 201 Created**
```json
{
  "id": "refund-001",
  "refundNumber": "REF-2024-001",
  "originalOrderId": "order-123",
  "status": "PENDING",
  "paymentStatus": "PENDING",
  "reason": "CUSTOMER_REQUEST",
  "reasonNotes": "Customer changed mind",
  "restockItems": true,
  "restocked": false,
  "subtotal": 19.99,
  "tax": 2.00,
  "total": 21.99,
  "items": [...],
  "createdAt": "2024-01-15T13:00:00Z"
}
```

### Authorize Refund
Manager authorization for refunds.

```http
POST /api/tenant/refunds/{refundId}/authorize
```

**Request Body:**
```json
{
  "authorizedBy": "manager-123",
  "notes": "Approved - valid reason"
}
```

**Response: 200 OK**
```json
{
  "id": "refund-001",
  "status": "COMPLETED",
  "authorizedBy": "manager-123",
  "authorizedAt": "2024-01-15T13:05:00Z"
}
```

### Process Refund Payment
Issue refund payment to customer.

```http
POST /api/tenant/refunds/{refundId}/payments
```

**Request Body:**
```json
{
  "amount": 21.99,
  "paymentMethodId": "pm-cash",
  "transactionId": null,
  "reference": null,
  "notes": "Refunded to cash"
}
```

**Response: 201 Created**
```json
{
  "payment": {
    "id": "refund-pay-001",
    "refundId": "refund-001",
    "amount": 21.99,
    "paymentMethodId": "pm-cash",
    "paymentStatus": "COMPLETED"
  },
  "refund": {
    "id": "refund-001",
    "paymentStatus": "COMPLETED",
    "restocked": true
  }
}
```

---

## 8. Reports

### Day Close Report
Generate end-of-day report.

```http
GET /api/tenant/reports/day-close?storeId={storeId}&date={date}
```

**Query Parameters:**
- `storeId` (required): Store ID
- `date` (optional): Date in YYYY-MM-DD format (defaults to today)

**Response: 200 OK**
```json
{
  "store": {
    "id": "store-001",
    "name": "Main Store"
  },
  "date": "2024-01-15",
  "summary": {
    "totalOrders": 125,
    "totalSales": 4567.89,
    "totalTax": 456.79,
    "totalDiscount": 123.45,
    "totalRefunds": 45.00,
    "netSales": 4522.89
  },
  "paymentBreakdown": {
    "cash": 2345.00,
    "card": 1890.89,
    "other": 332.00
  },
  "orderTypeBreakdown": {
    "WALK_IN": 89,
    "TAKEAWAY": 20,
    "DELIVERY": 10,
    "DINE_IN": 6
  },
  "topProducts": [
    {
      "productId": "prod-123",
      "name": "Product 1",
      "quantity": 45,
      "sales": 899.55
    }
  ],
  "hourlyBreakdown": [
    {
      "hour": "09:00",
      "orders": 5,
      "sales": 234.56
    }
  ]
}
```

### Z-Report
Cash reconciliation report.

```http
GET /api/tenant/reports/z-report?sessionId={sessionId}
```

**Query Parameters:**
- `sessionId` (required): Cash drawer session ID

**Response: 200 OK**
```json
{
  "session": {
    "sessionNumber": "CDS-2024-001",
    "openedAt": "2024-01-15T09:00:00Z",
    "closedAt": "2024-01-15T21:00:00Z",
    "employee": {
      "name": "John Cashier"
    }
  },
  "cashSummary": {
    "openingFloat": 200.00,
    "totalCashSales": 1095.00,
    "cashIn": 50.00,
    "cashOut": 100.00,
    "cashRefunds": 0,
    "expectedClosing": 1245.00,
    "actualClosing": 1250.00,
    "variance": 5.00
  },
  "salesSummary": {
    "totalOrders": 48,
    "totalSales": 1740.00,
    "cashSales": 1095.00,
    "cardSales": 543.00,
    "otherSales": 102.00,
    "refunds": 0,
    "discounts": 45.00,
    "netSales": 1695.00
  },
  "denominationCount": {
    "bills": {
      "100000": 5,
      "50000": 10,
      "20000": 15
    },
    "coins": {
      "1000": 20,
      "500": 10
    }
  }
}
```

---

## Error Responses

### Common Error Codes

**400 Bad Request**
```json
{
  "error": "Validation error",
  "details": {
    "field": "amount",
    "message": "Amount must be greater than 0"
  }
}
```

**401 Unauthorized**
```json
{
  "error": "Unauthorized",
  "message": "Invalid or expired session token"
}
```

**403 Forbidden**
```json
{
  "error": "Forbidden",
  "message": "You don't have permission to perform this action",
  "requiredPermission": "REFUND_AUTHORIZATION"
}
```

**404 Not Found**
```json
{
  "error": "Not found",
  "message": "Order not found",
  "resourceId": "order-123"
}
```

**409 Conflict**
```json
{
  "error": "Conflict",
  "message": "Cash drawer session already open for this device",
  "existingSessionId": "cds-789"
}
```

**500 Internal Server Error**
```json
{
  "error": "Internal server error",
  "message": "An unexpected error occurred",
  "requestId": "req-abc123"
}
```

---

## Rate Limiting

All endpoints are subject to rate limiting:
- 100 requests per minute per user
- 1000 requests per minute per tenant

Rate limit headers:
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1640995200
```

---

## Pagination

List endpoints support pagination:
```http
GET /api/tenant/orders?page=1&limit=20
```

Response includes pagination metadata:
```json
{
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "totalPages": 8,
    "hasNext": true,
    "hasPrev": false
  }
}
```

---

## Webhooks

Configure webhooks to receive real-time notifications:

**Events:**
- `order.created`
- `order.completed`
- `order.cancelled`
- `payment.received`
- `refund.created`
- `cash_drawer.opened`
- `cash_drawer.closed`

**Webhook Payload:**
```json
{
  "event": "order.created",
  "timestamp": "2024-01-15T12:00:00Z",
  "tenantId": "tenant-123",
  "data": {
    "orderId": "order-456",
    "orderNumber": "ORD-2024-001"
  }
}
```
