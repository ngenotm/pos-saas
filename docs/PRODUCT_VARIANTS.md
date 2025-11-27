# Product Variants System

## Overview

The POS SaaS system now includes a complete two-phase variant management system:

1. **Master Variants**: Reusable variant templates (Size, Color, Material, etc.)
2. **Product Variants**: Link master variants to specific products with custom configurations

## Architecture

### Database Schema

```
VariantTemplate (Master Templates)
├── id
├── tenantId
├── name (e.g., "Size", "Color")
├── description
└── options[] → VariantOption

VariantOption (Template Options)
├── id
├── templateId
├── value (e.g., "Small", "Medium", "Large")
└── displayOrder

ProductVariantConfig (Product-Template Link)
├── id
├── productId
├── templateId
├── isRequired (customer must select)
├── displayOrder
├── isActive
└── options[] → ProductVariantOption

ProductVariantOption (Product-Specific Config)
├── id
├── configId
├── optionId
├── price (override base product price)
├── priceAdjustment (add/subtract from base)
├── sku (unique SKU for this option)
├── barcode
├── stock
├── isActive
└── displayOrder
```

## How to Use

### Step 1: Create Master Variant Templates

1. Go to **Dashboard → Master Variants**
2. Click **"Add Template"**
3. Enter template details:
   - Name: e.g., "Size", "Color", "Material"
   - Description: Optional explanation
4. Add options:
   - For Size: Small, Medium, Large, XL
   - For Color: Red, Blue, Green, Black
   - For Material: Cotton, Polyester, Silk
5. Click **Save**

### Step 2: Link Master Variants to Products

1. Go to **Dashboard → Products**
2. Find a product and click the **Settings icon** (⚙️)
3. Click **"Add Variant"**
4. Select a master variant template (e.g., "Size")
5. Configure options for this product:
   - **Price Override**: Set custom price (e.g., XL = $25.00)
   - **Price Adjustment**: Add/subtract from base (e.g., XL = +$5.00)
   - **SKU**: Unique SKU for this variant (e.g., "TSHIRT-XL")
   - **Barcode**: Optional barcode
   - **Stock**: Inventory for this specific variant
   - **Active**: Enable/disable this option
6. Set configuration:
   - **Required**: Customer must select this variant
   - **Display Order**: Position in product page
7. Click **"Add Variant"**

### Step 3: Configure Multiple Variants

You can add multiple variant templates to a single product:

**Example: T-Shirt Product**
- Variant 1: Size (Small, Medium, Large, XL)
- Variant 2: Color (Red, Blue, Green, Black)
- Variant 3: Material (Cotton, Polyester)

This creates combinations like:
- Small + Red + Cotton = $20.00 (SKU: TSHIRT-S-RED-COT)
- Large + Blue + Polyester = $25.00 (SKU: TSHIRT-L-BLU-POL)

## API Endpoints

### Master Variant Templates

```typescript
// List all templates
GET /api/tenant/variant-templates?tenantId={id}

// Create template
POST /api/tenant/variant-templates
{
  tenantId: string,
  name: string,
  description?: string,
  options: [
    { value: string, displayOrder: number }
  ]
}

// Get single template
GET /api/tenant/variant-templates/{id}?tenantId={id}

// Update template
PUT /api/tenant/variant-templates/{id}
{
  tenantId: string,
  name: string,
  description?: string,
  options: [
    { value: string, displayOrder: number }
  ]
}

// Delete template
DELETE /api/tenant/variant-templates/{id}?tenantId={id}
```

### Product Variant Configurations

