# POS Order Sync - CORS Implementation Complete

## ✅ IMPLEMENTED

Added CORS support to `/api/pos/v1/sync/orders` endpoint for cross-origin access from POS clients.

## Changes Made

### File: `app/api/pos/v1/sync/orders/route.ts`

#### 1. Added CORS Headers
```typescript
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-Key, X-Tenant-ID',
}
```

#### 2. Added OPTIONS Handler
```typescript
export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders })
}
```

#### 3. Updated All Response Headers

**POST Endpoint:**
- ✅ 400 errors (missing tenantId, invalid orders)
- ✅ 401 errors (authentication failed)
- ✅ 200 success response
- ✅ 500 server errors

**GET Endpoint:**
- ✅ 400 errors (missing tenantId, invalid lastSyncAt)
- ✅ 401 errors (authentication failed)
- ✅ 200 success response
- ✅ 500 server errors

#### 4. Fixed Status Filter Bug
Changed `filter.orderStatus` to `filter.status` in GET handler (line 298) to match the Prisma schema.

## Testing

### Upload Orders (POST)

```bash
# PowerShell
$body = @{
    orders = @(
        @{
            orderNumber = "TEST-$(Get-Date -Format 'yyyyMMddHHmmss')"
            orderType = "WALK_IN"
            orderStatus = "COMPLETED"
            totalAmount = 25.50
            subtotal = 23.50
            taxAmount = 1.88
            items = @(
                @{
                    productId = "prod_test_001"
                    quantity = 2
                    unitPrice = 10.00
                    totalPrice = 20.00
                }
            )
        }
    )
} | ConvertTo-Json -Depth 10

Invoke-RestMethod -Uri "http://localhost:3000/api/pos/v1/sync/orders?tenantId=cmj9t03s7000d80uusxhhr92u" `
  -Method Post `
  -Headers @{"X-API-Key"="pos_YOUR_API_KEY"; "Content-Type"="application/json"} `
  -Body $body
```

```javascript
// JavaScript/TypeScript
const response = await fetch(
  'http://localhost:3000/api/pos/v1/sync/orders?tenantId=cmj9t03s7000d80uusxhhr92u',
  {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': 'pos_YOUR_API_KEY'
    },
    body: JSON.stringify({
      orders: [
        {
          orderNumber: `TEST-${Date.now()}`,
          orderType: 'WALK_IN',
          orderStatus: 'COMPLETED',
          totalAmount: 25.50,
          subtotal: 23.50,
          taxAmount: 1.88,
          items: [
            {
              productId: 'prod_test_001',
              quantity: 2,
              unitPrice: 10.00,
              totalPrice: 20.00
            }
          ]
        }
      ]
    })
  }
);

const data = await response.json();
console.log(data);
```

### Download Orders (GET)

```bash
# PowerShell
Invoke-RestMethod -Uri "http://localhost:3000/api/pos/v1/sync/orders?tenantId=cmj9t03s7000d80uusxhhr92u&limit=50" `
  -Headers @{"X-API-Key"="pos_YOUR_API_KEY"}
```

```javascript
// JavaScript/TypeScript
const response = await fetch(
  'http://localhost:3000/api/pos/v1/sync/orders?tenantId=cmj9t03s7000d80uusxhhr92u&limit=50',
  {
    method: 'GET',
    headers: {
      'X-API-Key': 'pos_YOUR_API_KEY'
    }
  }
);

const data = await response.json();
console.log(data.data.orders);
```

## API Endpoints

### POST /api/pos/v1/sync/orders

**Purpose:** Upload orders from POS to server

**Query Parameters:**
- `tenantId` (required): Tenant ID

**Headers:**
- `X-API-Key` (required): POS device API key
- `Content-Type`: application/json

**Request Body:**
```json
{
  "orders": [
    {
      "orderNumber": "POS01-20250118-001",
      "orderType": "WALK_IN",
      "orderStatus": "COMPLETED",
      "customerId": null,
      "employeeId": "emp_456",
      "tableNumber": null,
      "totalAmount": 25.50,
      "subtotal": 23.50,
      "taxAmount": 1.88,
      "discountAmount": 0.00,
      "tipAmount": 0.00,
      "paymentStatus": "PAID",
      "paymentMethod": "CASH",
      "notes": null,
      "items": [
        {
          "productId": "prod_123",
          "variantId": null,
          "quantity": 2,
          "unitPrice": 10.00,
          "totalPrice": 20.00,
          "notes": null
        }
      ]
    }
  ]
}
```

