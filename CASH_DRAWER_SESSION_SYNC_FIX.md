# Cash Drawer Session Order Sync - Issue Resolution

## Problem Statement
Orders are not saving when syncing from POS after adding `cashDrawerSessionId` field.

## Root Cause Analysis

The database integration is **100% correct** ✅:
- Column exists in all 37 tenant databases
- Indexes are properly created
- Foreign key constraints are in place
- Schema is properly configured

The issue is likely one of these:

### 1. **Invalid Session ID Being Sent** (Most Likely)
POS device is sending a `cashDrawerSessionId` that doesn't exist in the database.

**Example:**
```json
{
  "cashDrawerSessionId": "abc123",  // ❌ This ID doesn't exist
  "orderNumber": "ORDER-001",
  ...
}
```

### 2. **Session Not Created Yet**
POS device assumes a session exists but hasn't created one via API first.

### 3. **Wrong Tenant Database**
Session exists in one tenant database, but order is being synced to a different tenant.

## What Was Fixed in the API ✅

### 1. Added Session Validation
Before creating an order, the API now checks if the session exists:

```typescript
// Validate cashDrawerSessionId if provided
if (orderData.cashDrawerSessionId) {
  const session = await tenantDb.cashDrawerSession.findUnique({
    where: { id: orderData.cashDrawerSessionId },
  })

  if (!session) {
    results.failed++
    results.errors.push({
      orderNumber: orderData.orderNumber,
      error: `Cash drawer session not found: ${orderData.cashDrawerSessionId}`,
    })
    continue
  }
}
```

### 2. Enhanced Error Messages
The API now provides clear error messages for different scenarios:

```typescript
// Foreign key constraint violation
if (error.code === 'P2003') {
  if (error.meta?.field_name?.includes('cashDrawerSessionId')) {
    errorMessage = `Invalid cash drawer session ID: ${orderData.cashDrawerSessionId}`
  }
}
```

### 3. Made Field Optional
Orders can be created **without** `cashDrawerSessionId`:
- Simply omit the field from the request
- Or send `null` explicitly
- Orders will save with `cashDrawerSessionId = null`

## How to Fix - POS Device Side

### Option A: Don't Send Session ID (Quick Fix)
**Easiest solution for immediate fix:**

Remove or don't send `cashDrawerSessionId` in the sync request:

```typescript
// ✅ This will work - omit cashDrawerSessionId
{
  "orders": [{
    "orderNumber": "ORDER-001",
    "totalAmount": 100,
    "subtotal": 90,
    "taxAmount": 10,
    // No cashDrawerSessionId field
    "items": [...]
  }]
}
```

### Option B: Send Valid Session ID (Proper Solution)

**Step 1:** Check if a session is already open
```typescript
// In POS device code
const activeSession = await fetch(
  `/api/pos/v1/cash-drawer/sessions/active?tenantId=${tenantId}`,
  {
    headers: {
      'X-API-Key': apiKey
    }
  }
)
```

**Step 2:** If no session, create one
```typescript
if (!activeSession) {
  const newSession = await fetch(
    `/api/pos/v1/cash-drawer/sessions?tenantId=${tenantId}`,
    {
      method: 'POST',
      headers: {
        'X-API-Key': apiKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        storeId: 'your-store-id',
        deviceId: 'your-device-id',
        employeeId: 'cashier-id',
        openingBalance: 100.00
      })
    }
  )
  
  const session = await newSession.json()
  // Store session.id in memory
  currentSessionId = session.data.id
}
```

**Step 3:** Include session ID in orders
```typescript
{
  "orders": [{
    "orderNumber": "ORDER-001",
    "cashDrawerSessionId": currentSessionId,  // ✅ Valid session ID
    "totalAmount": 100,
    "items": [...]
  }]
}
```

### Option C: Send null Explicitly
```typescript
{
  "orders": [{
    "orderNumber": "ORDER-001",
    "cashDrawerSessionId": null,  // ✅ Explicitly null
    "totalAmount": 100,
    "items": [...]
  }]
}
```

