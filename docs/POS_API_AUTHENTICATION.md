# POS API Authentication & Sync Guide

## Overview

The POS API provides secure endpoints for POS devices to synchronize master data and upload orders. Each POS device authenticates using a unique API key that is generated when the device is created in the system.

## Table of Contents

- [Authentication](#authentication)
- [API Endpoints](#api-endpoints)
  - [Master Data Sync](#1-master-data-sync)
  - [Upload Orders](#2-upload-orders)
  - [Download Orders](#3-download-orders)
  - [Heartbeat](#4-heartbeat)
- [Error Responses](#error-responses)
- [Security Best Practices](#security-best-practices)
- [Implementation Examples](#implementation-examples)

---

## Authentication

### API Key Format

- **Prefix**: `pos_`
- **Length**: 69 characters (pos_ + 64 hex characters)
- **Example**: `pos_a1b2c3d4e5f6789012345678901234567890abcdef1234567890abcdef123456`
- **Storage**: API keys are hashed (SHA-256) in the database for security

### How to Obtain API Key

1. Create a POS device in the dashboard at **Dashboard → POS Devices → Add Device**
2. The API key is generated automatically and displayed once
3. **Important**: Save the API key immediately - it cannot be retrieved later

### How to Include API Key in Requests

**Option 1: X-API-Key Header (Recommended)**
```http
GET /api/pos/v1/sync/master?tenantId=tenant_123
X-API-Key: pos_a1b2c3d4e5f6789012345678901234567890abcdef1234567890abcdef123456
```

**Option 2: Authorization Bearer Token**
```http
GET /api/pos/v1/sync/master?tenantId=tenant_123
Authorization: Bearer pos_a1b2c3d4e5f6789012345678901234567890abcdef1234567890abcdef123456
```

### Automatic Heartbeat

Every API call automatically updates the device's:
- `lastHeartbeatAt` - Timestamp of last activity
- `lastActiveAt` - Timestamp of last activity
- `isOnline` - Set to `true`

This helps track device status in real-time.

---

## API Endpoints

### Base URL

```
Production: https://your-domain.com
Development: http://localhost:3000
```

---

### 1. Master Data Sync

Download master data from server to POS device.

**Endpoint**: `GET /api/pos/v1/sync/master`

**Authentication**: Required (X-API-Key header)

**Query Parameters**:

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `tenantId` | string | Yes | Your tenant ID |
| `lastSyncAt` | string | No | ISO 8601 datetime for incremental sync |
| `include` | string | No | Comma-separated list of data types to sync |

**Data Types** (for `include` parameter):
- `products` - Products with variants and categories
- `categories` - Product categories
- `customers` - Customer list with loyalty data
- `employees` - Employees (filtered by device permissions)
- `stores` - Store information
- `taxes` - Tax configurations
- `paymentMethods` - Available payment methods

**Default**: If `include` is not specified, all data types are synced.

#### Examples

**Full sync (all data)**:
```bash
curl -X GET "https://your-domain.com/api/pos/v1/sync/master?tenantId=tenant_123" \
  -H "X-API-Key: pos_abc123..."
```

**Incremental sync (only changes since last sync)**:
```bash
curl -X GET "https://your-domain.com/api/pos/v1/sync/master?tenantId=tenant_123&lastSyncAt=2025-12-17T10:00:00.000Z" \
  -H "X-API-Key: pos_abc123..."
```

**Partial sync (specific data types)**:
```bash
curl -X GET "https://your-domain.com/api/pos/v1/sync/master?tenantId=tenant_123&include=products,categories" \
  -H "X-API-Key: pos_abc123..."
```

#### Response

**Success (200 OK)**:
```json
{
  "success": true,
  "data": {
    "syncTimestamp": "2025-12-17T10:30:00.000Z",
    "deviceId": "device_123",
    "deviceCode": "POS01",
    "storeId": "store_456",
    "products": [
      {
        "id": "prod_001",
        "name": "Espresso",
        "sku": "ESP-001",
        "price": 3.50,
        "cost": 0.50,
        "category": {
          "id": "cat_001",
          "name": "Beverages"
        },
        "variants": [
          {
            "id": "var_001",
            "name": "Large",
            "sku": "ESP-001-L",
            "price": 4.50,
            "isActive": true
          }
        ],
        "isActive": true,
        "stockQuantity": 100,
        "updatedAt": "2025-12-17T09:00:00.000Z"
      }
    ],
    "categories": [
      {
        "id": "cat_001",
        "name": "Beverages",
        "description": "Hot and cold drinks",
        "displayOrder": 1,
        "isActive": true
      }
    ],
    "customers": [
      {
        "id": "cust_001",
        "firstName": "John",
        "lastName": "Doe",
        "email": "john@example.com",
        "phone": "+1234567890",
        "loyaltyPoints": 150,
        "customerType": "REGULAR",
        "tags": ["vip"],
        "creditLimit": null,
        "accountBalance": 0
      }
    ],
    "employees": [
      {
        "id": "emp_001",
        "firstName": "Jane",
        "lastName": "Smith",
        "email": "jane@company.com",
        "roleId": "role_001",
        "pin": "1234",
        "canProcessRefunds": true,
        "canApplyDiscounts": true,
        "canOpenCashDrawer": true,
        "canVoidOrders": false,
        "maxDiscountPercent": 10.00,
        "allowedStoreIds": ["store_456"]
      }
    ],
    "stores": [
      {
        "id": "store_456",
        "name": "Main Branch",
        "code": "MAIN",
        "address": "123 Main St",
        "city": "New York",
        "phone": "+1234567890",
        "taxRate": 8.5,
        "currency": "USD",
        "timezone": "America/New_York"
      }
    ],
    "taxes": [
      {
        "id": "tax_001",
        "name": "Sales Tax",
        "rate": 8.5,
        "isActive": true
      }
    ],
    "paymentMethods": [
      {
        "id": "pm_001",
        "name": "Cash",
        "code": "CASH",
        "isActive": true
      },
      {
        "id": "pm_002",
        "name": "Credit Card",
        "code": "CARD",
        "isActive": true
      }
    ]
  }
}
```

#### Recommendations

- **On App Start**: Full sync to get all data
- **Periodic Updates**: Incremental sync every 5-15 minutes
- **On Demand**: When user manually refreshes data
- **Selective Sync**: Use `include` parameter to reduce bandwidth for specific updates

---

### 2. Upload Orders

Upload completed orders from POS device to server.

**Endpoint**: `POST /api/pos/v1/sync/orders`

**Authentication**: Required (X-API-Key header)

**Query Parameters**:

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `tenantId` | string | Yes | Your tenant ID |

#### Request Body

```json
{
  "orders": [
    {
      "orderNumber": "ORD-2025-001",
      "orderType": "DINE_IN",
      "orderStatus": "COMPLETED",
      "customerId": "cust_001",
      "employeeId": "emp_001",
      "tableNumber": "T5",
      "totalAmount": 25.50,
      "subtotal": 23.00,
      "taxAmount": 2.50,
      "discountAmount": 0,
      "tipAmount": 3.00,
      "paymentStatus": "PAID",
      "paymentMethod": "CASH",
      "notes": "Extra hot, no sugar",
      "items": [
        {
          "productId": "prod_001",
          "variantId": "var_001",
          "quantity": 2,
          "unitPrice": 4.50,
          "totalPrice": 9.00,
          "notes": "Extra foam"
        },
        {
          "productId": "prod_002",
          "variantId": null,
          "quantity": 1,
          "unitPrice": 14.00,
          "totalPrice": 14.00,
          "notes": null
        }
      ]
    }
  ]
}
```

**Field Descriptions**:

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `orderNumber` | string | Yes | Unique order identifier |
| `orderType` | string | No | DINE_IN, TAKEOUT, DELIVERY, etc. |
| `orderStatus` | string | No | COMPLETED, PENDING, CANCELLED, etc. |
| `customerId` | string | No | Customer ID (if customer selected) |
| `employeeId` | string | No | Employee who processed the order |
| `tableNumber` | string | No | Table number (for dine-in) |
| `totalAmount` | number | Yes | Final total amount |
| `subtotal` | number | Yes | Subtotal before tax/tips |
| `taxAmount` | number | No | Tax amount (default: 0) |
| `discountAmount` | number | No | Discount amount (default: 0) |
| `tipAmount` | number | No | Tip amount (default: 0) |
| `paymentStatus` | string | No | PAID, PENDING, REFUNDED, etc. |
| `paymentMethod` | string | No | CASH, CARD, etc. |
| `notes` | string | No | Order notes |
| `items` | array | Yes | Order items (must have at least 1) |

**Order Item Fields**:

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `productId` | string | Yes | Product ID |
| `variantId` | string | No | Variant ID (if applicable) |
| `quantity` | number | Yes | Quantity ordered |
| `unitPrice` | number | Yes | Price per unit |
| `totalPrice` | number | Yes | Total price (unitPrice × quantity) |
| `notes` | string | No | Item-specific notes |

#### Example

```bash
curl -X POST "https://your-domain.com/api/pos/v1/sync/orders?tenantId=tenant_123" \
  -H "X-API-Key: pos_abc123..." \
  -H "Content-Type: application/json" \
  -d '{
    "orders": [
      {
        "orderNumber": "ORD-2025-001",
        "orderType": "DINE_IN",
        "totalAmount": 25.50,
        "subtotal": 23.00,
        "taxAmount": 2.50,
        "paymentStatus": "PAID",
        "paymentMethod": "CASH",
        "items": [
          {
            "productId": "prod_001",
            "quantity": 2,
            "unitPrice": 4.50,
            "totalPrice": 9.00
          }
        ]
      }
    ]
  }'
```

#### Response

**Success (200 OK)**:
```json
{
  "success": true,
  "results": {
    "success": 1,
    "failed": 0,
    "errors": []
  },
  "message": "Successfully synced 1 order(s), 0 failed",
  "timestamp": "2025-12-17T10:30:00.000Z"
}
```

**Partial Success** (some orders failed):
```json
{
  "success": true,
  "results": {
    "success": 2,
    "failed": 1,
    "errors": [
      {
        "orderNumber": "ORD-2025-003",
        "error": "Order already exists"
      }
    ]
  },
  "message": "Successfully synced 2 order(s), 1 failed",
  "timestamp": "2025-12-17T10:30:00.000Z"
}
```

#### Recommendations

- **Real-time**: Upload immediately after order completion
- **Batch Upload**: If offline mode is enabled, queue orders and upload in batches every 1-5 minutes
- **Retry Logic**: Implement retry with exponential backoff for failed uploads
- **Duplicate Prevention**: Server automatically prevents duplicate orders based on `orderNumber`

---

### 3. Download Orders

Download orders from server to POS device (for viewing history, processing refunds, etc.).

**Endpoint**: `GET /api/pos/v1/sync/orders`

**Authentication**: Required (X-API-Key header)

**Query Parameters**:

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `tenantId` | string | Yes | Your tenant ID |
| `lastSyncAt` | string | No | ISO 8601 datetime for incremental sync |
| `limit` | number | No | Max orders to return (default: 100, max: 500) |
| `status` | string | No | Filter by order status |

#### Examples

**Download recent orders**:
```bash
curl -X GET "https://your-domain.com/api/pos/v1/sync/orders?tenantId=tenant_123&limit=50" \
  -H "X-API-Key: pos_abc123..."
```

**Incremental sync**:
```bash
curl -X GET "https://your-domain.com/api/pos/v1/sync/orders?tenantId=tenant_123&lastSyncAt=2025-12-17T10:00:00.000Z" \
  -H "X-API-Key: pos_abc123..."
```

**Filter by status**:
```bash
curl -X GET "https://your-domain.com/api/pos/v1/sync/orders?tenantId=tenant_123&status=COMPLETED" \
  -H "X-API-Key: pos_abc123..."
```

#### Response

**Success (200 OK)**:
```json
{
  "success": true,
  "data": {
    "syncTimestamp": "2025-12-17T10:30:00.000Z",
    "orders": [
      {
        "id": "order_123",
        "orderNumber": "ORD-2025-001",
        "orderType": "DINE_IN",
        "orderStatus": "COMPLETED",
        "totalAmount": 25.50,
        "subtotal": 23.00,
        "taxAmount": 2.50,
        "items": [
          {
            "id": "item_001",
            "productId": "prod_001",
            "quantity": 2,
            "unitPrice": 4.50,
            "totalPrice": 9.00,
            "product": {
              "id": "prod_001",
              "name": "Espresso",
              "sku": "ESP-001"
            }
          }
        ],
        "customer": {
          "id": "cust_001",
          "firstName": "John",
          "lastName": "Doe",
          "phone": "+1234567890"
        },
        "employee": {
          "id": "emp_001",
          "firstName": "Jane",
          "lastName": "Smith"
        },
        "createdAt": "2025-12-17T09:45:00.000Z",
        "updatedAt": "2025-12-17T09:45:00.000Z"
      }
    ],
    "count": 1,
    "hasMore": false
  }
}
```

#### Recommendations

- **On Demand**: When user views order history
- **Periodic**: Optional background sync if needed
- **Pagination**: Use `limit` to control response size

---

### 4. Heartbeat

Keep device status updated and maintain online status.

**Endpoint**: `POST /api/tenant/pos-devices/{deviceId}/heartbeat`

**Authentication**: Required (X-API-Key header)

**Query Parameters**:

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `tenantId` | string | Yes | Your tenant ID |

**Request Body**:
```json
{
  "ipAddress": "192.168.1.100",
  "macAddress": "00:1B:44:11:3A:B7"
}
```

**Example**:
```bash
curl -X POST "https://your-domain.com/api/tenant/pos-devices/device_123/heartbeat?tenantId=tenant_123" \
  -H "X-API-Key: pos_abc123..." \
  -H "Content-Type: application/json" \
  -d '{"ipAddress": "192.168.1.100"}'
```

**Response**:
```json
{
  "success": true,
  "timestamp": "2025-12-17T10:30:00.000Z",
  "device": {
    "id": "device_123",
    "deviceCode": "POS01",
    "isOnline": true,
    "lastHeartbeatAt": "2025-12-17T10:30:00.000Z"
  }
}
```

**Recommended Frequency**: Every 2-3 minutes

**Note**: Heartbeat is automatically updated on every API call, so this endpoint is optional if you're making regular sync requests.

---

## Error Responses

### 400 Bad Request
Missing or invalid parameters.

```json
{
  "error": "tenantId query parameter is required",
  "statusCode": 400
}
```

### 401 Unauthorized
Invalid or missing API key.

```json
{
  "error": "API key is required. Provide X-API-Key header or Authorization Bearer token.",
  "statusCode": 401,
  "timestamp": "2025-12-17T10:30:00.000Z"
}
```

### 403 Forbidden
Device is disabled or lacks permissions.

```json
{
  "error": "Device is disabled. Please contact administrator.",
  "statusCode": 403,
  "timestamp": "2025-12-17T10:30:00.000Z"
}
```

### 500 Internal Server Error
Server error occurred.

```json
{
  "error": "Failed to sync master data",
  "message": "Database connection failed",
  "timestamp": "2025-12-17T10:30:00.000Z"
}
```

---

## Security Best Practices

### 1. API Key Storage
- ✅ Store API keys securely (Keychain on iOS, KeyStore on Android, encrypted storage)
- ✅ Never log or display the full API key
- ✅ Don't commit API keys to source control
- ✅ Use environment variables or secure config files

### 2. HTTPS Only
- ✅ Always use HTTPS in production
- ✅ Never send API keys over HTTP
- ✅ Validate SSL certificates

### 3. Error Handling
- ✅ Handle 401/403 errors gracefully
- ✅ Implement retry logic with exponential backoff
- ✅ Show user-friendly error messages
- ✅ Log errors for debugging (without exposing API keys)

### 4. Offline Mode
- ✅ Queue operations when offline
- ✅ Sync when connection is restored
- ✅ Validate data before syncing
- ✅ Handle conflicts appropriately

### 5. Rate Limiting
- ✅ Don't spam the API with rapid requests
- ✅ Use appropriate sync intervals (5-15 minutes for master data)
- ✅ Implement backoff when receiving errors

### 6. Data Validation
- ✅ Validate all data before sending to API
- ✅ Check required fields are present
- ✅ Ensure data types are correct
- ✅ Validate amounts and quantities

---

## Implementation Examples

See [`pos-api-client-example.ts`](./pos-api-client-example.ts) for a complete TypeScript implementation with:
- API key authentication
- Automatic heartbeat
- Master data sync (full and incremental)
- Order upload and download
- Error handling
- Offline mode support
- Retry logic

### Quick Start

```typescript
import { POSClient } from './pos-api-client'

// Initialize client
const posClient = new POSClient({
  apiBaseUrl: 'https://your-domain.com',
  tenantId: 'tenant_123',
  deviceId: 'device_456',
  apiKey: 'pos_abc123...',
})

// Start heartbeat
posClient.startHeartbeat()

// Start auto-sync
posClient.startAutoSync()

// Upload order
await posClient.uploadOrder(orderData)

// Download orders
const orders = await posClient.downloadOrders()
```

---

## Support

### Troubleshooting

**Problem**: Getting 401 Unauthorized
- **Solution**: Verify API key is correct and device is active in dashboard

**Problem**: Device marked offline in dashboard
- **Solution**: Ensure heartbeat is being sent every 2-3 minutes or make regular API calls

**Problem**: Orders not uploading
- **Solution**: Check orderNumber is unique, all required fields are present, and data types are correct

**Problem**: Master data not syncing
- **Solution**: Verify network connectivity, check API key permissions, review error messages

### Getting Help

- Check error messages in API responses
- Review device logs in dashboard
- Verify API key is correct and device is active
- Check network connectivity
- Contact support with device ID and error details

---

**Last Updated**: December 17, 2025  
**API Version**: v1  
**Status**: Production Ready ✅
