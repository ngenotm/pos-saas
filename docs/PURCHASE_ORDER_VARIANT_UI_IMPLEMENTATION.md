# Purchase Order Form - Product Variant UI Implementation

## Overview
Updated the Purchase Order form UI to support product variant selection, allowing users to select specific product variants (e.g., Size: Small, Color: Red) when creating or editing purchase orders.

## Changes Made

### 1. Interface Updates

#### Added VariantCombination Interface
```typescript
interface VariantCombination {
  id: string
  sku: string
  price: number
  stock: number
  options: {
    option: {
      value: string
      template: {
        name: string
      }
    }
  }[]
}
```

#### Updated Product Interface
```typescript
interface Product {
  id: string
  name: string
  sku?: string
  salePrice: number
  variantCombinations?: VariantCombination[]  // NEW
}
```

#### Updated POItem Interface
```typescript
interface POItem {
  productId?: string
  variantCombinationId?: string  // NEW
  description: string
  quantity: number
  unitPrice: number
  selectedTaxes: Tax[]
}
```

### 2. State Management Updates

#### Form Data Initialization
- Added `variantCombinationId` mapping when loading existing purchase orders
- Preserves variant selection when editing purchase orders

```typescript
items: purchaseOrder?.items?.map((item: any) => ({
  productId: item.productId,
  variantCombinationId: item.variantCombinationId || undefined,  // NEW
  description: item.description,
  // ... rest of fields
}))
```

### 3. API Integration

#### Product Fetching
Updated product fetch to include variant data:
```typescript
fetch(`/api/tenant/products?tenantId=${tenantId}&limit=1000&includeVariants=true`)
```

### 4. Helper Functions

Added three new helper functions:

#### formatVariantName()
Formats variant options into readable string:
```typescript
// Input: { options: [{ option: { template: { name: "Size" }, value: "Small" } }, ...] }
// Output: "Size: Small, Color: Red"
```

#### getSelectedProduct()
Retrieves the product object for a given item:
```typescript
const product = getSelectedProduct(item)
```

#### getSelectedVariant()
Retrieves the selected variant combination for an item:
```typescript
const variant = getSelectedVariant(item)
```

### 5. UI Enhancements

#### Cascading Product & Variant Selection

**Product Selection:**
- Primary dropdown for selecting product
- Shows product name, SKU
- Displays variant count badge: `(3 variants)`
- Resets variant selection when product changes

**Variant Selection (Conditional):**
- Only appears when selected product has variants
- Shows formatted variant options: `Size: Small, Color: Red`
- Displays variant price and stock: `$25.00 • Stock: 150`
- Auto-updates description and unit price on selection

#### Smart Price Handling
- Products without variants: Use base `salePrice`
- Products with variants: Use variant-specific `price`
- Price updates automatically on variant selection

#### Enhanced Description
- Simple products: `Product Name`
- Products with variants: `Product Name - Size: Small, Color: Red`

### 6. Form Submission

Updated submission data to include `variantCombinationId`:
```typescript
const itemsWithTotals = formData.items.map(item => ({
  productId: item.productId || null,
  variantCombinationId: item.variantCombinationId || null,  // NEW
  description: item.description,
  // ... rest of fields
}))
```

### 7. Table Layout

Updated table header:
```
Product / Variant (300px width) | Description | Qty | Unit Price | Taxes | Subtotal | Tax | Total | Actions
```

## User Experience

### For Products WITHOUT Variants
1. User selects product from dropdown
2. Description and price auto-populate
3. User continues with quantity, taxes, etc.
4. **No change from previous behavior**

### For Products WITH Variants
1. User selects product from dropdown
   - Sees `(3 variants)` badge
2. Second dropdown appears: "Select variant"
3. User selects specific variant
   - Sees formatted options: `Size: Small, Color: Red`
   - Sees price and stock info
4. Description updates to include variant details
5. Price updates to variant-specific price
6. User continues with quantity, taxes, etc.

## Technical Details

### Backward Compatibility
- ✅ Works with products that don't have variants
- ✅ Existing purchase orders without variants continue to work
- ✅ `variantCombinationId` is optional (nullable)

