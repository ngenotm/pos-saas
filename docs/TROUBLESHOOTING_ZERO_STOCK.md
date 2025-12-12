# Troubleshooting: Product Stock Shows Zero

## Problem
You have products that show zero stock even though you've received them via purchase orders.

## Root Causes

### 1. Missing Inventory Transactions
- Purchase orders were received before the inventory transaction system was implemented
- Inventory transactions were not created during PO receipt
- System error during stock update

### 2. Stock Discrepancy
- Database stock doesn't match calculated stock from transactions
- Manual stock adjustments not recorded
- Data migration issues

### 3. Product Configuration
- Product has `trackInventory` set to `false`
- Product variants exist but stock is tracked at variant level

## Diagnostic Steps

### Step 1: Check Product Details

**API Call:**
```http
GET /api/tenant/products/[productId]/diagnose-stock?tenantId=xxx
```

**What it shows:**
- Current database stock
- Calculated stock from transactions
- All inventory transactions
- Purchase orders with/without transactions
- Sales orders with/without transactions
- Specific issues and recommendations

### Step 2: Review Response

The response will tell you:
```json
{
  "product": {
    "databaseStock": 0,
    "calculatedStock": 0,
    "hasDiscrepancy": false
  },
  "transactions": {
    "total": 0,
    "items": []
  },
  "purchaseOrders": {
    "total": 2,
    "withMissingTransactions": 2,
    "items": [
      {
        "poNumber": "PO-2024-001",
        "receivedQty": 100,
        "transactedQty": 0,
        "missingQty": 100,
        "hasMissingTransactions": true
      }
    ]
  },
  "issues": {
    "hasDiscrepancy": false,
    "hasMissingPOTransactions": true,
    "noTransactions": true
  },
  "recommendations": [
    "Run migration to create missing transactions",
    "Run stock reconciliation"
  ]
}
```

## Solutions

### Solution 1: Create Missing Transactions (Most Common)

If diagnosis shows `hasMissingPOTransactions: true`:

**API Call:**
```http
POST /api/tenant/inventory/migrate-transactions
Content-Type: application/json

{
  "tenantId": "your-tenant-id"
}
```

**What it does:**
- Scans all purchase orders with `receivedQty > 0`
- Checks if inventory transactions exist
- Creates missing transactions for the difference
- Updates transaction history

**Expected Result:**
```json
{
  "message": "Successfully created 5 missing inventory transactions",
  "created": 5,
  "results": [
    {
      "type": "purchase_order",
      "reference": "PO-2024-001",
      "quantity": 100,
      "transactionId": "txn_xxx"
    }
  ],
  "nextStep": "Run stock reconciliation to verify"
}
```

### Solution 2: Reconcile Stock

If diagnosis shows `hasDiscrepancy: true`:

**API Call:**
```http
POST /api/tenant/inventory/reconcile
Content-Type: application/json

{
  "tenantId": "your-tenant-id"
}
```

**What it does:**
- Calculates correct stock from all transactions
- Compares with database stock
- Updates database to match calculated stock

**Expected Result:**
```json
{
  "message": "Successfully reconciled 3 items",
  "reconciled": 3,
  "totalAdjusted": 150,
  "results": [
    {
      "type": "product",
      "name": "Widget A",
      "sku": "WID-001",
      "previousStock": 0,
      "newStock": 100,
      "difference": 100
    }
  ]
}
```

### Solution 3: Check Product Configuration

Verify product settings:
```sql
SELECT 
  id,
  name,
  sku,
  trackInventory,
  stock
FROM products
WHERE id = 'your-product-id'
```

If `trackInventory` is `false`, the system won't track stock for this product.

**Fix:**
```http
PATCH /api/tenant/products/[productId]
Content-Type: application/json

{
  "trackInventory": true
}
```

### Solution 4: Manual Stock Adjustment

If the product truly has no history, create an initial transaction:

```http
POST /api/tenant/inventory
Content-Type: application/json

{
  "tenantId": "xxx",
  "productId": "prod_xxx",
  "storeId": "store_xxx",
  "type": "IN",
  "quantity": 100,
  "reason": "Initial stock",
  "notes": "Setting initial inventory count"
}
```

## Complete Workflow

