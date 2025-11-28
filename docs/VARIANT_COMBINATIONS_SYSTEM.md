# Product Variant Combinations System

## Overview

This system supports **proper e-commerce variant combinations** where products can have multiple variant dimensions (Size, Color, Material, etc.) and each unique combination becomes its own SKU with individual price, stock, barcode, and other attributes.

## Architecture

### Data Flow

```
1. Master Variant Templates (Reusable)
   ├─ Size (Small, Medium, Large)
   ├─ Color (Red, Blue, Green)
   └─ Material (Cotton, Polyester)

2. Product Variant Dimensions (Which templates product uses)
   Product: T-Shirt
   ├─ Dimension 1: Size
   └─ Dimension 2: Color

3. Product Variant Combinations (Actual SKUs)
   ├─ Small + Red → SKU: TSHIRT-SMA-RED, Price: $19.99, Stock: 10
   ├─ Small + Blue → SKU: TSHIRT-SMA-BLU, Price: $19.99, Stock: 5
   ├─ Medium + Red → SKU: TSHIRT-MED-RED, Price: $21.99, Stock: 8
   ├─ Large + Blue → SKU: TSHIRT-LAR-BLU, Price: $23.99, Stock: 3
   └─ ... (all combinations)
```

### Database Schema

#### 1. Master Variant Templates (Shared across products)

**variant_templates**
- Defines variant types (Size, Color, Material)
- Reusable across multiple products

**variant_options**
- Specific values (Small, Red, Cotton)
- Belongs to a template

#### 2. Product Variant Configuration

**product_variant_dimensions**
- Links products to variant templates
- Defines which dimensions a product uses
- Example: Product "T-Shirt" uses Size and Color dimensions

#### 3. Product Variant Combinations (The actual SKUs)

**product_variant_combinations**
- Each row is a unique SKU
- Contains: `sku`, `barcode`, `price`, `cost`, `stock`, `image`
- Example: "TSHIRT-SMA-RED" with price $19.99 and stock 10

**product_variant_combination_options**
- Links combinations to specific option values
- Example: Combination "TSHIRT-SMA-RED" links to "Small" option + "Red" option

## API Endpoints

### 1. Variant Templates (Master Data)
Already exists at `/api/tenant/variant-templates`

**GET** `/api/tenant/variant-templates` - List all templates
**POST** `/api/tenant/variant-templates` - Create new template
**GET** `/api/tenant/variant-templates/[id]` - Get template details
**PUT** `/api/tenant/variant-templates/[id]` - Update template
**DELETE** `/api/tenant/variant-templates/[id]` - Delete template

### 2. Product Variant Dimensions
`/api/tenant/products/[id]/variant-dimensions`

**GET** - List dimensions assigned to product
```json
{
  "dimensions": [
    {
      "id": "dim1",
      "displayOrder": 0,
      "isRequired": true,
      "template": {
        "id": "temp1",
        "name": "Size",
        "options": [
          { "id": "opt1", "value": "Small" },
          { "id": "opt2", "value": "Medium" },
          { "id": "opt3", "value": "Large" }
        ]
      }
    },
    {
      "id": "dim2",
      "displayOrder": 1,
      "isRequired": true,
      "template": {
        "id": "temp2",
        "name": "Color",
        "options": [
          { "id": "opt4", "value": "Red" },
          { "id": "opt5", "value": "Blue" }
        ]
      }
    }
  ]
}
```

**POST** - Add dimension to product
```json
{
  "tenantId": "...",
  "templateId": "temp1",
  "displayOrder": 0,
  "isRequired": true
}
```

### 3. Product Variant Combinations (SKUs)
`/api/tenant/products/[id]/variant-combinations`

**GET** - List all combinations
```json
{
  "combinations": [
    {
      "id": "combo1",
      "sku": "TSHIRT-SMA-RED",
      "barcode": "123456789",
      "price": 19.99,
      "cost": 10.00,
      "stock": 10,
      "isActive": true,
      "options": [
        {
          "option": {
            "id": "opt1",
            "value": "Small",
            "template": { "name": "Size" }
          }
        },
        {
          "option": {
            "id": "opt4",
            "value": "Red",
            "template": { "name": "Color" }
          }
        }
      ]
    }
  ]
}
```

**POST** - Create combinations

