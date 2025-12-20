# Cash Drawer Session - Order Sync Debugging Guide

## Issue
Orders are not saving when syncing from POS after adding `cashDrawerSessionId` field.

## Recent Changes

### 1. Schema Updated ✅
- Added `cashDrawerSessionId String?` to Order model
- Added relation to CashDrawerSession with `onDelete: SetNull`
- Added index on cashDrawerSessionId

### 2. Database Migrated ✅
- All 37 tenant databases updated with column, index, and foreign key
- Migration completed successfully

### 3. API Updated ✅
- POST handler accepts `cashDrawerSessionId` in request body
- Added validation to check if session exists before creating order
- Enhanced error messages for foreign key violations

## Common Issues & Solutions

### Issue 1: Invalid Cash Drawer Session ID
**Symptom:** Orders fail with error about invalid session ID

**Cause:** POS device is sending a `cashDrawerSessionId` that doesn't exist in the database

**Solutions:**
1. **Check if session exists:**
   ```sql
   SELECT id, "sessionNumber", "isOpen", "openedAt", "closedAt"
   FROM cash_drawer_sessions
   WHERE id = 'session-id-from-pos';
   ```

2. **POS device should:**
   - Open a cash drawer session before creating orders
   - Store the session ID locally
   - Send that ID with each order
   - OR send `null`/omit the field if no session is active

3. **Temporary fix - Make field optional:**
   - POS can send orders WITHOUT `cashDrawerSessionId`
   - Field is nullable, so orders will save with `cashDrawerSessionId = null`

### Issue 2: Session Closed
**Symptom:** Orders fail because session is closed

**Current Status:** API does NOT validate if session is open - only checks if it exists

**Recommendation:** Add this validation if needed:
```typescript
if (orderData.cashDrawerSessionId) {
  const session = await tenantDb.cashDrawerSession.findUnique({
    where: { id: orderData.cashDrawerSessionId },
  })

  if (!session) {
    // Error: session not found
  }
  
  if (!session.isOpen) {
    // Warning or error: session is closed
  }
}
```

### Issue 3: Foreign Key Constraint Violation
**Symptom:** Prisma error code `P2003` with field `cashDrawerSessionId`

**Cause:** Database foreign key constraint prevents inserting invalid session ID

**Check:**
```sql
-- Check if constraint exists
SELECT
  tc.constraint_name,
  tc.table_name,
  kcu.column_name,
  ccu.table_name AS foreign_table_name,
  ccu.column_name AS foreign_column_name
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
  ON tc.constraint_name = kcu.constraint_name
JOIN information_schema.constraint_column_usage AS ccu
  ON ccu.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY'
  AND tc.table_name = 'orders'
  AND kcu.column_name = 'cashDrawerSessionId';
```

## Testing Steps

### 1. Test Without Session ID (Should Work)
```bash
# Test API without cashDrawerSessionId
curl -X POST http://localhost:3000/api/pos/v1/sync/orders?tenantId=YOUR_TENANT_ID \
  -H "X-API-Key: YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "orders": [{
      "orderNumber": "TEST-001",
      "totalAmount": 100,
      "subtotal": 90,
      "taxAmount": 10,
      "paymentMethod": "CASH",
      "items": [{
        "productId": "PRODUCT_ID",
        "quantity": 1,
        "price": 90,
        "total": 90
      }]
    }]
  }'
```

### 2. Test With Valid Session ID (Should Work)
```bash
# First, create a session or get an existing one
# Then test with that session ID
curl -X POST http://localhost:3000/api/pos/v1/sync/orders?tenantId=YOUR_TENANT_ID \
  -H "X-API-Key: YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "orders": [{
      "orderNumber": "TEST-002",
      "cashDrawerSessionId": "VALID_SESSION_ID",
      "totalAmount": 100,
      "subtotal": 90,
      "taxAmount": 10,
      "paymentMethod": "CASH",
      "items": [{
        "productId": "PRODUCT_ID",
        "quantity": 1,
        "price": 90,
        "total": 90
      }]
    }]
  }'
```

