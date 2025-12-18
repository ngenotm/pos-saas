# Stock Display Refactor

## Overview
Refactored the products page to properly use the inventory transaction system as the source of truth for stock levels.

## Changes Made

### 1. API Endpoint (`app/api/tenant/products/route.ts`)

**Before:**
```typescript
// Calculate stock from inventory or variant combinations
const productsWithStock = products.map(product => {
  let calculatedStock = 0
  
  if (product.variantCombinations && product.variantCombinations.length > 0) {
    calculatedStock = product.variantCombinations.reduce((sum, combo) => {
      return sum + (combo.stock || 0)
    }, 0)
  } else if (Array.isArray(product.inventory)) {
    // Sum up inventory quantities across all stores or filtered store
    calculatedStock = product.inventory.reduce((sum, inv) => sum + inv.quantity, 0)
  }
  
  return {
    ...product,
    stock: calculatedStock,
  }
})
```

**After:**
```typescript
// Calculate stock: use database stock (maintained by transactions) or sum from variant combinations
const productsWithStock = products.map(product => {
  let calculatedStock = 0
  
  // If product has variant combinations, sum up their stock (each variant has its own stock)
  if (product.variantCombinations && product.variantCombinations.length > 0) {
    calculatedStock = product.variantCombinations.reduce((sum, combo) => {
      return sum + (combo.stock || 0)
    }, 0)
  } else {
    // For simple products, use the stock field (maintained by inventory transactions)
    calculatedStock = product.stock || 0
  }
  
  return {
    ...product,
    stock: calculatedStock,
  }
})
```

**What Changed:**
- For simple products (no variants): Now uses `product.stock` field directly instead of calculating from `inventory` array
- For products with variants: Still sums up variant stock (as each variant has its own stock tracking)
- The `product.stock` field is maintained by the inventory transaction system

### 2. Frontend Page (`app/dashboard/products/page.tsx`)

**Before:**
```typescript
// Helper function to get stock from inventory or variant combinations
const getInventoryStock = (product: Product): number => {
  if (product.variantCombinations && product.variantCombinations.length > 0) {
    return product.variantCombinations.reduce((sum, combo) => {
      return sum + (combo.stock || 0)
    }, 0)
  }
  
  if (!product.inventory || product.inventory.length === 0) {
    return 0
  }
  return product.inventory.reduce((sum, inv) => sum + inv.quantity, 0)
}

// Usage:
<Badge variant={getStockBadgeVariant(getInventoryStock(product))}>
  {getInventoryStock(product)}
</Badge>
```

**After:**
```typescript
// Removed getInventoryStock function entirely

// Usage:
<Badge variant={getStockBadgeVariant(product.stock)}>
  {product.stock}
</Badge>
```

**What Changed:**
- Removed the `getInventoryStock` helper function completely
- Now directly uses `product.stock` which comes from the API
- Simplified the code significantly
- Updated tooltip to reflect that stock is maintained by inventory transactions

## Why This Matters

### Source of Truth
The inventory transaction system is the authoritative source for stock levels:
- Every stock change creates an `InventoryTransaction` record
- The `product.stock` and `productVariantCombination.stock` fields are updated atomically with transaction creation
- Stock is calculated as: `previousStock + IN transactions - OUT transactions`

### Previous Problems
1. **Inconsistency**: The `inventory` table was being used for display, but stock updates were happening on the `product` table
2. **Confusion**: Multiple places calculating stock differently
3. **Zero Stock Bug**: Products showed zero stock because the `inventory` array was empty, even though `product.stock` had the correct value

### Current Solution
1. **API**: Returns the correct `stock` field (from database, maintained by transactions)
2. **Frontend**: Displays the `stock` field directly without recalculation
3. **Consistency**: All stock displays now show the same value from the transaction system

## Stock Flow

```
┌─────────────────────────────────────────────────────────────┐
│                    Inventory Transaction                     │
│                                                              │
│  Purchase Order Receipt → updateStockWithTransaction()      │
│  Sales Order Delivery   → updateStockWithTransaction()      │
│  Stock Adjustment       → updateStockWithTransaction()      │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐  │
│  │ 1. Get current stock from product.stock              │  │
│  │ 2. Calculate new stock (IN = +qty, OUT = -qty)       │  │
│  │ 3. Update product.stock = newStock                   │  │
│  │ 4. Create InventoryTransaction record                │  │
│  └──────────────────────────────────────────────────────┘  │
│                                                              │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                   Product Stock Display                      │
│                                                              │
│  API: GET /api/tenant/products                              │
│  ├─ Simple product: return product.stock                    │
│  └─ Product with variants: sum variantCombination.stock     │
│                                                              │
│  Frontend: Display product.stock directly                   │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

## Related Files

### Core Inventory System
- `lib/inventory-helpers.ts` - Helper functions for stock management
  - `calculateStockFromTransactions()` - Calculate from transaction history
  - `updateStockWithTransaction()` - **Main function for all stock changes**
  - `syncStockFromTransactions()` - Reconcile discrepancies
  - `getCurrentStock()` - Get current stock from database

### Stock Operations
- `app/api/tenant/purchase-orders/[id]/receive/route.ts` - Uses `updateStockWithTransaction()`
- `app/api/tenant/sales-orders/[id]/deliver/route.ts` - Uses `updateStockWithTransaction()`
- `app/api/tenant/inventory/reconcile/route.ts` - Stock reconciliation

### Display
- `app/api/tenant/products/route.ts` - Returns correct stock values
- `app/dashboard/products/page.tsx` - Displays stock values
- `app/dashboard/sales-orders/[id]/deliver/page.tsx` - Shows available stock

## Best Practices

### ✅ DO
- Use `updateStockWithTransaction()` for all stock changes
- Display `product.stock` directly in the UI
- Trust the stock value from the database
- Run reconciliation if stock seems incorrect

### ❌ DON'T
- Manually calculate stock from `inventory` array
- Update `product.stock` without creating a transaction
- Use the `inventory` table for stock display
- Skip the `updateStockWithTransaction()` helper

## Troubleshooting

If stock shows zero or incorrect values:

1. **Check transactions exist:**
   ```
   GET /api/tenant/products/[id]/diagnose-stock?tenantId=xxx
   ```

2. **Create missing transactions:**
   ```
   POST /api/tenant/inventory/migrate-transactions
   Body: {"tenantId": "xxx"}
   ```

3. **Reconcile stock:**
   ```
   POST /api/tenant/inventory/reconcile
   Body: {"tenantId": "xxx"}
   ```

See `docs/TROUBLESHOOTING_ZERO_STOCK.md` for complete guide.

## Migration Notes

### Historical Data
If you have products that were created before the inventory transaction system:
1. Run the migration script to create missing transactions
2. Run reconciliation to sync stock values
3. Stock should now display correctly

### Store Filtering
The previous system supported filtering stock by store using the `inventory` array. With the new system:
- Stock is tracked globally in `product.stock`
- Store-specific stock tracking can be added via `InventoryTransaction.storeId`
- For multi-store stock views, use transaction aggregation by store

## Summary

**Key Takeaway:** The `product.stock` field is the single source of truth for stock levels, maintained automatically by the inventory transaction system. Display it directly without recalculation.