**Response:**
```json
{
  "success": true,
  "results": {
    "success": 1,
    "failed": 0,
    "errors": []
  },
  "message": "Successfully synced 1 order(s), 0 failed",
  "timestamp": "2025-12-18T10:30:00.000Z"
}
```

### GET /api/pos/v1/sync/orders

**Purpose:** Download orders from server to POS

**Query Parameters:**
- `tenantId` (required): Tenant ID
- `lastSyncAt` (optional): ISO datetime for incremental sync
- `limit` (optional): Max orders (default: 100, max: 500)
- `status` (optional): Filter by order status

**Headers:**
- `X-API-Key` (required): POS device API key

**Response:**
```json
{
  "success": true,
  "data": {
    "syncTimestamp": "2025-12-18T10:30:00.000Z",
    "orders": [
      {
        "id": "order_123",
        "orderNumber": "POS01-20250118-001",
        "orderType": "WALK_IN",
        "status": "COMPLETED",
        "total": 25.50,
        "subtotal": 23.50,
        "tax": 1.88,
        "discount": 0.00,
        "tip": 0.00,
        "paymentStatus": "PAID",
        "notes": null,
        "createdAt": "2025-12-18T10:00:00Z",
        "updatedAt": "2025-12-18T10:00:00Z",
        "items": [
          {
            "id": "item_456",
            "productId": "prod_123",
            "variantId": null,
            "quantity": 2,
            "unitPrice": 10.00,
            "totalPrice": 20.00,
            "notes": null,
            "product": {
              "id": "prod_123",
              "name": "Coffee",
              "sku": "COFFEE-001"
            }
          }
        ],
        "customer": null,
        "employee": {
          "id": "emp_456",
          "firstName": "John",
          "lastName": "Doe"
        }
      }
    ],
    "count": 1,
    "hasMore": false
  }
}
```

## Complete JSON Example

See `/docs/POS_SYNC_ORDERS_COMPLETE_JSON.md` for complete examples including:
- Single order sync
- Batch order sync
- Different order types (DINE_IN, TAKEOUT, DELIVERY, WALK_IN)
- Refunded orders
- Orders with variants
- Orders with customer info
- Field descriptions
- Validation rules

## Error Responses

### 400 - Bad Request
```json
{
  "error": "tenantId query parameter is required"
}
```

```json
{
  "error": "orders array is required and must not be empty"
}
```

### 401 - Unauthorized
```json
{
  "error": "Invalid API key"
}
```

### 500 - Server Error
```json
{
  "error": "Failed to sync orders",
  "message": "Database connection error",
  "timestamp": "2025-12-18T10:30:00.000Z"
}
```

## Benefits

### ✅ Cross-Origin Support
POS clients can now call the API from:
- Different ports (localhost:3001 → localhost:3000)
- Different domains (pos-client.com → api-server.com)
- Mobile apps with web views
- Electron apps
- Progressive Web Apps (PWA)

### ✅ Preflight Handling
OPTIONS requests are automatically handled for:
- Browser security checks
- CORS preflight requests
- Complex requests with custom headers

### ✅ Consistent Headers
All responses include CORS headers:
- Success responses
- Error responses
- Validation errors
- Authentication errors

## Security

CORS is set to `*` (allow all origins) because:
1. API key authentication is required (`X-API-Key` header)
2. POS devices may have dynamic IPs
3. API is designed for distributed POS clients
4. Request validation is strict
5. Tenant isolation is enforced

If you need to restrict origins:
```typescript
const corsHeaders = {
  'Access-Control-Allow-Origin': 'https://your-pos-domain.com',
  // ... other headers
}
```

## Related Files

- `/docs/POS_SYNC_ORDERS_COMPLETE_JSON.md` - Complete JSON examples
- `/docs/POS_API_ENDPOINTS.md` - All POS API endpoints
- `/docs/POS_SETUP_API.md` - Device setup endpoint
- `/app/api/pos/v1/sync/master/route.ts` - Master data sync

## Changelog

### v1.0 (December 18, 2025)
- ✅ Added CORS headers to all responses
- ✅ Added OPTIONS handler for preflight
- ✅ Fixed status filter bug (orderStatus → status)
- ✅ Enhanced error responses with timestamps
- ✅ Backward compatible - no breaking changes

## Ready to Use! 🎉

The sync orders endpoint now supports:
- ✅ Cross-origin requests from POS clients
- ✅ Batch order uploads (POST)
- ✅ Order history downloads (GET)
- ✅ Incremental sync with lastSyncAt
- ✅ Status filtering
- ✅ Complete error handling
- ✅ CORS preflight support