```typescript
// List product's variant configs
GET /api/tenant/products/{productId}/variant-configs?tenantId={id}

// Assign template to product
POST /api/tenant/products/{productId}/variant-configs
{
  tenantId: string,
  templateId: string,
  isRequired: boolean,
  displayOrder: number,
  options: [
    {
      optionId: string,
      price?: number,
      priceAdjustment: number,
      sku?: string,
      barcode?: string,
      stock?: number,
      isActive: boolean,
      displayOrder: number
    }
  ]
}

// Get single config
GET /api/tenant/products/{productId}/variant-configs/{configId}?tenantId={id}

// Update config
PUT /api/tenant/products/{productId}/variant-configs/{configId}
{
  tenantId: string,
  isRequired: boolean,
  displayOrder: number,
  options: [...]  // Same as POST
}

// Remove config from product
DELETE /api/tenant/products/{productId}/variant-configs/{configId}?tenantId={id}
```

## UI Pages

### Master Variants Management
**URL**: `/dashboard/master-variants`

Features:
- Create reusable variant templates
- Edit template names and descriptions
- Add/remove/reorder options
- Delete unused templates
- Search and pagination

### Product Variant Configuration
**URL**: `/dashboard/products/{id}/variants`

Features:
- View all variant configurations for a product
- Add new variant templates to product
- Configure prices, SKUs, barcodes per option
- Set required/optional variants
- Reorder variant display
- Remove variants from product

### Products List (Enhanced)
**URL**: `/dashboard/products`

New Features:
- **Variants column**: Shows count of configured variants
- **Settings icon**: Quick access to variant configuration
- Badge shows "2 variants", "1 variant", etc.

## Pricing Logic

### Price Override
When set, completely replaces the base product price:
```
Base Product Price: $20.00
Option "XL" Price Override: $25.00
→ Final Price: $25.00
```

### Price Adjustment
Adds or subtracts from base price:
```
Base Product Price: $20.00
Option "XL" Price Adjustment: +$5.00
→ Final Price: $25.00

Base Product Price: $20.00
Option "Small" Price Adjustment: -$2.00
→ Final Price: $18.00
```

### Priority
If both are set, **Price Override takes priority**:
```
Base Product Price: $20.00
Option "XL" Price Override: $30.00
Option "XL" Price Adjustment: +$5.00
→ Final Price: $30.00 (adjustment ignored)
```

## Best Practices

1. **Create Master Templates First**: Design your variant system before assigning to products
2. **Consistent Naming**: Use clear, consistent names (e.g., "Size" not "size" or "Sizes")
3. **Logical Order**: Set display order to show options logically (S, M, L, XL)
4. **SKU Convention**: Use consistent SKU patterns (PRODUCT-SIZE-COLOR)
5. **Required Variants**: Mark essential variants as required (e.g., Size for clothing)
6. **Stock Management**: Track inventory per variant option for accurate availability

## Example Use Cases

### Clothing Store
- Size: XS, S, M, L, XL, XXL
- Color: Black, White, Navy, Red, Green
- Material: Cotton, Polyester, Cotton-Blend

### Electronics Store
- Storage: 64GB, 128GB, 256GB, 512GB
- Color: Space Gray, Silver, Gold, Rose Gold
- Warranty: 1 Year, 2 Year, 3 Year AppleCare

### Food & Beverage
- Size: Small, Medium, Large
- Flavor: Vanilla, Chocolate, Strawberry, Mint
- Add-ons: Extra Shot, Whipped Cream, Sugar-Free

### Furniture Store
- Material: Wood, Metal, Plastic, Glass
- Color: Natural, White, Black, Walnut
- Size: Single, Double, Queen, King

## Future Enhancements

- [ ] Variant combination generator (automatic SKU creation)
- [ ] Bulk import master variants from CSV
- [ ] Variant images (show image per color option)
- [ ] Inventory alerts per variant
- [ ] Sales analytics per variant
- [ ] Customer preference tracking
- [ ] Variant-specific promotions

## Technical Notes

- All variants are tenant-scoped (multi-tenant isolation)
- Cascade deletes: Removing a template deletes all product configs
- Unique constraint: One config per product per template
- Transactions: Config creation uses database transactions
- Validation: Prevents duplicate template assignments
- Soft deletes: Use `isActive` flag instead of hard deletes
