# Purchase Order Variant Support - Quick Reference

## At a Glance

### What Changed
✅ Purchase Order form now supports product variant selection  
✅ Users can select specific variants (Size, Color, etc.) when adding items  
✅ Variant-specific pricing and stock information displayed  
✅ Backward compatible with products without variants  

---

## How It Works

### Products Without Variants
```
1. Select Product → Auto-fills price & description
2. Set quantity & taxes
3. Save
```

### Products With Variants
```
1. Select Product → Shows "(X variants)" badge
2. Select Variant → Variant dropdown appears
   - Shows: "Size: Small, Color: Red"
   - Shows: "$25.00 • Stock: 150"
3. Description auto-updates: "T-Shirt - Size: Small, Color: Red"
4. Price auto-updates to variant price
5. Set quantity & taxes
6. Save
```

---

## Code Changes

### Interfaces Added/Updated
```typescript
// NEW
interface VariantCombination {
  id: string
  sku: string
  price: number
  stock: number
  options: Array<{ option: { value: string, template: { name: string } } }>
}

// UPDATED
interface Product {
  variantCombinations?: VariantCombination[]  // Added
}

interface POItem {
  variantCombinationId?: string  // Added
}
```

### API Changes
```typescript
// BEFORE
fetch(`/api/tenant/products?tenantId=${id}&limit=1000`)

// AFTER
fetch(`/api/tenant/products?tenantId=${id}&limit=1000&includeVariants=true`)
```

### Submission Data
```typescript
// ADDED to each item
{
  variantCombinationId: item.variantCombinationId || null
}
```

---

## UI Components

### Cascading Selects
```tsx
{/* 1. Product Select - Always visible */}
<Select value={item.productId}>
  <SelectItem>Product Name (SKU) (3 variants)</SelectItem>
</Select>

{/* 2. Variant Select - Conditional */}
{hasVariants && (
  <Select value={item.variantCombinationId}>
    <SelectItem>
      Size: Small, Color: Red
      <span>$25.00 • Stock: 150</span>
    </SelectItem>
  </Select>
)}
```

---

## Helper Functions

### formatVariantName()
```typescript
// Formats: "Size: Small, Color: Red"
const name = formatVariantName(variant)
```

### getSelectedProduct()
```typescript
// Returns product object for an item
const product = getSelectedProduct(item)
```

### getSelectedVariant()
```typescript
// Returns variant object for an item
const variant = getSelectedVariant(item)
```

---

## Testing Quick Checks

### ✅ Must Work
- [ ] Products without variants work as before
- [ ] Products with variants show variant dropdown
- [ ] Variant selection updates price
- [ ] Variant selection updates description
- [ ] Saved POs preserve variant selection
- [ ] Editing POs shows correct variant

### ⚠️ Edge Cases
- [ ] Change product → variant resets
- [ ] Product with 0 variants → no dropdown
- [ ] Product with 1 variant → dropdown shows
- [ ] Multiple items → each tracks own variant

---

## Database Schema

### PurchaseOrderItem Model
```prisma
model PurchaseOrderItem {
  variantCombinationId String?                    // NEW
  variantCombination   ProductVariantCombination? @relation(...)
  
  @@index([variantCombinationId])  // NEW
}
```

---

## API Expected Response

```json
{
  "products": [{
    "id": "prod-1",
    "name": "T-Shirt",
    "sku": "TSHIRT-001",
    "salePrice": 20.00,
    "variantCombinations": [{
      "id": "var-1",
      "sku": "TSHIRT-S-RED",
      "price": 22.00,
      "stock": 150,
      "options": [{
        "option": {
          "value": "Small",
          "template": { "name": "Size" }
        }
      }]
    }]
  }]
}
```

---

## Files Changed

| File | Changes |
|------|---------|
| `purchase-order-form.tsx` | ✅ Interfaces, UI, helpers, submission |
| `schema-tenant.prisma` | ✅ Added variantCombinationId field |
| `tenant-database-manager.ts` | ✅ Migration support |

---

## Migration

### Run Migration
```powershell
# PowerShell
.\scripts\update-current-tenant-db.ps1

# OR Batch
.\scripts\update-current-tenant-db.bat
```

### Verify
```sql
-- Check column exists
SELECT column_name 
FROM information_schema.columns 
WHERE table_name = 'purchase_order_items' 
  AND column_name = 'variant_combination_id';

-- Check existing data
SELECT id, product_id, variant_combination_id, description 
FROM purchase_order_items 
LIMIT 10;
```

---

## Related Docs

📄 **Full Implementation**: `PURCHASE_ORDER_VARIANT_UI_IMPLEMENTATION.md`  
📄 **Schema Changes**: `PURCHASE_ORDER_VARIANT_SCHEMA.md`  
📄 **Migration Guide**: `VARIANT_COMBINATION_MIGRATION_GUIDE.md`  
📄 **Database Updates**: `UPDATE_TENANT_DB_QUICK_REF.md`

---

## Common Issues

### Variant dropdown not showing
- ✅ Check API includes `includeVariants=true`
- ✅ Check product has `variantCombinations` array
- ✅ Check array length > 0

### Price not updating
- ✅ Check variant has `price` field
- ✅ Check `onValueChange` handler updates `unitPrice`

### Description not updating
- ✅ Check `formatVariantName()` function works
- ✅ Check template names exist in variant options

### Save fails with variant
- ✅ Check `variantCombinationId` in submission data
- ✅ Check backend API accepts `variantCombinationId`
- ✅ Check foreign key constraint exists

---

## Summary

**Before**: Product selection only  
**After**: Product + Variant selection (when applicable)  
**Impact**: Full variant support in purchase orders  
**Status**: ✅ Ready for testing
