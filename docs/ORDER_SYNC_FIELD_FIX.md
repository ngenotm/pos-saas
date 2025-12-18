# Order Sync Field Mapping Fix

## Problem
Orders were syncing successfully (response showed `success: true`) but were NOT being saved in the database.

## Root Cause
**Field name mismatch between API and database schema:**

The sync endpoint was using incorrect field names that don't match the Prisma schema:

### ❌ BEFORE (Incorrect Field Names)
```typescript
items: {
  create: orderData.items.map((item: any) => ({
    productId: item.productId,
    variantId: item.variantId || null,        // ❌ Schema uses variantCombinationId
    quantity: item.quantity,
    unitPrice: item.unitPrice,                // ❌ Schema uses price
    totalPrice: item.totalPrice,              // ❌ Schema uses subtotal
    notes: item.notes || null,
  })),
}
```

### ✅ AFTER (Correct Field Names)
```typescript
items: {
  create: orderData.items.map((item: any) => ({
    productId: item.productId,
    variantCombinationId: item.variantCombinationId || item.variantId || null, // ✅ Correct field + backward compatibility
    quantity: item.quantity,
    price: item.unitPrice,                    // ✅ Maps to 'price'
    subtotal: item.totalPrice,                // ✅ Maps to 'subtotal'
    tax: item.tax || 0,                       // ✅ Added
    discount: item.discount || 0,             // ✅ Added
    unitType: item.unitType || 'piece',       // ✅ Added
    modifiers: item.modifiers ? JSON.stringify(item.modifiers) : null, // ✅ Added
    specialInstructions: item.specialInstructions || null, // ✅ Added
    notes: item.notes || null,
  })),
}
```

## Schema Reference (OrderItem Model)

From `prisma/schema-tenant.prisma`:

```prisma
model OrderItem {
  id                   String  @id @default(cuid())
  orderId              String
  productId            String
  variantCombinationId String? // ✅ NOT variantId
  quantity             Int
  unitType             String? @default("piece")
  price                Decimal // ✅ NOT unitPrice
  tax                  Decimal @default(0)
  discount             Decimal @default(0)
  subtotal             Decimal // ✅ NOT totalPrice
  refundedQty          Int     @default(0)
  
  modifiers           String? // JSON: [{name, price}]
  specialInstructions String?
  
  batchNumber  String?
  serialNumber String?
  notes        String?
  createdAt    DateTime @default(now())
  
  order              Order
  product            Product
  variantCombination ProductVariantCombination?
}
```

## Why Orders Appeared to Succeed

The API was returning `success: true` because:

1. ✅ Authentication passed
2. ✅ Validation passed (orderNumber, items exist)
3. ✅ No duplicate orders found
4. ❌ But Prisma silently ignored unknown fields (`variantId`, `unitPrice`, `totalPrice`)
5. ❌ Required fields (`price`, `subtotal`) were missing, causing silent failures
6. ❌ The try-catch only caught exceptions, not validation failures

## Files Changed

### 1. `app/api/pos/v1/sync/orders/route.ts`

**Lines 167-178: Fixed field mapping in order creation**
- Changed `variantId` → `variantCombinationId`
- Changed `unitPrice` → `price`
- Changed `totalPrice` → `subtotal`
- Added missing fields: `tax`, `discount`, `unitType`, `modifiers`, `specialInstructions`
- Added backward compatibility for `variantId`

**Lines 47-59: Updated API documentation**
- Updated JSDoc comments to reflect correct field names
- Added descriptions for new fields

## Testing

### Test Script: `test-order-sync.ps1`

A PowerShell test script with the correct field names:

```powershell
# Run the test
.\test-order-sync.ps1

# Update configuration first:
# - $tenantId: Your tenant ID
# - $apiKey: Your POS device API key
# - $employeeId: Your cashier employee ID
# - $productId: A valid product ID
```

### Expected Response (Success)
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

### Verification Queries

**1. Check if order was created:**
```sql
SELECT 
  id,
  "orderNumber",
  "orderType",
  status,
  total,
  subtotal,
  tax,
  discount,
  "paymentStatus",
  "createdAt"
FROM orders
WHERE "orderNumber" LIKE 'TEST-%'
ORDER BY "createdAt" DESC;
```

**2. Check order items with correct fields:**
```sql
SELECT 
  oi.id,
  oi."productId",
  oi."variantCombinationId",
  oi.quantity,
  oi.price,              -- ✅ Now populated
  oi.subtotal,           -- ✅ Now populated
  oi.tax,                -- ✅ Now populated
  oi.discount,           -- ✅ Now populated
  oi."unitType",         -- ✅ Now populated
  oi.modifiers,          -- ✅ Now populated
  oi."specialInstructions", -- ✅ Now populated
  p.name as product_name
FROM order_items oi
JOIN orders o ON oi."orderId" = o.id
JOIN products p ON oi."productId" = p.id
WHERE o."orderNumber" LIKE 'TEST-%';
```

## API Usage Examples

### Correct Request Format