### 3. Test With Invalid Session ID (Should Fail with Clear Error)
```bash
curl -X POST http://localhost:3000/api/pos/v1/sync/orders?tenantId=YOUR_TENANT_ID \
  -H "X-API-Key: YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "orders": [{
      "orderNumber": "TEST-003",
      "cashDrawerSessionId": "invalid-session-id",
      "totalAmount": 100,
      "subtotal": 90,
      "taxAmount": 10,
      "paymentMethod": "CASH",
      "items": [{
        "productId": "PRODUCT_ID",
        "quantity": 1,
        "price": 90,
        "total": 90
      }]
    }]
  }'
```

Expected response:
```json
{
  "success": true,
  "results": {
    "success": 0,
    "failed": 1,
    "errors": [{
      "orderNumber": "TEST-003",
      "error": "Cash drawer session not found: invalid-session-id"
    }]
  }
}
```

## API Error Response Format

The API now returns detailed error information:

```json
{
  "success": true,
  "results": {
    "success": 2,
    "failed": 1,
    "errors": [
      {
        "orderNumber": "ORDER-123",
        "error": "Invalid cash drawer session ID: xyz",
        "code": "P2003"
      }
    ]
  },
  "message": "Successfully synced 2 order(s), 1 failed",
  "timestamp": "2025-12-20T10:30:00.000Z"
}
```

## Debugging Checklist

- [ ] Check POS device logs - what session ID is being sent?
- [ ] Verify session exists in database
- [ ] Check if session is open or closed
- [ ] Test API without cashDrawerSessionId (should work)
- [ ] Test API with valid session ID (should work)
- [ ] Test API with invalid session ID (should fail gracefully)
- [ ] Check API response for specific error messages
- [ ] Verify foreign key constraint exists in database
- [ ] Check if column was added to all tenant databases

## Database Queries for Debugging

```sql
-- Check if column exists
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'orders' 
  AND column_name = 'cashDrawerSessionId';

-- Check recent orders with sessions
SELECT 
  id, 
  "orderNumber", 
  "cashDrawerSessionId",
  total,
  "createdAt"
FROM orders
ORDER BY "createdAt" DESC
LIMIT 10;

-- Check active cash drawer sessions
SELECT 
  id,
  "sessionNumber",
  "isOpen",
  "openedAt",
  "closedAt"
FROM cash_drawer_sessions
WHERE "isOpen" = true
ORDER BY "openedAt" DESC;

-- Count orders by session
SELECT 
  cs."sessionNumber",
  cs."isOpen",
  COUNT(o.id) as order_count
FROM cash_drawer_sessions cs
LEFT JOIN orders o ON o."cashDrawerSessionId" = cs.id
GROUP BY cs.id, cs."sessionNumber", cs."isOpen"
ORDER BY cs."openedAt" DESC;
```

## Solution Summary

### What Was Fixed:
1. ✅ Added validation to check if cashDrawerSessionId exists before creating order
2. ✅ Enhanced error messages to clearly indicate foreign key issues
3. ✅ Added specific error handling for P2003 (foreign key constraint) errors
4. ✅ Field remains optional - orders can be created without session ID

### POS Device Requirements:
1. **Option A: Send Valid Session ID**
   - Open a cash drawer session via API first
   - Store the session ID in POS device memory
   - Include it in every order sync request

2. **Option B: Don't Send Session ID**
   - Omit the `cashDrawerSessionId` field from request
   - Or send `null` explicitly
   - Orders will save with `cashDrawerSessionId = null`

3. **Option C: Link Later**
   - Create orders without session ID
   - Update them later with a session ID via separate API call

## Next Steps

1. **Immediate:** Test POS sync without cashDrawerSessionId - should work now
2. **Short-term:** Update POS device to properly manage sessions
3. **Long-term:** Add business rules (e.g., cash orders require session)

## Support

If orders still fail to save:
1. Check the API response for specific error messages
2. Look at server logs for detailed error information
3. Run the database queries above to verify setup
4. Share the exact error message for further assistance
