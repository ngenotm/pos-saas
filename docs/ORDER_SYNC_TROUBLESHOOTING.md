# Order Sync Troubleshooting Guide

## Issue: "Order sync success but no order saved"

### Understanding the Two Endpoints

You have TWO different order endpoints:

#### 1. `/api/pos/v1/sync/orders` (Batch Sync Endpoint)
- **Purpose:** Upload multiple orders from POS to server
- **Method:** POST
- **Location:** `app/api/pos/v1/sync/orders/route.ts`
- **Authentication:** POS API Key (`X-API-Key`)
- **Use Case:** Batch upload orders from POS client

#### 2. `/api/pos/v1/orders` (Single Order Endpoint)
- **Purpose:** Create individual orders with full employee auth
- **Method:** POST
- **Location:** `app/api/pos/v1/orders/route.ts`
- **Authentication:** Employee Token + API Key
- **Use Case:** Real-time order creation from authenticated POS session

## Troubleshooting Steps

### Step 1: Verify Which Endpoint You're Using

Check your POS client code - which URL are you calling?

```javascript
// Batch Sync Endpoint (sync/orders)
fetch('/api/pos/v1/sync/orders?tenantId=xxx', ...)

// OR

// Single Order Endpoint (orders)
fetch('/api/pos/v1/orders', ...)
```

### Step 2: Check the Database

Run this query in your tenant database to see if orders were created:

```sql
-- Check all orders
SELECT 
  id,
  "orderNumber",
  "orderType",
  status,
  total,
  "createdAt",
  "posDeviceId"
FROM orders
ORDER BY "createdAt" DESC
LIMIT 20;

-- Check by device
SELECT 
  id,
  "orderNumber",
  total,
  "createdAt"
FROM orders
WHERE "posDeviceId" = 'YOUR_DEVICE_ID'
ORDER BY "createdAt" DESC;

-- Check by store
SELECT 
  id,
  "orderNumber",
  total,
  "createdAt"
FROM orders
WHERE "storeId" = 'YOUR_STORE_ID'
ORDER BY "createdAt" DESC;
```

### Step 3: Check Console Logs

Look for these log messages in your terminal:

#### For Sync Endpoint (`/sync/orders`):
```
[POS Sync] Orders uploaded from device DEVICE_CODE:
{
  tenantId: 'xxx',
  deviceId: 'xxx',
  totalOrders: 1,
  success: 1,
  failed: 0
}
```

#### For Single Order Endpoint (`/orders`):
```
Create order error: [error message]
```

### Step 4: Verify the Response

Check what response you're getting:

#### Sync Endpoint Success Response:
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

#### Sync Endpoint Partial Success (Some Failed):
```json
{
  "success": true,
  "results": {
    "success": 0,
    "failed": 1,
    "errors": [
      {
        "orderNumber": "ORD-001",
        "error": "Order already exists"
      }
    ]
  },
  "message": "Successfully synced 0 order(s), 1 failed"
}
```

### Step 5: Common Issues

#### Issue 1: Duplicate Order Number
**Symptom:** Response says "Order already exists"

**Solution:**
```sql
-- Check if order number is already used
SELECT * FROM orders WHERE "orderNumber" = 'YOUR_ORDER_NUMBER';
```

Use unique order numbers for each order.

#### Issue 2: Wrong Tenant Database
**Symptom:** Success response but no orders in your database

**Check:**
```javascript
// Verify you're checking the correct tenant database
const tenantId = 'cmj9t03s7000d80uusxhhr92u'; // Your tenant ID
```

#### Issue 3: Wrong Store ID
**Symptom:** Orders saved but not visible in your dashboard

**Check:**
```sql
-- List all stores
SELECT id, name FROM stores;

-- Check device store
SELECT id, "deviceCode", "storeId" FROM "pos_devices" WHERE id = 'YOUR_DEVICE_ID';

-- Check orders by store
SELECT "storeId", COUNT(*) FROM orders GROUP BY "storeId";
```

#### Issue 4: Missing Required Fields
**Symptom:** All orders fail with validation errors

**Check Response:**
```json
{
  "success": true,
  "results": {
    "success": 0,
    "failed": 1,
    "errors": [
      {
        "orderNumber": "ORD-001",
        "error": "Missing required fields: orderNumber and items are required"
      }
    ]
  }
}
```

**Fix:** Ensure your request includes:
- `orderNumber` (string)
- `items` (array with at least 1 item)
- `totalAmount` (number)
- `subtotal` (number)

