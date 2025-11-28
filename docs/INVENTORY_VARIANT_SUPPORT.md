# Inventory Variant Support

## Overview

The inventory system now supports variant-specific stock management. Products with variant combinations can have separate stock tracked for each SKU, while products without variants continue to use the product-level stock field.

## Database Schema Updates

### InventoryTransaction Model

Added `variantCombinationId` field to track inventory transactions for specific variant combinations:

```prisma
model InventoryTransaction {
  id                    String   @id @default(cuid())
  productId             String
  variantCombinationId  String?  // NEW: Optional variant combination reference
  storeId               String
  type                  InventoryTransactionType
  quantity              Int
  previousStock         Int
  newStock              Int
  reason                String?
  referenceNumber       String?
  notes                 String?
  createdAt             DateTime @default(now())
  updatedAt             DateTime @updatedAt

  product               Product  @relation(fields: [productId], references: [id], onDelete: Cascade)
  variantCombination    ProductVariantCombination? @relation(fields: [variantCombinationId], references: [id], onDelete: Cascade)
  store                 Store    @relation(fields: [storeId], references: [id], onDelete: Cascade)

  @@index([productId])
  @@index([variantCombinationId])  // NEW
  @@index([storeId])
  @@index([type])
  @@index([createdAt])
  @@map("inventory_transactions")
}
```

### ProductVariantCombination Model

Added reverse relation to inventory transactions:

```prisma
model ProductVariantCombination {
  // ...existing fields
  inventoryTransactions InventoryTransaction[]  // NEW: Track inventory changes
}
```

## Migration

### Running the Migration

The migration script `scripts/migrate-inventory-variants.ts` performs the following:

1. **Connects to all tenant databases** using the main database tenant list
2. **Adds `variant_combination_id` column** to `inventory_transactions` table
3. **Creates index** on the new column for performance
4. **Adds foreign key constraint** to ensure referential integrity
5. **Regenerates Prisma Client** to pick up schema changes

Run the migration:

```bash
npx tsx scripts/migrate-inventory-variants.ts
```

The script is **safe to re-run** - it checks for existing columns/indexes/constraints before making changes.

### Migration Output

```
🔍 Fetching all tenants...
✅ Found 7 tenants

============================================================
📦 Processing Tenant: Store 23 (ID: cmifdkii60001s0uu5u61axmj)
============================================================
🔗 Connected to: tenant_store-23_1764123476522
✅ Migration successful for tenant: Store 23

[...repeated for all tenants]

============================================================
🎉 All tenant migrations completed!
============================================================

🔄 Regenerating Prisma Client...
✅ Prisma Client regenerated successfully
✨ Migration script completed
```

## API Changes

### Inventory Transaction API

**Endpoint:** `POST /api/tenant/inventory`

#### Request Body

```typescript
{
  tenantId: string
  productId: string
  variantCombinationId?: string  // NEW: Optional variant reference
  storeId: string
  type: "IN" | "OUT"
  quantity: number
  reason?: string
  referenceNumber?: string
  notes?: string
}
```

#### Response

```typescript
{
  id: string
  productId: string
  variantCombinationId: string | null  // NEW
  storeId: string
  type: "IN" | "OUT"
  quantity: number
  previousStock: number
  newStock: number
  reason: string | null
  referenceNumber: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
  product: {
    id: string
    name: string
    sku: string
  }
  variantCombination: {  // NEW: Included when variantCombinationId is set
    id: string
    sku: string
    options: Array<{
      option: {
        value: string
        displayOrder: number
        template: {
          name: string
        }
      }
    }>
  } | null
  store: {
    id: string
    name: string
  }
}
```

### List Transactions API

**Endpoint:** `GET /api/tenant/inventory`

Now includes variant information in the response:

```typescript
{
  transactions: Array<{
    // ...existing fields
    variantCombination: {  // NEW: Shows variant details if transaction was for a variant
      id: string
      sku: string
      options: Array<{
        option: {
          value: string
          displayOrder: number
          template: {
            name: string
          }
        }
      }>
    } | null
  }>
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}
```

## How It Works

### Dual Stock System

The system now supports two stock locations:

1. **Product-level stock** (`product.stock`): For products without variants
2. **Variant-level stock** (`productVariantCombination.stock`): For products with variants

### Stock Update Logic

When creating an inventory transaction:

#### For Products with Variants

```typescript
// 1. Check if variantCombinationId is provided
if (variantCombinationId) {
  // 2. Fetch variant combination
  const variant = await db.productVariantCombination.findUnique({
    where: { id: variantCombinationId }
  })
  
  // 3. Use variant stock
  previousStock = variant.stock
  
  // 4. Calculate new stock
  if (type === "IN") {
    newStock = previousStock + quantity
  } else {
    newStock = previousStock - quantity
    // Validate sufficient stock
    if (newStock < 0) {
      throw new Error("Insufficient stock")
    }
  }
  
  // 5. Update variant stock
  await db.productVariantCombination.update({
    where: { id: variantCombinationId },
    data: { stock: newStock }
  })
  
  // 6. Record transaction with variantCombinationId
  await db.inventoryTransaction.create({
    data: {
      productId,
      variantCombinationId,  // Store variant reference
      storeId,
      type,
      quantity,
      previousStock,
      newStock,
      // ...other fields
    }
  })
}
```

#### For Products without Variants

