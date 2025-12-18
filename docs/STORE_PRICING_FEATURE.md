# Store-Specific Pricing Feature

## Overview

This feature enables setting different prices, costs, and inventory thresholds for products and product variants on a per-store basis. Each store can have unique pricing while maintaining a base price for backward compatibility and fallback scenarios.

## Architecture

### Database Models

#### ProductStorePrice
Stores store-specific pricing for base products.

**Fields:**
- `id` (TEXT, Primary Key): Unique identifier
- `productId` (TEXT, Foreign Key): Reference to Product
- `storeId` (TEXT, Foreign Key): Reference to Store
- `price` (DECIMAL(10,2), Required): Store-specific price
- `cost` (DECIMAL(10,2), Optional): Store-specific cost
- `compareAtPrice` (DECIMAL(10,2), Optional): Store-specific compare-at price (for discounts)
- `lowStockThreshold` (INTEGER, Optional): Store-specific low stock threshold
- `isActive` (BOOLEAN, Default: true): Whether this price is currently active
- `createdAt` (TIMESTAMP): Creation timestamp
- `updatedAt` (TIMESTAMP): Last update timestamp

**Constraints:**
- Unique constraint on `(productId, storeId)` - One price per product per store
- Foreign key to products with CASCADE delete
- Foreign key to stores with CASCADE delete

**Indexes:**
- `productId` - Query products by ID
- `storeId` - Query prices by store
- `isActive` - Filter active prices

#### ProductVariantStorePrice
Stores store-specific pricing for product variant combinations.

**Fields:**
- `id` (TEXT, Primary Key): Unique identifier
- `variantCombinationId` (TEXT, Foreign Key): Reference to ProductVariantCombination
- `storeId` (TEXT, Foreign Key): Reference to Store
- `price` (DECIMAL(10,2), Required): Store-specific variant price
- `cost` (DECIMAL(10,2), Optional): Store-specific variant cost
- `stock` (INTEGER, Optional): Store-specific stock level
- `lowStockThreshold` (INTEGER, Optional): Store-specific low stock threshold
- `isActive` (BOOLEAN, Default: true): Whether this price is currently active
- `createdAt` (TIMESTAMP): Creation timestamp
- `updatedAt` (TIMESTAMP): Last update timestamp

**Constraints:**
- Unique constraint on `(variantCombinationId, storeId)` - One price per variant per store
- Foreign key to product_variant_combinations with CASCADE delete
- Foreign key to stores with CASCADE delete

**Indexes:**
- `variantCombinationId` - Query variants by ID
- `storeId` - Query prices by store
- `isActive` - Filter active prices

### Relations

```
Product (1) ----< (M) ProductStorePrice (M) >---- (1) Store
ProductVariantCombination (1) ----< (M) ProductVariantStorePrice (M) >---- (1) Store
```

## Price Resolution Logic

When displaying or calculating prices, use the following priority:

```typescript
function getEffectivePrice(product, storeId) {
  // 1. Try store-specific active price
  const storePrice = product.storePrices.find(
    sp => sp.storeId === storeId && sp.isActive
  )
  if (storePrice) {
    return {
      price: storePrice.price,
      cost: storePrice.cost ?? product.cost,
      compareAtPrice: storePrice.compareAtPrice ?? product.compareAtPrice,
      lowStockThreshold: storePrice.lowStockThreshold ?? product.lowStockThreshold
    }
  }
  
  // 2. Fallback to base product price
  return {
    price: product.price,
    cost: product.cost,
    compareAtPrice: product.compareAtPrice,
    lowStockThreshold: product.lowStockThreshold
  }
}
```

## Migration

### Running the Migration

```powershell
# Run via PowerShell
.\migrate-product-store-pricing.ps1

# Or via batch file
migrate-product-store-pricing.bat
```

### What the Migration Does

1. Connects to all tenant databases from `tenant-dbs.json`
2. For each tenant:
   - Checks if `product_store_prices` table exists
   - If not, creates the table with all columns, constraints, and indexes
   - Checks if `product_variant_store_prices` table exists
   - If not, creates the table with all columns, constraints, and indexes
3. Reports success/failure count

### Migration Safety

- ✅ **Idempotent**: Can run multiple times safely
- ✅ **Non-destructive**: Doesn't modify existing data
- ✅ **Backward compatible**: Existing products continue to use base prices
- ✅ **Table checks**: Only creates tables if they don't exist

## Usage Examples

### Setting Store-Specific Price