## Testing Script

### PowerShell Test
```powershell
# Set your credentials
$tenantId = "cmj9t03s7000d80uusxhhr92u"
$apiKey = "pos_YOUR_API_KEY_HERE"
$deviceId = "YOUR_DEVICE_ID"

# Create test order
$body = @{
    orders = @(
        @{
            orderNumber = "TEST-$(Get-Date -Format 'yyyyMMddHHmmss')"
            orderType = "WALK_IN"
            orderStatus = "COMPLETED"
            employeeId = "YOUR_EMPLOYEE_ID"
            totalAmount = 25.50
            subtotal = 23.50
            taxAmount = 1.88
            discountAmount = 0.00
            tipAmount = 0.00
            paymentStatus = "PAID"
            paymentMethod = "CASH"
            notes = "Test order"
            items = @(
                @{
                    productId = "YOUR_PRODUCT_ID"
                    quantity = 2
                    unitPrice = 10.00
                    totalPrice = 20.00
                    notes = "Test item"
                }
            )
        }
    )
} | ConvertTo-Json -Depth 10

# Send request
$response = Invoke-RestMethod `
    -Uri "http://localhost:3000/api/pos/v1/sync/orders?tenantId=$tenantId" `
    -Method Post `
    -Headers @{
        "X-API-Key" = $apiKey
        "Content-Type" = "application/json"
    } `
    -Body $body

# Display response
$response | ConvertTo-Json -Depth 10

# If successful, check the database
if ($response.success -and $response.results.success -gt 0) {
    Write-Host "✅ Order synced successfully!" -ForegroundColor Green
    Write-Host "Success: $($response.results.success)" -ForegroundColor Green
    Write-Host "Failed: $($response.results.failed)" -ForegroundColor Yellow
    
    Write-Host "`nNow check your database for orders with these details:" -ForegroundColor Cyan
    Write-Host "- storeId: Check your device's storeId"
    Write-Host "- posDeviceId: $deviceId"
    Write-Host "- orderNumber: Starts with 'TEST-'"
} else {
    Write-Host "❌ Order sync failed!" -ForegroundColor Red
    Write-Host "Errors:" -ForegroundColor Red
    $response.results.errors | ForEach-Object {
        Write-Host "  - $($_.orderNumber): $($_.error)" -ForegroundColor Red
    }
}
```

### SQL Verification
```sql
-- After running the test, check if order was created
SELECT 
  id,
  "orderNumber",
  "orderType",
  "storeId",
  "posDeviceId",
  "employeeId",
  total,
  status,
  "paymentStatus",
  "createdAt"
FROM orders
WHERE "orderNumber" LIKE 'TEST-%'
ORDER BY "createdAt" DESC
LIMIT 5;

-- Check order items
SELECT 
  oi.id,
  oi."orderId",
  oi."productId",
  oi.quantity,
  oi."unitPrice",
  oi."totalPrice",
  p.name as product_name
FROM order_items oi
JOIN orders o ON oi."orderId" = o.id
JOIN products p ON oi."productId" = p.id
WHERE o."orderNumber" LIKE 'TEST-%'
ORDER BY oi."createdAt" DESC;
```

## Key Differences Between Endpoints

| Feature | `/sync/orders` | `/orders` |
|---------|----------------|-----------|
| **Purpose** | Batch upload from POS | Real-time single order |
| **Auth** | POS API Key only | Employee Token + API Key |
| **Orders** | Multiple (array) | Single order |
| **Response** | Success/fail counts | Complete order object |
| **Use Case** | Offline sync, batch | Live POS transactions |
| **Error Handling** | Partial success | All or nothing |

## Solution Checklist

- [ ] Confirm which endpoint you're using
- [ ] Check the response shows `success: true`
- [ ] Verify `results.success > 0`
- [ ] Check console logs for sync messages
- [ ] Query database for the specific order number
- [ ] Verify you're using the correct tenant ID
- [ ] Confirm device's storeId matches your query
- [ ] Check for validation errors in response
- [ ] Ensure all required fields are provided
- [ ] Verify product IDs exist in database

## Need More Help?

If orders still aren't appearing:

1. **Share the exact response** you're getting
2. **Show the request body** you're sending
3. **Provide console logs** from the terminal
4. **Run the SQL queries** above and share results
5. **Confirm your tenant ID** and device ID

This will help identify the exact issue! 🔍