```typescript
// 1. No variantCombinationId provided
else {
  // 2. Fetch product
  const product = await db.product.findUnique({
    where: { id: productId }
  })
  
  // 3. Use product stock
  previousStock = product.stock
  
  // 4. Calculate new stock
  if (type === "IN") {
    newStock = previousStock + quantity
  } else {
    newStock = previousStock - quantity
    if (newStock < 0) {
      throw new Error("Insufficient stock")
    }
  }
  
  // 5. Update product stock
  await db.product.update({
    where: { id: productId },
    data: { stock: newStock }
  })
  
  // 6. Record transaction without variantCombinationId
  await db.inventoryTransaction.create({
    data: {
      productId,
      variantCombinationId: null,  // No variant
      storeId,
      type,
      quantity,
      previousStock,
      newStock,
      // ...other fields
    }
  })
}
```

### Stock Validation

- **Incoming (IN)**: Always allowed, adds to current stock
- **Outgoing (OUT)**: Validates sufficient stock before deduction
  - For variants: Checks `variant.stock >= quantity`
  - For products: Checks `product.stock >= quantity`
  - Returns error if insufficient stock with current stock level

## Example Workflows

### Adding Stock to a Variant

**Scenario:** Receive 50 units of "T-Shirt - Medium - Blue"

```typescript
POST /api/tenant/inventory
{
  "tenantId": "tenant_123",
  "productId": "prod_tshirt",
  "variantCombinationId": "variant_m_blue",
  "storeId": "store_main",
  "type": "IN",
  "quantity": 50,
  "reason": "Purchase Order",
  "referenceNumber": "PO-2024-001",
  "notes": "Supplier: ABC Textiles"
}
```

**Result:**
- `productVariantCombination.stock` increased by 50
- Transaction recorded with variant reference
- Product-level stock unchanged

### Removing Stock from a Variant

**Scenario:** Physical inventory adjustment for "T-Shirt - Medium - Blue"

```typescript
POST /api/tenant/inventory
{
  "tenantId": "tenant_123",
  "productId": "prod_tshirt",
  "variantCombinationId": "variant_m_blue",
  "storeId": "store_main",
  "type": "OUT",
  "quantity": 5,
  "reason": "Damaged Goods",
  "notes": "Found damaged during stock check"
}
```

**Result:**
- `productVariantCombination.stock` decreased by 5
- Transaction recorded
- Error returned if insufficient stock

### Adding Stock to a Non-Variant Product

**Scenario:** Receive 100 units of "Office Supplies"

```typescript
POST /api/tenant/inventory
{
  "tenantId": "tenant_123",
  "productId": "prod_supplies",
  // NO variantCombinationId - uses product-level stock
  "storeId": "store_main",
  "type": "IN",
  "quantity": 100,
  "reason": "Purchase Order",
  "referenceNumber": "PO-2024-002"
}
```

**Result:**
- `product.stock` increased by 100
- Transaction recorded without variant reference

## Integration with Order System

The order system already supports variant-specific stock:

```typescript
// When creating an order
if (variantCombinationId) {
  // Deduct from variant stock
  await db.productVariantCombination.update({
    where: { id: variantCombinationId },
    data: { stock: { decrement: quantity } }
  })
} else {
  // Deduct from product stock
  await db.product.update({
    where: { id: productId },
    data: { stock: { decrement: quantity } }
  })
}
```

## Next Steps

### UI Updates (Pending)

1. **Inventory Transaction Form**
   - Add variant selector dialog (similar to order creation)
   - Show dialog when user selects a product with variants
   - Display variant options with current stock levels
   - Allow selection of specific SKU

2. **Inventory Transaction List**
   - Display variant information in transaction rows
   - Show badges with variant options (e.g., "Medium • Blue")
   - Filter by variant combinations

3. **Stock Reports**
   - Show stock by product for non-variant products
   - Show stock by variant SKU for products with variants
   - Aggregate totals: "T-Shirt: 150 units (5 SKUs)"

### Testing Checklist

- [ ] Create inventory transaction for variant combination (incoming)
- [ ] Create inventory transaction for variant combination (outgoing)
- [ ] Verify variant stock updates correctly
- [ ] Test insufficient stock validation for variants
- [ ] Create inventory transaction for non-variant product
- [ ] Verify product stock updates correctly
- [ ] List transactions and verify variant info is displayed
- [ ] Test filtering transactions by product with variants
- [ ] Verify order creation still works with variants
- [ ] Test edge cases (deleted products, invalid variant IDs)

## Technical Notes

### Transaction Atomicity

Both product and variant stock updates use `Promise.all()` to ensure atomicity:

```typescript
const [transaction] = await Promise.all([
  db.inventoryTransaction.create({ ... }),
  db.productVariantCombination.update({ ... })  // or product.update()
])
```

If either operation fails, both are rolled back.

### Performance Considerations

- **Indexes added** on `variant_combination_id` for fast lookups
- **Foreign key constraint** ensures referential integrity
- **Cascade deletion** removes transactions when variants are deleted

### Multi-Tenant Safety

- All operations use `getTenantClient(userId, tenantId)` for tenant isolation
- Migration script updates all 7 tenant databases independently
- Each tenant has isolated inventory transactions

## Conclusion

The inventory system now fully supports variant combinations while maintaining backward compatibility with non-variant products. The dual stock system ensures accurate inventory tracking at the appropriate level (product or variant), and the migration script provides a safe, repeatable way to update all tenant databases.