```typescript
// Create a store-specific price for a product
await prisma.productStorePrice.create({
  data: {
    productId: 'prod_123',
    storeId: 'store_downtown',
    price: 29.99,
    cost: 15.00,
    compareAtPrice: 39.99,
    lowStockThreshold: 5
  }
})
```

### Setting Variant Store Price

```typescript
// Create a store-specific price for a product variant
await prisma.productVariantStorePrice.create({
  data: {
    variantCombinationId: 'variant_123',
    storeId: 'store_downtown',
    price: 34.99,
    cost: 18.00,
    stock: 50,
    lowStockThreshold: 10
  }
})
```

### Querying Products with Store Prices

```typescript
// Get product with its store-specific prices
const product = await prisma.product.findUnique({
  where: { id: productId },
  include: {
    storePrices: {
      where: {
        storeId: currentStoreId,
        isActive: true
      }
    }
  }
})

// Calculate effective price
const effectivePrice = product.storePrices[0]?.price ?? product.price
```

### Bulk Price Update for Store

```typescript
// Update prices for multiple products in a store
const updates = [
  { productId: 'prod_1', price: 19.99 },
  { productId: 'prod_2', price: 24.99 },
  { productId: 'prod_3', price: 29.99 }
]

await Promise.all(
  updates.map(update =>
    prisma.productStorePrice.upsert({
      where: {
        productId_storeId: {
          productId: update.productId,
          storeId: 'store_downtown'
        }
      },
      create: {
        productId: update.productId,
        storeId: 'store_downtown',
        price: update.price
      },
      update: {
        price: update.price
      }
    })
  )
)
```

### Deactivating Store Price

```typescript
// Deactivate a store-specific price (falls back to base price)
await prisma.productStorePrice.update({
  where: {
    productId_storeId: {
      productId: 'prod_123',
      storeId: 'store_downtown'
    }
  },
  data: {
    isActive: false
  }
})
```

## Use Cases

### 1. Regional Pricing
Different stores in different regions have different operating costs and market rates.

**Example:**
- Downtown Store: $39.99 (high rent area)
- Suburban Store: $29.99 (lower costs)
- Online Store: $24.99 (no physical location costs)

### 2. Promotional Pricing
Run store-specific promotions without affecting other locations.

**Example:**
- New Store Opening: 25% discount on all products
- Seasonal Promotion: Beach stores higher prices in summer
- Clearance: One location clearing inventory at reduced prices

### 3. Franchise Model
Each franchisee sets their own prices while maintaining inventory control.

**Example:**
- Franchise A: Sets prices based on local competition
- Franchise B: Premium pricing in affluent area
- Corporate Store: Standard pricing

### 4. Multi-Currency Support
Different stores in different countries with different currencies.

**Example:**
- US Store: $29.99 USD
- UK Store: £24.99 GBP
- EU Store: €27.99 EUR

### 5. Competitive Pricing
Match local competition on a per-store basis.

**Example:**
- Store A: Competitor nearby selling for $25, match it
- Store B: No competition, maintain standard $30 price
- Store C: Multiple competitors, aggressive $22 pricing

## API Integration

### Recommended API Endpoints

```typescript
// Get product with effective price for current store
GET /api/tenant/products/:id?storeId=store_123

// Set store-specific price
POST /api/tenant/products/:id/store-prices
Body: { storeId, price, cost, compareAtPrice, lowStockThreshold }

// Update store-specific price
PUT /api/tenant/products/:id/store-prices/:storePriceId
Body: { price, cost, compareAtPrice, lowStockThreshold, isActive }

// Delete store-specific price
DELETE /api/tenant/products/:id/store-prices/:storePriceId

// Get all store prices for a product
GET /api/tenant/products/:id/store-prices

// Bulk update prices for a store
POST /api/tenant/stores/:id/bulk-price-update
Body: { products: [{ productId, price, cost }] }

// Get price comparison across stores
GET /api/tenant/products/:id/price-comparison
```

## UI Considerations

### Product Form Enhancements
- Add "Store Pricing" section in product edit form
- Show list of stores with custom prices
- Display base price vs. store prices
- Add quick actions: "Copy base price", "Apply to all stores"

### Visual Indicators
- Badge/icon showing "Custom Price" on products
- Color coding: Green = cheaper than base, Red = more expensive
- Percentage difference from base price

### Bulk Operations
- Bulk price adjustment tool
- Import/export store prices via CSV
- Apply percentage increase/decrease to all products in a store

### Reports
- Price comparison report across stores
- Margin analysis by store
- Products without store-specific prices

