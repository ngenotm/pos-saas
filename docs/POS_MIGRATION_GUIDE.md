# POS Module Enhancement - Migration Guide

## Overview

This guide explains how to migrate your existing POS system to use the new enhanced features. The database schema has been significantly expanded with new models and fields while maintaining backward compatibility.

## Migration Steps

### Step 1: Database Migration

The schema changes need to be applied to your database. Since this is a Prisma-based application:

```bash
# Generate Prisma client with new models
npx prisma generate --schema=./prisma/schema-tenant.prisma

# Create and apply migration
npx prisma migrate dev --name add_pos_enhancements --schema=./prisma/schema-tenant.prisma

# For production
npx prisma migrate deploy --schema=./prisma/schema-tenant.prisma
```

### Step 2: Existing Data Migration

Some existing data may need to be updated to work with new fields:

**Note:** The SQL examples below use PostgreSQL syntax (double quotes for column names). If using a different database, adjust the syntax accordingly.

#### 2.1 Set Default OrderType for Existing Orders

```sql
-- PostgreSQL syntax
-- Set all existing orders to WALK_IN type
UPDATE orders SET "orderType" = 'WALK_IN' WHERE "orderType" IS NULL;

-- MySQL syntax (alternative)
-- UPDATE orders SET orderType = 'WALK_IN' WHERE orderType IS NULL;
```

#### 2.2 Set Default UnitType for Existing OrderItems

```sql
-- PostgreSQL syntax
-- Set default unit type to 'piece' for existing order items
UPDATE order_items SET "unitType" = 'piece' WHERE "unitType" IS NULL;
```

#### 2.3 Migrate Customer Data

```sql
-- PostgreSQL syntax
-- Set default customer type
UPDATE customers SET "customerType" = 'RETAIL' WHERE "customerType" IS NULL;

-- Initialize account balance
UPDATE customers SET "accountBalance" = 0 WHERE "accountBalance" IS NULL;

-- Initialize payment terms
UPDATE customers SET "paymentTerms" = 0 WHERE "paymentTerms" IS NULL;
```

### Step 3: Update Existing API Calls

#### 3.1 Order Creation

**Old API Call:**
```typescript
// Before
POST /api/tenant/orders
{
  "storeId": "store-123",
  "customerId": "customer-456",
  "items": [
    {
      "productId": "prod-789",
      "quantity": 2,
      "price": 10.00
    }
  ],
  "paymentMethod": "pm-cash"
}
```

**New API Call (with enhancements):**
```typescript
// After
POST /api/tenant/orders
{
  "storeId": "store-123",
  "customerId": "customer-456",
  "orderType": "WALK_IN", // NEW: Specify order type
  "items": [
    {
      "productId": "prod-789",
      "quantity": 2,
      "unitType": "piece", // NEW: Optional unit type
      "price": 10.00
    }
  ],
  "paymentMethod": "pm-cash"
}
```

**Dine-In Order:**
```typescript
POST /api/tenant/orders
{
  "storeId": "store-123",
  "customerId": "customer-456",
  "orderType": "DINE_IN", // Dine-in order
  "tableNumber": "T-05", // NEW: Table number
  "guestCount": 4, // NEW: Number of guests
  "items": [...]
}
```

**Delivery Order:**
```typescript
POST /api/tenant/orders
{
  "storeId": "store-123",
  "customerId": "customer-456",
  "orderType": "DELIVERY", // Delivery order
  "deliveryAddress": "123 Main St, Apt 4B", // NEW: Delivery address
  "deliveryFee": 5.00, // NEW: Delivery fee
  "items": [...]
}
```

### Step 4: Backward Compatibility

The new schema maintains backward compatibility:

#### Fields with Defaults
- `orderType`: Defaults to `WALK_IN`
- `unitType`: Defaults to `"piece"`
- `customerType`: Defaults to `"RETAIL"`
- `isSuspended`: Defaults to `false`

#### Optional Fields
All new fields are optional or have defaults, so existing code will continue to work without modification.

#### Existing Refund Flow
The old refund flow using `isRefund` flag still works:

```typescript
// Old refund flow (still works)
POST /api/tenant/orders
{
  "isRefund": true,
  "originalOrderId": "order-123",
  ...
}
```

**New refund flow (recommended):**
```typescript
// New refund API (recommended for new implementations)
POST /api/tenant/refunds
{
  "originalOrderId": "order-123",
  "reason": "CUSTOMER_REQUEST",
  "reasonNotes": "Customer changed mind",
  "restockItems": true,
  "items": [
    {
      "productId": "prod-789",
      "quantity": 1
    }
  ]
}
```

## New Features Usage

### 1. Cash Drawer Management

#### Opening a Shift
```typescript
POST /api/tenant/cash-drawer-sessions
{
  "storeId": "store-123",
  "posDeviceId": "pos-001",
  "employeeId": "emp-456",
  "openingFloat": 200.00
}

// Response
{
  "id": "cds-789",
  "sessionNumber": "CDS-2024-001",
  "openingFloat": 200.00,
  "isOpen": true,
  "openedAt": "2024-01-15T09:00:00Z"
}
```

#### Recording Cash Movement
```typescript
POST /api/tenant/cash-drawer-sessions/cds-789/actions
{
  "actionType": "CASH_IN",
  "amount": 50.00,
  "reason": "Additional float",
  "performedBy": "emp-456"
}
```

#### Closing a Shift
```typescript
PUT /api/tenant/cash-drawer-sessions/cds-789/close
{
  "closingFloat": 1250.00,
  "notes": "All good"
}

// Response includes variance calculation
{
  "id": "cds-789",
  "openingFloat": 200.00,
  "closingFloat": 1250.00,
  "expectedFloat": 1245.00,
  "cashVariance": 5.00, // closingFloat - expectedFloat
  "totalCashSales": 1045.00,
  "isOpen": false,
  "closedAt": "2024-01-15T21:00:00Z"
}
```

### 2. Suspend/Resume Orders

#### Suspend an Order
```typescript
POST /api/tenant/orders/{orderId}/suspend
{
  "suspendedBy": "emp-456"
}
```

#### List Suspended Orders
```typescript
GET /api/tenant/orders?isSuspended=true

// Response
{
  "orders": [
    {
      "id": "order-123",
      "orderNumber": "ORD-001",
      "isSuspended": true,
      "suspendedAt": "2024-01-15T10:30:00Z",
      "items": [...]
    }
  ]
}
```

#### Resume an Order
```typescript
POST /api/tenant/orders/{orderId}/resume
```

### 3. Gift Cards

#### Issue a Gift Card
```typescript
POST /api/tenant/gift-cards
{
  "initialBalance": 100.00,
  "recipientName": "John Doe",
  "recipientEmail": "john@example.com",
  "senderName": "Jane Smith",
  "message": "Happy Birthday!",
  "purchasedOrderId": "order-456"
}

// Response
{
  "id": "gc-789",
  "cardNumber": "GC-2024-001-XXXX",
  "pin": "1234", // Optional
  "initialBalance": 100.00,
  "currentBalance": 100.00,
  "status": "ACTIVE"
}
```

#### Redeem Gift Card
```typescript
POST /api/tenant/gift-cards/{cardNumber}/redeem
{
  "amount": 25.00,
  "orderId": "order-789",
  "pin": "1234" // If required
}

// Response
{
  "success": true,
  "balanceBefore": 100.00,
  "balanceAfter": 75.00,
  "transactionId": "gct-001"
}
```

#### Check Balance
```typescript
GET /api/tenant/gift-cards/{cardNumber}/balance?pin=1234

// Response
{
  "cardNumber": "GC-2024-001-XXXX",
  "currentBalance": 75.00,
  "status": "ACTIVE"
}
```

### 4. Coupons

#### Create a Coupon
```typescript
POST /api/tenant/coupons
{
  "code": "SAVE20",
  "name": "20% Off Sale",
  "couponType": "PERCENTAGE",
  "discountValue": 20.00,
  "minPurchaseAmount": 50.00,
  "maxDiscountAmount": 100.00,
  "startDate": "2024-01-01T00:00:00Z",
  "endDate": "2024-12-31T23:59:59Z",
  "maxUses": 1000,
  "maxUsesPerCustomer": 1
}
```