### Validation
- Products without variants: No variant selection required
- Products with variants: Variant selection is available but not enforced at UI level
- Backend should validate if variant selection is required for products with variants

### Performance
- Fetches variants with products in single API call
- No additional API calls per product selection
- Efficient filtering and mapping

### Edge Cases Handled
1. **Product with no variants**: Normal flow, no variant dropdown
2. **Product with variants but none selected**: Price defaults to 0 until variant selected
3. **Changing product**: Resets variant selection
4. **Editing existing PO**: Preserves both product and variant selection

## Integration with Backend

### Expected API Response Format
```json
{
  "products": [
    {
      "id": "prod-1",
      "name": "T-Shirt",
      "sku": "TSHIRT-001",
      "salePrice": 20.00,
      "variantCombinations": [
        {
          "id": "var-1",
          "sku": "TSHIRT-S-RED",
          "price": 22.00,
          "stock": 150,
          "options": [
            {
              "option": {
                "value": "Small",
                "template": {
                  "name": "Size"
                }
              }
            },
            {
              "option": {
                "value": "Red",
                "template": {
                  "name": "Color"
                }
              }
            }
          ]
        }
      ]
    }
  ]
}
```

### Expected Submission Format
```json
{
  "items": [
    {
      "productId": "prod-1",
      "variantCombinationId": "var-1",
      "description": "T-Shirt - Size: Small, Color: Red",
      "quantity": 10,
      "unitPrice": 22.00,
      "subtotal": 220.00,
      "taxAmount": 22.00,
      "total": 242.00,
      "taxes": [...]
    }
  ]
}
```

## Files Modified

### Main File
- `components/tenant/purchase-orders/purchase-order-form.tsx`
  - Added interfaces: `VariantCombination`
  - Updated interfaces: `Product`, `POItem`
  - Updated state initialization
  - Updated product fetching
  - Added helper functions
  - Updated product selection UI
  - Updated form submission

## Testing Checklist

### Products Without Variants
- [ ] Can select product normally
- [ ] Price and description auto-populate
- [ ] No variant dropdown appears
- [ ] Can save purchase order successfully
- [ ] Editing existing PO preserves data

### Products With Variants
- [ ] Product selection shows variant count badge
- [ ] Variant dropdown appears after product selection
- [ ] Variant dropdown shows formatted options
- [ ] Variant dropdown shows price and stock
- [ ] Description updates with variant details
- [ ] Price updates to variant price
- [ ] Can save purchase order with variant
- [ ] Editing existing PO preserves variant selection

### Edge Cases
- [ ] Changing product resets variant selection
- [ ] Products with 0 variants behave like simple products
- [ ] Products with 1 variant show dropdown
- [ ] Search works for both simple and variant products
- [ ] Multiple items can have different variants of same product

### Data Integrity
- [ ] variantCombinationId saved correctly to database
- [ ] Can retrieve and display existing POs with variants
- [ ] Reports correctly show variant information
- [ ] Inventory transactions link to correct variant

## Related Documentation
- `PURCHASE_ORDER_VARIANT_SCHEMA.md` - Database schema changes
- `VARIANT_COMBINATION_MIGRATION_GUIDE.md` - Migration scripts
- `UPDATE_TENANT_DB_QUICK_REF.md` - Database update procedures

## Next Steps

### Recommended Backend Updates
1. **API Validation**: Add validation to require variant selection for products with variants
2. **Error Messages**: Return clear errors if variant required but not provided
3. **Stock Checking**: Validate variant stock before allowing purchase order creation
4. **Price Validation**: Ensure submitted price matches variant price

### Future UI Enhancements
1. **Visual Indicators**: Add icons for products with variants
2. **Variant Preview**: Show variant image if available
3. **Stock Warnings**: Display low stock warnings for variants
4. **Bulk Selection**: Allow selecting same variant for multiple line items
5. **Variant Search**: Enable searching by variant attributes

## Implementation Date
- **Date**: 2024-01-XX
- **Version**: 1.0.0
- **Status**: ✅ Complete

## Notes
- UI changes are backward compatible with existing data
- No breaking changes to API contracts
- Follows established patterns from product selection in other modules
- Uses existing Shadcn/ui components for consistency
