# PaymentStatus Enum Fix

## Problem
Order sync was failing with error:
```
Invalid value for argument `paymentStatus`. Expected PaymentStatus.
```

The API was accepting `"PAID"` as a payment status, but the Prisma schema only allows specific enum values.

## Root Cause
**Enum mismatch between API and database schema**

### ❌ WRONG
API was using: `"PAID"`

### ✅ CORRECT
Schema only accepts:
- `"PENDING"`
- `"COMPLETED"`
- `"FAILED"`
- `"REFUNDED"`

## Schema Definition

From `prisma/schema-tenant.prisma`:

```prisma
enum PaymentStatus {
  PENDING
  COMPLETED
  FAILED
  REFUNDED
}
```

## Fix Applied

### 1. Updated `app/api/pos/v1/sync/orders/route.ts`

**Line 169: Added enum value mapping**

```typescript
// BEFORE
paymentStatus: orderData.paymentStatus || "PAID",  // ❌ Invalid enum value

// AFTER
paymentStatus: orderData.paymentStatus === "PAID" ? "COMPLETED" : (orderData.paymentStatus || "COMPLETED"),  // ✅ Maps PAID → COMPLETED
```

This fix:
- ✅ Maps `"PAID"` → `"COMPLETED"` for backward compatibility
- ✅ Accepts valid enum values: `PENDING`, `COMPLETED`, `FAILED`, `REFUNDED`
- ✅ Defaults to `"COMPLETED"` if not provided

**Line 45: Updated API documentation**

```typescript
// BEFORE
paymentStatus: string,

// AFTER
paymentStatus: "PENDING" | "COMPLETED" | "FAILED" | "REFUNDED" (optional, default: "COMPLETED"),
```

### 2. Updated `test-order-sync.ps1`

**Line 44: Changed test data**

```powershell
# BEFORE
paymentStatus = "PAID"

# AFTER
paymentStatus = "COMPLETED"  # Valid values: PENDING, COMPLETED, FAILED, REFUNDED
```

## Valid PaymentStatus Values

| Value | Description | Use Case |
|-------|-------------|----------|
| `PENDING` | Payment not yet received | Orders awaiting payment |
| `COMPLETED` | Payment fully received | Paid orders (use this instead of "PAID") |
| `FAILED` | Payment attempt failed | Failed payment transactions |
| `REFUNDED` | Payment was refunded | Refunded orders |

## Backward Compatibility

The API now handles both old and new values:

```typescript
if (paymentStatus === "PAID") {
  // Map old "PAID" value to "COMPLETED"
  paymentStatus = "COMPLETED"
} else {
  // Use provided value or default to "COMPLETED"
  paymentStatus = paymentStatus || "COMPLETED"
}
```

## Updated Request Example

### ✅ Correct Request
```json
{
  "orders": [
    {
      "orderNumber": "ORD-2025-005",
      "orderType": "DINE_IN",
      "orderStatus": "COMPLETED",
      "totalAmount": 12500,
      "subtotal": 12500,
      "taxAmount": 0,
      "discountAmount": 0,
      "tipAmount": 0,
      "paymentStatus": "COMPLETED",  // ✅ Valid enum value
      "paymentMethod": "CASH",
      "items": [...]
    }
  ]
}
```

### ⚠️ Legacy Request (Still Works)
```json
{
  "orders": [
    {
      "paymentStatus": "PAID",  // ⚠️ Old value - will be mapped to "COMPLETED"
      ...
    }
  ]
}
```

## Testing

### Run Test Script
```powershell
.\test-order-sync.ps1
```

The test script now uses `"COMPLETED"` instead of `"PAID"`.

### Verify in Database
```sql
SELECT 
  "orderNumber",
  "paymentStatus",  -- Should be COMPLETED, PENDING, FAILED, or REFUNDED
  total,
  "createdAt"
FROM orders
WHERE "orderNumber" LIKE 'ORD-2025-%'
ORDER BY "createdAt" DESC;
```

## Common Scenarios

### 1. Cash Payment (Immediate)
```json
{
  "paymentStatus": "COMPLETED",
  "paymentMethod": "CASH"
}
```

### 2. Card Payment (Processing)
```json
{
  "paymentStatus": "PENDING",
  "paymentMethod": "CREDIT_CARD"
}
```

### 3. Failed Transaction
```json
{
  "paymentStatus": "FAILED",
  "paymentMethod": "CREDIT_CARD"
}
```

### 4. Refunded Order
```json
{
  "paymentStatus": "REFUNDED",
  "paymentMethod": "CREDIT_CARD"
}
```

## Related Enums

### OrderStatus
From schema:
```prisma
enum OrderStatus {
  PENDING
  CONFIRMED
  PREPARING
  READY
  COMPLETED
  CANCELLED
}
```

### FulfillmentStatus
From schema:
```prisma
enum FulfillmentStatus {
  PENDING
  PROCESSING
  READY
  COMPLETED
  CANCELLED
}
```

## Error Messages

### Before Fix
```
Invalid value for argument `paymentStatus`. Expected PaymentStatus.
PrismaClientValidationError: Invalid `tenantDb.order.create()` invocation
```

### After Fix
✅ No error - orders save successfully with `COMPLETED` status

## Files Changed

1. ✅ `app/api/pos/v1/sync/orders/route.ts`
   - Line 169: Added `"PAID"` → `"COMPLETED"` mapping
   - Line 45: Updated documentation with valid enum values

2. ✅ `test-order-sync.ps1`
   - Line 44: Changed `"PAID"` → `"COMPLETED"`

3. ✅ `docs/PAYMENT_STATUS_ENUM_FIX.md`
   - This documentation file

## Migration Guide for POS Clients

If your POS client is currently sending `"PAID"`:

### Option 1: Update Client (Recommended)
```javascript
// BEFORE
paymentStatus: "PAID"

// AFTER
paymentStatus: "COMPLETED"
```

### Option 2: No Changes Required
The API now automatically maps `"PAID"` → `"COMPLETED"`, so existing clients will continue to work without changes.

## Summary

✅ **FIXED:** PaymentStatus enum now accepts only valid values
✅ **ADDED:** Automatic mapping of `"PAID"` → `"COMPLETED"` for backward compatibility
✅ **DOCUMENTED:** Valid enum values in API documentation
✅ **UPDATED:** Test script with correct values

Orders will now save successfully! 🎉