#### Validate and Apply Coupon
```typescript
POST /api/tenant/coupons/{code}/validate
{
  "orderTotal": 100.00,
  "customerId": "customer-123"
}

// Response
{
  "valid": true,
  "discountAmount": 20.00,
  "message": "Coupon applied successfully"
}
```

#### Use Coupon in Order
```typescript
POST /api/tenant/orders
{
  "appliedCouponCode": "SAVE20", // NEW: Apply coupon
  "items": [...],
  ...
}
```

### 5. Loyalty Program

#### Create Loyalty Tiers
```typescript
POST /api/tenant/loyalty-tiers
{
  "name": "Gold",
  "minPoints": 1000,
  "minSpent": 500.00,
  "pointsMultiplier": 1.5, // 50% bonus points
  "discountPercent": 5.0, // 5% discount
  "color": "#FFD700",
  "sortOrder": 2
}
```

#### Track Points on Order
```typescript
// After order completion, automatically:
POST /api/tenant/loyalty-transactions
{
  "customerId": "customer-123",
  "orderId": "order-456",
  "type": "EARN",
  "points": 50, // Based on order total
  "pointsBefore": 100,
  "pointsAfter": 150,
  "description": "Earned from order ORD-2024-001"
}
```

#### Redeem Points
```typescript
POST /api/tenant/loyalty-transactions
{
  "customerId": "customer-123",
  "orderId": "order-789",
  "type": "REDEEM",
  "points": -50, // Negative for redemption
  "pointsBefore": 150,
  "pointsAfter": 100,
  "description": "Redeemed 50 points for $5 discount"
}
```

### 6. Batch/Lot Tracking

#### Register a Batch
```typescript
POST /api/tenant/inventory-batches
{
  "productId": "prod-123",
  "storeId": "store-456",
  "batchNumber": "BATCH-2024-001",
  "initialQuantity": 100,
  "currentQuantity": 100,
  "manufacturedDate": "2024-01-01",
  "expiryDate": "2025-01-01",
  "costPerUnit": 5.00
}
```

#### Use Batch in Order (FIFO)
```typescript
POST /api/tenant/orders
{
  "items": [
    {
      "productId": "prod-123",
      "quantity": 10,
      "batchNumber": "BATCH-2024-001" // NEW: Track which batch was sold
    }
  ]
}
```

#### Check Expiring Batches
```typescript
GET /api/tenant/inventory-batches/expiring?days=30

// Response
{
  "batches": [
    {
      "id": "batch-789",
      "batchNumber": "BATCH-2024-001",
      "productId": "prod-123",
      "currentQuantity": 90,
      "expiryDate": "2025-01-01",
      "daysUntilExpiry": 25
    }
  ]
}
```

### 7. Kitchen Tickets (F&B)

#### Create Kitchen Ticket
```typescript
// Automatically created when order is placed
POST /api/tenant/kitchen-tickets
{
  "orderId": "order-123",
  "orderItemId": "item-456",
  "ticketNumber": "KT-001",
  "productName": "Burger",
  "quantity": 2,
  "modifiers": JSON.stringify([
    { name: "Extra Cheese", price: 1.50 },
    { name: "No Onions", price: 0 }
  ]),
  "specialInstructions": "Well done",
  "station": "Grill"
}
```

#### Update Ticket Status
```typescript
PUT /api/tenant/kitchen-tickets/{id}/status
{
  "status": "PREPARING"
}

// Then
PUT /api/tenant/kitchen-tickets/{id}/status
{
  "status": "READY"
}
```

#### Get Tickets for Station
```typescript
GET /api/tenant/kitchen-tickets?station=Grill&status=NEW

// For Kitchen Display System (KDS)
```

### 8. Delivery Orders

#### Create Delivery Order
```typescript
POST /api/tenant/delivery-orders
{
  "orderId": "order-123",
  "deliveryAddress": "123 Main St, Apt 4B",
  "deliveryCity": "Jakarta",
  "recipientName": "John Doe",
  "recipientPhone": "+62812345678",
  "deliveryFee": 15000, // IDR
  "estimatedTime": "2024-01-15T14:00:00Z"
}
```

