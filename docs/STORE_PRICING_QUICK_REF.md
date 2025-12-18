# Store Pricing - Quick Reference

## Quick Start

### 1. Run Migration (One Time)
```powershell
.\migrate-product-store-pricing.ps1
```

### 2. Price Resolution Priority
```
Store-Specific Price (if exists & active) → Base Product Price
```

## Common Operations

### Set Store Price
```typescript
await prisma.productStorePrice.create({
  data: {
    productId: 'prod_123',
    storeId: 'store_downtown',
    price: 29.99,
    cost: 15.00
  }
})
```

### Get Product with Store Price
```typescript
const product = await prisma.product.findUnique({
  where: { id: productId },
  include: {
    storePrices: {
      where: { storeId: currentStoreId, isActive: true }
    }
  }
})

const price = product.storePrices[0]?.price ?? product.price
```

### Update Store Price
```typescript
await prisma.productStorePrice.update({
  where: {
    productId_storeId: {
      productId: 'prod_123',
      storeId: 'store_downtown'
    }
  },
  data: { price: 34.99 }
})
```

### Deactivate Store Price (Fallback to Base)
```typescript
await prisma.productStorePrice.update({
  where: {
    productId_storeId: {
      productId: 'prod_123',
      storeId: 'store_downtown'
    }
  },
  data: { isActive: false }
})
```

### Bulk Update Store Prices
```typescript
const prices = [
  { productId: 'prod_1', price: 19.99 },
  { productId: 'prod_2', price: 24.99 }
]

await Promise.all(
  prices.map(p =>
    prisma.productStorePrice.upsert({
      where: {
        productId_storeId: {
          productId: p.productId,
          storeId: 'store_downtown'
        }
      },
      create: {
        productId: p.productId,
        storeId: 'store_downtown',
        price: p.price
      },
      update: { price: p.price }
    })
  )
)
```

## Models Overview

### ProductStorePrice
```typescript
{
  id: string              // Primary key
  productId: string       // FK to Product
  storeId: string         // FK to Store
  price: number           // Required
  cost?: number           // Optional
  compareAtPrice?: number // Optional
  lowStockThreshold?: number
  isActive: boolean       // Default: true
  createdAt: Date
  updatedAt: Date
}
```

### ProductVariantStorePrice
```typescript
{
  id: string              // Primary key
  variantCombinationId: string // FK to ProductVariantCombination
  storeId: string         // FK to Store
  price: number           // Required
  cost?: number           // Optional
  stock?: number          // Optional
  lowStockThreshold?: number
  isActive: boolean       // Default: true
  createdAt: Date
  updatedAt: Date
}
```

## Use Cases

| Use Case | Description | Example |
|----------|-------------|---------|
| **Regional Pricing** | Different prices by location | Downtown: $40, Suburb: $30 |
| **Promotions** | Store-specific sales | New store: 25% off |
| **Franchise** | Franchisee sets own prices | Each location independent |
| **Multi-Currency** | Different currencies | US: $30, UK: £25, EU: €28 |
| **Competitive** | Match local competition | Store A: $25, Store B: $30 |

## Key Constraints

- ✅ **Unique**: One price per product per store
- ✅ **Cascade Delete**: Store prices deleted with product/store
- ✅ **Indexed**: Fast queries by productId, storeId, isActive
- ✅ **Backward Compatible**: Base prices still work

## API Patterns

### GET Product with Effective Price
```typescript
// app/api/tenant/products/[id]/route.ts
const storeId = searchParams.get('storeId')
const product = await prisma.product.findUnique({
  where: { id },
  include: {
    storePrices: {
      where: { storeId, isActive: true }
    }
  }
})

return {
  ...product,
  effectivePrice: product.storePrices[0]?.price ?? product.price
}
```

### POST Store Price
```typescript
// app/api/tenant/products/[id]/store-prices/route.ts
const { storeId, price, cost } = await request.json()

const storePrice = await prisma.productStorePrice.create({
  data: {
    productId: id,
    storeId,
    price,
    cost
  }
})

return NextResponse.json(storePrice)
```

### PUT Update Store Price
```typescript
// app/api/tenant/products/[id]/store-prices/[storePriceId]/route.ts
const { price, cost, isActive } = await request.json()

const updated = await prisma.productStorePrice.update({
  where: { id: storePriceId },
  data: { price, cost, isActive }
})

return NextResponse.json(updated)
```

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Price not applying | Check `isActive: true` and correct `storeId` |
| Duplicate error | Use `upsert` instead of `create` |
| Foreign key error | Verify product and store IDs exist |
| Performance slow | Ensure indexes exist, filter by store |
| Cascade not working | Check foreign key constraints |

## Migration Files

| File | Purpose |
|------|---------|
| `scripts/migrate-product-store-pricing.ts` | TypeScript migration script |
| `migrate-product-store-pricing.ps1` | PowerShell wrapper |
| `migrate-product-store-pricing.bat` | Batch file wrapper |
| `lib/tenant-database-manager.ts` | Updated for new tenants |
| `prisma/schema-tenant.prisma` | Schema with new models |

## Testing Checklist

- [ ] Run migration successfully
- [ ] Create store price
- [ ] Query product with store price
- [ ] Verify fallback to base price
- [ ] Update store price
- [ ] Deactivate store price
- [ ] Delete product (cascade test)
- [ ] Delete store (cascade test)
- [ ] Bulk update prices
- [ ] Variant store prices
- [ ] Performance test queries

## Next Steps

1. Run migration: `.\migrate-product-store-pricing.ps1`
2. Create API routes for managing store prices
3. Add UI components in product forms
4. Test with real data
5. Document any custom use cases

## Full Documentation

See [STORE_PRICING_FEATURE.md](./STORE_PRICING_FEATURE.md) for complete documentation.