## Data Integrity

### Constraints Enforced
- ✅ One price per product per store (unique constraint)
- ✅ One price per variant per store (unique constraint)
- ✅ Automatic deletion of store prices when product is deleted (CASCADE)
- ✅ Automatic deletion of store prices when store is deleted (CASCADE)

### Data Validation Rules
1. Price must be positive decimal
2. Cost must be positive decimal (if provided)
3. CompareAtPrice should be >= price (for discount calculations)
4. LowStockThreshold must be >= 0
5. StoreId and ProductId/VariantId must exist

## Performance Considerations

### Indexes Created
```sql
-- Product Store Prices
CREATE INDEX "product_store_prices_productId_idx" ON product_store_prices("productId");
CREATE INDEX "product_store_prices_storeId_idx" ON product_store_prices("storeId");
CREATE INDEX "product_store_prices_isActive_idx" ON product_store_prices("isActive");

-- Variant Store Prices
CREATE INDEX "product_variant_store_prices_variantCombinationId_idx" ON product_variant_store_prices("variantCombinationId");
CREATE INDEX "product_variant_store_prices_storeId_idx" ON product_variant_store_prices("storeId");
CREATE INDEX "product_variant_store_prices_isActive_idx" ON product_variant_store_prices("isActive");
```

### Query Optimization Tips
1. **Always include storeId** in WHERE clause when querying prices
2. **Use isActive filter** to exclude inactive prices
3. **Limit results** when displaying price comparisons
4. **Cache effective prices** in application layer for frequently accessed products
5. **Use SELECT specific columns** instead of SELECT *

## Testing Checklist

- [ ] Create product with base price only
- [ ] Set store-specific price for Store A
- [ ] Verify Store A displays custom price
- [ ] Verify Store B displays base price
- [ ] Update store-specific price
- [ ] Deactivate store price, verify fallback to base
- [ ] Delete product, verify cascade delete of store prices
- [ ] Delete store, verify cascade delete of store prices
- [ ] Test variant store prices
- [ ] Test bulk price updates
- [ ] Test price comparison queries
- [ ] Test orders using correct store prices
- [ ] Test invoices reflecting store prices
- [ ] Verify indexes improve query performance
- [ ] Test concurrent price updates
- [ ] Test edge cases (negative prices, very large prices, etc.)

## Backward Compatibility

### Existing Code
All existing code continues to work without changes:
- Products without store prices use base price
- Existing queries return products with base prices
- Orders and invoices continue to work

### Migration Path
1. ✅ Run migration to create tables (no data changes)
2. ✅ Existing products continue using base prices
3. ✅ Gradually add store-specific prices as needed
4. ✅ No breaking changes to existing functionality

## Troubleshooting

### Store price not applying
**Check:**
- Is `isActive` set to true?
- Is the `storeId` correct?
- Is the query including the `storePrices` relation?

### Performance issues
**Check:**
- Are indexes created properly?
- Are you filtering by `storeId` and `isActive`?
- Are you limiting results?
- Consider caching frequently accessed prices

### Data integrity issues
**Check:**
- Foreign key constraints are working
- Unique constraints preventing duplicates
- CASCADE delete is configured correctly

## Future Enhancements

### Potential Features
1. **Time-based pricing**: Schedule price changes
2. **Customer-specific pricing**: Different prices for different customer segments
3. **Quantity-based pricing**: Bulk discounts per store
4. **Dynamic pricing**: AI-driven price optimization
5. **Price history**: Track all price changes over time
6. **Price approval workflow**: Require approval for price changes
7. **Price synchronization**: Auto-sync prices from external systems
8. **Multi-currency conversion**: Automatic currency conversion
9. **Tax-inclusive pricing**: Store prices include tax calculations
10. **Price rounding rules**: Round to nearest .99 or .95

## Related Documentation

- [Product Management API](./PRODUCT_API.md)
- [Store Management](./STORE_MANAGEMENT.md)
- [Inventory Management](./INVENTORY_MANAGEMENT.md)
- [Multi-Tenancy Architecture](./MULTI_TENANCY.md)
- [Database Schema](./DATABASE_SCHEMA.md)

## Support

For questions or issues:
1. Check this documentation
2. Review migration logs for errors
3. Verify Prisma schema is up to date
4. Check tenant database connections
5. Review API error responses

## Version History

- **v1.0.0** (Current): Initial implementation
  - ProductStorePrice model
  - ProductVariantStorePrice model
  - Migration scripts
  - Tenant database manager updates
  - Documentation