*Auto-generate all combinations:*
```json
{
  "tenantId": "...",
  "autoGenerate": true
}
```
This will create all possible combinations from assigned dimensions.
Example: 3 sizes × 2 colors = 6 combinations

*Manual creation:*
```json
{
  "tenantId": "...",
  "autoGenerate": false,
  "combinations": [
    {
      "sku": "TSHIRT-SMA-RED",
      "barcode": "123456789",
      "price": 19.99,
      "cost": 10.00,
      "stock": 10,
      "optionIds": ["opt1", "opt4"],
      "image": "https://..."
    }
  ]
}
```

## UI Flow

### 1. Configure Variant Dimensions

1. Navigate to `/dashboard/products/[id]/variants`
2. Click "Add Dimension"
3. Select template (Size, Color, etc.)
4. Set display order
5. Mark as required/optional

### 2. Generate Combinations

1. After adding dimensions, click "Generate All Combinations"
2. System creates all possible combinations automatically
3. Each combination gets:
   - Auto-generated SKU: `{product-sku}-{option1-code}-{option2-code}`
   - Default price from product
   - Default cost from product
   - Stock initialized to 0

### 3. Edit Combinations

1. View generated combinations in table/grid
2. Edit individual combination:
   - Change SKU
   - Set custom price
   - Add barcode
   - Update stock
   - Upload variant-specific image

### 4. Bulk Edit

1. Select multiple combinations
2. Apply changes to all:
   - Set price formula (e.g., base + $2 for Large)
   - Update stock
   - Set barcodes with pattern

## Example: Creating T-Shirt Variants

### Step 1: Create Master Templates (One-time)

```
POST /api/tenant/variant-templates
{
  "name": "Size",
  "options": [
    { "value": "Small", "displayOrder": 0 },
    { "value": "Medium", "displayOrder": 1 },
    { "value": "Large", "displayOrder": 2 }
  ]
}

POST /api/tenant/variant-templates
{
  "name": "Color",
  "options": [
    { "value": "Red", "displayOrder": 0 },
    { "value": "Blue", "displayOrder": 1 },
    { "value": "Green", "displayOrder": 2 }
  ]
}
```

### Step 2: Assign Dimensions to Product

```
POST /api/tenant/products/{tshirt-id}/variant-dimensions
{
  "tenantId": "...",
  "templateId": "{size-template-id}",
  "displayOrder": 0,
  "isRequired": true
}

POST /api/tenant/products/{tshirt-id}/variant-dimensions
{
  "tenantId": "...",
  "templateId": "{color-template-id}",
  "displayOrder": 1,
  "isRequired": true
}
```

### Step 3: Auto-Generate Combinations

```
POST /api/tenant/products/{tshirt-id}/variant-combinations
{
  "tenantId": "...",
  "autoGenerate": true
}
```

This creates 9 combinations:
- TSHIRT-SMA-RED (Small + Red)
- TSHIRT-SMA-BLU (Small + Blue)
- TSHIRT-SMA-GRE (Small + Green)
- TSHIRT-MED-RED (Medium + Red)
- TSHIRT-MED-BLU (Medium + Blue)
- TSHIRT-MED-GRE (Medium + Green)
- TSHIRT-LAR-RED (Large + Red)
- TSHIRT-LAR-BLU (Large + Blue)
- TSHIRT-LAR-GRE (Large + Green)

### Step 4: Customize Combinations

Update prices, stock, barcodes for each combination individually or in bulk.

## Migration

The migration script has been executed successfully on all tenant databases:

✅ Dropped old tables: `product_variant_configs`, `product_variant_options`
✅ Created new tables: `product_variant_dimensions`, `product_variant_combinations`, `product_variant_combination_options`
✅ Updated `order_items` to support `variantCombinationId`

## Key Benefits

1. **True E-commerce Variants**: Each combination is a separate SKU with its own inventory
2. **Flexible Pricing**: Different prices for different combinations (Large is more expensive)
3. **Individual Tracking**: Track stock, sales, popularity per combination
4. **Scalable**: Supports unlimited dimensions and options
5. **Auto-Generation**: Quickly create all combinations, then customize as needed

## Next Steps

- [ ] Update UI to support new combination system
- [ ] Add bulk edit functionality
- [ ] Test complete flow with actual product
- [ ] Add combination import/export
- [ ] Support combination images
- [ ] Add low stock alerts per combination