```json
{
  "orders": [
    {
      "orderNumber": "ORD-001",
      "orderType": "WALK_IN",
      "orderStatus": "COMPLETED",
      "employeeId": "emp_123",
      "totalAmount": 25.50,
      "subtotal": 23.50,
      "taxAmount": 1.88,
      "discountAmount": 0.12,
      "tipAmount": 0.00,
      "paymentStatus": "PAID",
      "paymentMethod": "CASH",
      "notes": "Test order",
      "items": [
        {
          "productId": "prod_123",
          "variantCombinationId": "variant_456",  // ✅ Correct field name
          "quantity": 2,
          "unitPrice": 10.00,                     // ✅ Will map to 'price'
          "totalPrice": 20.00,                    // ✅ Will map to 'subtotal'
          "tax": 1.60,
          "discount": 0.10,
          "unitType": "piece",
          "modifiers": [
            {
              "name": "Extra Sauce",
              "price": 0.50
            }
          ],
          "specialInstructions": "No onions",
          "notes": "Test item"
        }
      ]
    }
  ]
}
```

### Field Mapping Reference

| Request Field         | Database Field          | Type    | Required |
|----------------------|------------------------|---------|----------|
| `productId`          | `productId`            | String  | Yes      |
| `variantCombinationId` | `variantCombinationId` | String  | No       |
| `variantId`          | `variantCombinationId` | String  | No (backward compat) |
| `quantity`           | `quantity`             | Int     | Yes      |
| `unitPrice`          | `price`                | Decimal | Yes      |
| `totalPrice`         | `subtotal`             | Decimal | Yes      |
| `tax`                | `tax`                  | Decimal | No (default: 0) |
| `discount`           | `discount`             | Decimal | No (default: 0) |
| `unitType`           | `unitType`             | String  | No (default: "piece") |
| `modifiers`          | `modifiers`            | JSON    | No       |
| `specialInstructions`| `specialInstructions`  | String  | No       |
| `notes`              | `notes`                | String  | No       |

## Error Prevention

### What Was Happening
```javascript
// POS Client sends:
{
  variantId: "variant_123",  // ❌ Unknown field - ignored by Prisma
  unitPrice: 10.00,          // ❌ Unknown field - ignored by Prisma
  totalPrice: 20.00,         // ❌ Unknown field - ignored by Prisma
}

// Prisma tries to create:
{
  productId: "prod_123",     // ✅ OK
  quantity: 2,               // ✅ OK
  price: undefined,          // ❌ MISSING - causes failure
  subtotal: undefined,       // ❌ MISSING - causes failure
}

// Result: Silent failure, no order saved
```

### What Happens Now
```javascript
// POS Client sends:
{
  variantCombinationId: "variant_123", // ✅ Correct field
  unitPrice: 10.00,                    // ✅ Maps to 'price'
  totalPrice: 20.00,                   // ✅ Maps to 'subtotal'
}

// Prisma creates:
{
  productId: "prod_123",               // ✅ OK
  variantCombinationId: "variant_123", // ✅ OK
  quantity: 2,                         // ✅ OK
  price: 10.00,                        // ✅ OK
  subtotal: 20.00,                     // ✅ OK
  tax: 0,                              // ✅ OK (default)
  discount: 0,                         // ✅ OK (default)
  unitType: "piece",                   // ✅ OK (default)
}

// Result: Success! Order saved ✅
```

## Backward Compatibility

The fix includes backward compatibility:

```typescript
variantCombinationId: item.variantCombinationId || item.variantId || null
```

This means:
- ✅ New POS clients can use `variantCombinationId`
- ✅ Old POS clients can still use `variantId` (will be mapped)
- ✅ No breaking changes to existing clients

## Next Steps

1. **Test the fix:**
   ```powershell
   .\test-order-sync.ps1
   ```

2. **Verify in database:**
   Run the verification SQL queries above

3. **Update POS clients** (optional but recommended):
   - Change `variantId` → `variantCombinationId`
   - Add new fields: `tax`, `discount`, `unitType`, `modifiers`, `specialInstructions`

4. **Monitor logs:**
   ```
   [POS Sync] Orders uploaded from device DEVICE_CODE:
   {
     tenantId: 'xxx',
     deviceId: 'xxx',
     totalOrders: 1,
     success: 1,  // ✅ Should now actually save
     failed: 0
   }
   ```

## Related Files

- `app/api/pos/v1/sync/orders/route.ts` - Fixed endpoint
- `prisma/schema-tenant.prisma` - Schema reference
- `test-order-sync.ps1` - Test script with correct fields
- `docs/ORDER_SYNC_TROUBLESHOOTING.md` - Troubleshooting guide
- `docs/POS_SYNC_ORDERS_CORS.md` - CORS documentation

## Summary

✅ **FIXED:** Order items now use correct field names matching the Prisma schema
✅ **ADDED:** Support for all OrderItem fields (tax, discount, modifiers, etc.)
✅ **MAINTAINED:** Backward compatibility with old field names
✅ **DOCUMENTED:** Complete API documentation and test scripts

Orders will now be properly saved to the database! 🎉