```mermaid
graph TD
    A[Product shows zero stock] --> B[Diagnose: GET /api/tenant/products/ID/diagnose-stock]
    B --> C{Has missing<br/>transactions?}
    C -->|Yes| D[Migrate: POST /api/tenant/inventory/migrate-transactions]
    C -->|No| E{Has<br/>discrepancy?}
    D --> F[Reconcile: POST /api/tenant/inventory/reconcile]
    E -->|Yes| F
    E -->|No| G{No<br/>transactions<br/>at all?}
    F --> H[Verify stock is correct]
    G -->|Yes| I[Create PO and receive OR<br/>Manual adjustment]
    G -->|No| J[Check trackInventory setting]
```

## Prevention

### 1. Always Use Helper Functions

In your code, always use:
```typescript
import { updateStockWithTransaction } from '@/lib/inventory-helpers'

// When receiving PO items
await updateStockWithTransaction(tenantDb, {
  productId,
  type: 'IN',
  quantity: qty,
  reason: 'Purchase order received',
  referenceNumber: poNumber
})
```

Never directly update stock:
```typescript
// ❌ Don't do this
await tenantDb.product.update({
  data: { stock: { increment: qty } }
})
```

### 2. Run Regular Reconciliation

Set up a cron job to reconcile daily:
```typescript
// Daily at 2 AM
cron.schedule('0 2 * * *', async () => {
  await fetch('/api/tenant/inventory/reconcile', {
    method: 'POST',
    body: JSON.stringify({ tenantId })
  })
})
```

### 3. Monitor Transaction Creation

Log warnings when PO/SO operations don't create transactions:
```typescript
if (receivedQty > 0 && !transactionCreated) {
  logger.warn('PO received but no transaction created', {
    poNumber,
    productId,
    receivedQty
  })
}
```

## Command Line Tools

If you prefer command line:

### Diagnose Product
```bash
node scripts/diagnose-product-stock.js <userId> <tenantId> <productId>
```

### Create Missing Transactions
```bash
node scripts/create-missing-transactions.js <userId> <tenantId>
```

### Reconcile Stock
```bash
node scripts/reconcile-stock.js <userId> <tenantId>
```

## Example: Complete Fix

Let's say you have Product X with zero stock but PO-001 received 100 units.

**Step 1: Diagnose**
```bash
curl GET /api/tenant/products/prod_X/diagnose-stock?tenantId=t123
```

Result: Shows 100 units received but 0 transactions

**Step 2: Create Missing Transactions**
```bash
curl -X POST /api/tenant/inventory/migrate-transactions \
  -H "Content-Type: application/json" \
  -d '{"tenantId":"t123"}'
```

Result: Creates 1 transaction for 100 units

**Step 3: Reconcile**
```bash
curl -X POST /api/tenant/inventory/reconcile \
  -H "Content-Type: application/json" \
  -d '{"tenantId":"t123"}'
```

Result: Updates product stock from 0 to 100

**Step 4: Verify**
```bash
curl GET /api/tenant/products/prod_X/diagnose-stock?tenantId=t123
```

Result: Shows stock is now correct

## FAQ

### Q: Why does this happen?
**A:** Usually because purchase orders were received before the inventory transaction system was fully implemented, or there was an error during the stock update process.

### Q: Will this affect my financial records?
**A:** No, this only affects inventory tracking. Financial transactions (journal entries) are separate and not affected.

### Q: Can I lose data?
**A:** No, the migration and reconciliation processes only create missing transactions and correct stock levels. They don't delete any data.

### Q: How often should I reconcile?
**A:** Daily is recommended, or at minimum weekly. After bulk imports or system updates, run it immediately.

### Q: What if reconciliation doesn't fix it?
**A:** Check:
1. Product has `trackInventory = true`
2. Product doesn't have variants (if it does, check variant stock)
3. Run the diagnose endpoint to see specific issues

### Q: Can I run this on production?
**A:** Yes, but test on a staging environment first. The operations are safe but it's good practice.

## Support

If issues persist after following this guide:
1. Run the diagnostic endpoint and save the output
2. Check application logs for errors
3. Verify database connectivity
4. Contact support with diagnostic output

## Summary

For most "stock shows zero" issues:
1. **Diagnose**: `GET /products/[id]/diagnose-stock`
2. **Migrate**: `POST /inventory/migrate-transactions`
3. **Reconcile**: `POST /inventory/reconcile`
4. **Verify**: Check product stock is correct

This should resolve 95% of stock discrepancy issues.