## Testing Your Fix

### Test 1: Without Session ID (Should Work Now)
```bash
curl -X POST "http://your-api/api/pos/v1/sync/orders?tenantId=YOUR_TENANT" \
  -H "X-API-Key: YOUR_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "orders": [{
      "orderNumber": "TEST-001",
      "totalAmount": 100,
      "subtotal": 90,
      "taxAmount": 10,
      "paymentMethod": "CASH",
      "items": [{
        "productId": "prod_123",
        "quantity": 1,
        "price": 90,
        "total": 90
      }]
    }]
  }'
```

**Expected Response:**
```json
{
  "success": true,
  "results": {
    "success": 1,
    "failed": 0,
    "errors": []
  },
  "message": "Successfully synced 1 order(s), 0 failed"
}
```

### Test 2: With Invalid Session (Should Fail Gracefully)
```bash
curl -X POST "http://your-api/api/pos/v1/sync/orders?tenantId=YOUR_TENANT" \
  -H "X-API-Key: YOUR_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "orders": [{
      "orderNumber": "TEST-002",
      "cashDrawerSessionId": "invalid-id",
      "totalAmount": 100,
      "subtotal": 90,
      "taxAmount": 10,
      "items": [...]
    }]
  }'
```

**Expected Response:**
```json
{
  "success": true,
  "results": {
    "success": 0,
    "failed": 1,
    "errors": [{
      "orderNumber": "TEST-002",
      "error": "Cash drawer session not found: invalid-id"
    }]
  },
  "message": "Successfully synced 0 order(s), 1 failed"
}
```

## Debugging Steps

### 1. Check What the POS is Sending
Add logging in your POS device:
```typescript
console.log('Syncing order:', {
  orderNumber: order.orderNumber,
  cashDrawerSessionId: order.cashDrawerSessionId,
  totalAmount: order.totalAmount
})
```

### 2. Check API Response
Look at the error messages in the response:
```typescript
const response = await syncOrders(orders)
if (response.results.failed > 0) {
  console.error('Sync errors:', response.results.errors)
  // errors will show specific issues like:
  // "Cash drawer session not found: xyz"
}
```

### 3. Verify Session Exists
Query the database:
```sql
SELECT id, "sessionNumber", "isOpen"
FROM cash_drawer_sessions
WHERE id = 'the-session-id-from-pos';
```

### 4. Check Tenant Match
Ensure the session and order are for the same tenant:
```sql
-- Check which tenant owns the session
SELECT t.id as tenant_id, t.slug, cs.id as session_id
FROM tenants t
JOIN cash_drawer_sessions cs ON cs."storeId" IN (
  SELECT id FROM stores WHERE "tenantId" = t.id
)
WHERE cs.id = 'session-id';
```

## Summary

### ✅ What Works Now:
1. Orders can be created **without** cashDrawerSessionId
2. Orders can be created **with** valid cashDrawerSessionId
3. Invalid session IDs are caught with clear error messages
4. Database is properly configured in all 37 tenants

### ⚠️ What You Need to Fix in POS:
1. Either remove `cashDrawerSessionId` from sync requests (quick fix)
2. Or implement proper session management (proper fix):
   - Check for active session before creating orders
   - Create session if none exists
   - Store session ID in POS memory
   - Include it in order sync requests

### 📝 Recommended Approach:
**Short-term:** Remove `cashDrawerSessionId` from POS sync requests - orders will save immediately

**Long-term:** Implement proper session management in POS:
- Start session at shift beginning
- Track all orders in that session
- Close session at shift end
- Benefits: Better reporting, cash reconciliation, audit trail

## Support

Run the test script to verify your setup:
```bash
npm run test:pos-sync
```

If you still have issues:
1. Share the exact error message from the API response
2. Check server logs for detailed error information
3. Verify the session ID exists in your tenant database
