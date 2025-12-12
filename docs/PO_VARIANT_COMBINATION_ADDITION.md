# PurchaseOrderItem variantCombinationId Addition

## ✅ Status: COMPLETE

Added support for tracking specific product variants in purchase orders.

## 📋 Changes Summary

### 1. Schema Updates (`prisma/schema-tenant.prisma`)

#### PurchaseOrderItem Model
```prisma
model PurchaseOrderItem {
  id                   String   @id @default(cuid())
  purchaseOrderId      String
  productId            String?
  variantCombinationId String?  // ✨ NEW: Track specific variant
  
  // ... other fields
  
  // Relations
  purchaseOrder        PurchaseOrder @relation(...)
  product              Product? @relation(...)
  variantCombination   ProductVariantCombination? @relation(...) // ✨ NEW
  
  @@index([variantCombinationId]) // ✨ NEW
}
```

#### ProductVariantCombination Model
```prisma
model ProductVariantCombination {
  // ... existing fields
  
  purchaseOrderItems PurchaseOrderItem[]  // ✨ NEW: Track PO items using this variant
}
```

### 2. Database Manager Updates (`lib/tenant-database-manager.ts`)

#### Table Creation (Lines ~1706-1735)
```sql
CREATE TABLE IF NOT EXISTS purchase_order_items (
  -- ... existing columns
  "variantCombinationId" TEXT,  -- ✨ NEW
  -- ... other columns
  CONSTRAINT "purchase_order_items_variantCombinationId_fkey" 
    FOREIGN KEY ("variantCombinationId") 
    REFERENCES product_variant_combinations(id) 
    ON DELETE SET NULL
)

-- ✨ NEW Index
CREATE INDEX IF NOT EXISTS 
  "purchase_order_items_variantCombinationId_idx" 
  ON purchase_order_items("variantCombinationId")
```

#### Migration for Existing Databases (Lines ~935-954)
```sql
-- ✨ NEW Migration
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'purchase_order_items' 
      AND column_name = 'variantCombinationId'
  ) THEN
    ALTER TABLE purchase_order_items 
      ADD COLUMN "variantCombinationId" TEXT;
    
    ALTER TABLE purchase_order_items 
      ADD CONSTRAINT "purchase_order_items_variantCombinationId_fkey" 
      FOREIGN KEY ("variantCombinationId") 
      REFERENCES product_variant_combinations(id) 
      ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS 
  "purchase_order_items_variantCombinationId_idx" 
  ON purchase_order_items("variantCombinationId")
```

### 3. Prisma Client
- ✅ Regenerated `@prisma/client-tenant` successfully
- ✅ No TypeScript errors

## 🎯 Use Cases

### Before (Product Only)
```typescript
// Purchase Order Item
{
  productId: "prod_123",
  description: "T-Shirt",
  quantity: 10
}
// Problem: Which size? Which color?
```

### After (With Variant Support)
```typescript
// Purchase Order Item
{
  productId: "prod_123",
  variantCombinationId: "variant_456",  // Small, Red
  description: "T-Shirt (Small, Red)",
  quantity: 10
}
// Clear: Ordering 10 Small Red T-Shirts
```

## 📊 Benefits

1. **Accurate Inventory Tracking**
   - Track stock per variant (Small/Red vs Large/Blue)
   - Receive correct variant quantities
   - Update specific variant inventory

2. **Better Purchase Management**
   - Order specific variants from suppliers
   - Track received quantities per variant
   - Prevent inventory confusion

3. **Improved Reporting**
   - See which variants are ordered most
   - Track supplier performance per variant
   - Analyze variant-level costs

4. **Seamless Integration**
   - Works with existing inventory transaction tracking
   - Compatible with purchaseOrderItemId linkage
   - Follows same pattern as OrderItem and InvoiceItem

## 🔄 Migration Process

### For New Tenants
- Column automatically included during database creation
- No manual intervention needed

### For Existing Tenants
Run the migration script:

```bash
# Option 1: Batch file
migrate-tenant-db.bat

# Option 2: Direct execution
npx tsx .\scripts\migrate-tenant-db.ts

# Option 3: PowerShell
.\scripts\migrate-tenant-db.ps1
```

The migration will:
1. Check if column exists
2. Add column if missing
3. Add foreign key constraint
4. Create performance index
5. Safe to run multiple times (idempotent)

## ✨ Example Usage

### Creating Purchase Order with Variants

```typescript
// Create PO with variant-specific items
const purchaseOrder = await tenantDb.purchaseOrder.create({
  data: {
    poNumber: "PO-2024-001",
    supplierId: "supplier_123",
    storeId: "store_456",
    items: {
      create: [
        {
          productId: "prod_tshirt",
          variantCombinationId: "var_small_red",  // ✨ Specific variant
          description: "T-Shirt (Small, Red)",
          quantity: 10,
          unitPrice: 15.00,
          // ... other fields
        },
        {
          productId: "prod_tshirt",
          variantCombinationId: "var_large_blue",  // ✨ Different variant
          description: "T-Shirt (Large, Blue)",
          quantity: 5,
          unitPrice: 15.00,
          // ... other fields
        }
      ]
    }
  }
})
```

### Receiving Items with Variant Tracking

```typescript
// When receiving items, track per variant
const poItem = await tenantDb.purchaseOrderItem.findUnique({
  where: { id: itemId },
  include: {
    product: true,
    variantCombination: true  // ✨ Get variant details
  }
})

// Create inventory transaction for specific variant
await tenantDb.inventoryTransaction.create({
  data: {
    purchaseOrderItemId: poItem.id,
    productId: poItem.productId,
    variantCombinationId: poItem.variantCombinationId,  // ✨ Track variant
    storeId: storeId,
    type: 'IN',
    quantity: receivedQty,
    // ... other fields
  }
})
```

### Querying Purchase Orders with Variants

```typescript
// Get all PO items for a specific variant
const variantPurchases = await tenantDb.purchaseOrderItem.findMany({
  where: {
    variantCombinationId: "var_small_red"
  },
  include: {
    purchaseOrder: {
      include: {
        supplier: true
      }
    },
    variantCombination: {
      include: {
        options: {
          include: {
            option: {
              include: {
                template: true
              }
            }
          }
        }
      }
    }
  }
})
```

## 🔗 Related Models

This change completes the variant tracking across the system:

- ✅ **OrderItem** - Already has `variantCombinationId`
- ✅ **InvoiceItem** - Already has `variantCombinationId`
- ✅ **InventoryTransaction** - Already has `variantCombinationId`
- ✅ **PurchaseOrderItem** - **NOW has `variantCombinationId`** ✨

Full variant traceability: Supplier → PO → Inventory → Sale → Customer

## 📝 Database Schema

```
ProductVariantCombination (SKU: "TSHIRT-S-RED")
  ↓
  ├── orderItems[] (Sales)
  ├── invoiceItems[] (Billing)
  ├── inventoryTransactions[] (Stock movements)
  └── purchaseOrderItems[] (Procurement) ✨ NEW
```

## 🎉 Next Steps

1. ✅ Schema updated
2. ✅ Database manager updated
3. ✅ Migration script ready
4. ✅ Prisma client regenerated
5. ⏳ Run migration on tenant databases
6. ⏳ Update purchase order receive API to use variants
7. ⏳ Update purchase order convert-to-bill to handle variants
8. ⏳ Test end-to-end variant flow

---

**Created:** December 7, 2025  
**Status:** ✅ Ready for Migration  
**Version:** 1.0.0