#### Assign Driver
```typescript
PUT /api/tenant/delivery-orders/{id}/assign
{
  "driverName": "Driver Name",
  "driverPhone": "+628123456789",
  "vehicleNumber": "B 1234 XYZ"
}
```

#### Track Delivery
```typescript
PUT /api/tenant/delivery-orders/{id}/location
{
  "currentLat": -6.2088,
  "currentLng": 106.8456,
  "status": "IN_TRANSIT"
}
```

## Testing the Migration

### 1. Test Existing Functionality

```bash
# Test old order creation still works
POST /api/tenant/orders
{
  "storeId": "...",
  "items": [...]
}
# Should still work with WALK_IN as default
```

### 2. Test New Features

```bash
# Test new order types
POST /api/tenant/orders
{
  "orderType": "DINE_IN",
  "tableNumber": "T-01",
  ...
}

# Test suspend/resume
POST /api/tenant/orders/{id}/suspend
POST /api/tenant/orders/{id}/resume

# Test gift cards
POST /api/tenant/gift-cards
POST /api/tenant/gift-cards/{cardNumber}/redeem
```

### 3. Test Cash Drawer

```bash
# Open shift
POST /api/tenant/cash-drawer-sessions

# Make sales
POST /api/tenant/orders

# Close shift
PUT /api/tenant/cash-drawer-sessions/{id}/close

# Check variance
```

## Common Migration Issues

### Issue 1: Unique Constraint Violations

**Problem:** Existing data might violate new unique constraints.

**Solution:**
```sql
-- Check for duplicate barcodes
SELECT barcode, COUNT(*) 
FROM products 
WHERE barcode IS NOT NULL 
GROUP BY barcode 
HAVING COUNT(*) > 1;

-- Fix duplicates by appending variant ID
UPDATE products 
SET barcode = barcode || '-' || id 
WHERE id IN (...);
```

### Issue 2: Missing Required Relations

**Problem:** New foreign key constraints require data that doesn't exist.

**Solution:** All new relations are optional (nullable), so this shouldn't be an issue.

### Issue 3: Enum Type Mismatches

**Problem:** TypeScript types not matching Prisma types.

**Solution:**
```bash
# Regenerate Prisma client
npx prisma generate --schema=./prisma/schema-tenant.prisma

# Restart TypeScript server in IDE
```

## Rollback Plan

If migration fails, you can roll back:

```bash
# Rollback last migration
npx prisma migrate resolve --rolled-back {migration_name} --schema=./prisma/schema-tenant.prisma

# Drop new columns/tables manually if needed
ALTER TABLE orders DROP COLUMN IF EXISTS "orderType";
DROP TABLE IF EXISTS cash_drawer_sessions;
-- etc.
```

## Performance Considerations

### Indexes
All new foreign keys have indexes added automatically. Additional indexes to consider:

```sql
-- If querying by order type frequently
CREATE INDEX idx_orders_order_type ON orders("orderType");

-- If querying by suspended status
CREATE INDEX idx_orders_is_suspended ON orders("isSuspended");

-- If querying gift cards by status
CREATE INDEX idx_gift_cards_status ON gift_cards(status);
```

### Query Optimization
- Use `select` to fetch only needed fields
- Use `include` judiciously to avoid N+1 queries
- Consider implementing pagination for large datasets
- Use Redis for caching frequently accessed data

## Next Steps

After successful migration:

1. ✅ Database migration complete
2. Implement new API endpoints (see POS_FEATURE_REVIEW.md)
3. Update frontend to use new features
4. Configure payment gateways
5. Set up receipt templates
6. Train staff on new features
7. Monitor system performance
8. Gather user feedback

## Support

For migration issues:
1. Check logs: `npx prisma migrate status`
2. Review schema: `npx prisma studio`
3. Consult Prisma docs: https://www.prisma.io/docs/
4. Check GitHub issues: [Repository Issues](https://github.com/wehaindo/pos-saas/issues)

## Conclusion

This migration guide provides a comprehensive approach to updating your POS system with new enhanced features while maintaining backward compatibility. Follow the steps carefully and test thoroughly before deploying to production.
