# Master Variant Templates System

## Overview

The Master Variant Templates System allows you to create **reusable variant templates** (like "Size", "Color", "Material") with predefined options that can be applied to multiple products with product-specific pricing, SKU, and barcode configurations.

## Architecture

### 1. Master Variant Templates (Reusable)
Create variant type templates once, reuse across many products.

**Example Templates:**
- Size (with options: Small, Medium, Large, XL, XXL)
- Color (with options: Black, White, Red, Blue, Navy)
- Material (with options: Cotton, Polyester, Leather)
- Cup Size (with options: 8oz, 12oz, 16oz, 20oz)

### 2. Product-Specific Configurations
Assign templates to products and customize pricing/SKU/barcode per option.

**Example:** T-Shirt Product
- Uses "Size" template → Each size gets custom SKU and price
- Uses "Color" template → Each color gets custom SKU and barcode

## Database Schema

### VariantTemplate
Master templates defining types of variants.

| Column | Type | Description |
|--------|------|-------------|
| `id` | TEXT | Primary key |
| `name` | TEXT | Template name (e.g., "Size", "Color") |
| `description` | TEXT? | Optional description |
| `displayOrder` | INTEGER | Display order (default: 0) |
| `isActive` | BOOLEAN | Template active status (default: true) |
| `createdAt` | TIMESTAMP | Creation timestamp |
| `updatedAt` | TIMESTAMP | Last update timestamp |

**Relations:**
- `options` → VariantOption[] (one-to-many)
- `productConfigs` → ProductVariantConfig[] (one-to-many)

---

### VariantOption
Predefined options for each template.

| Column | Type | Description |
|--------|------|-------------|
| `id` | TEXT | Primary key |
| `templateId` | TEXT | Foreign key to VariantTemplate |
| `value` | TEXT | Option value (e.g., "Small", "Red") |
| `displayOrder` | INTEGER | Display order (default: 0) |
| `isActive` | BOOLEAN | Option active status (default: true) |
| `createdAt` | TIMESTAMP | Creation timestamp |
| `updatedAt` | TIMESTAMP | Last update timestamp |

**Relations:**
- `template` → VariantTemplate (many-to-one)
- `productOptions` → ProductVariantOption[] (one-to-many)

**Indexes:**
- `variant_options_templateId_idx` on `templateId`

---

### ProductVariantConfig
Links products to variant templates.

| Column | Type | Description |
|--------|------|-------------|
| `id` | TEXT | Primary key |
| `productId` | TEXT | Foreign key to Product |
| `templateId` | TEXT | Foreign key to VariantTemplate |
| `isRequired` | BOOLEAN | Must customer select? (default: false) |
| `displayOrder` | INTEGER | Display order (default: 0) |
| `isActive` | BOOLEAN | Config active status (default: true) |
| `createdAt` | TIMESTAMP | Creation timestamp |
| `updatedAt` | TIMESTAMP | Last update timestamp |

**Relations:**
- `product` → Product (many-to-one)
- `template` → VariantTemplate (many-to-one)
- `options` → ProductVariantOption[] (one-to-many)

**Indexes:**
- `product_variant_configs_productId_idx` on `productId`
- `product_variant_configs_templateId_idx` on `templateId`

---

### ProductVariantOption
Product-specific option configurations (custom price, SKU, barcode).

| Column | Type | Description |
|--------|------|-------------|
| `id` | TEXT | Primary key |
| `configId` | TEXT | Foreign key to ProductVariantConfig |
| `optionId` | TEXT | Foreign key to VariantOption |
| `price` | DECIMAL(10,2)? | Override price (null = use base + adjustment) |
| `priceAdjustment` | DECIMAL(10,2) | Price adjustment from base (default: 0) |
| `sku` | TEXT? | Product-specific SKU |
| `barcode` | TEXT? | Product-specific barcode |
| `stock` | INTEGER? | Optional stock tracking |
| `isActive` | BOOLEAN | Option active status (default: true) |
| `displayOrder` | INTEGER | Display order (default: 0) |
| `createdAt` | TIMESTAMP | Creation timestamp |
| `updatedAt` | TIMESTAMP | Last update timestamp |

**Relations:**
- `config` → ProductVariantConfig (many-to-one)
- `option` → VariantOption (many-to-one)

**Indexes:**
- `product_variant_options_configId_idx` on `configId`
- `product_variant_options_optionId_idx` on `optionId`

**Constraints:**
- `UNIQUE(configId, optionId)` - Each option configured once per product

---

## Migration Status

✅ **All 7 tenant databases successfully migrated:**
1. Store 23 - ✅ 4 tables created
2. Store 24 - ✅ 4 tables created
3. Store 25 - ✅ 4 tables created
4. Store 26 - ✅ 4 tables created
5. Store 27 - ✅ 4 tables created
6. Store 28 - ✅ 4 tables created
7. Store 29 - ✅ 4 tables created

**Tables Created:**
- `variant_templates` (master templates)
- `variant_options` (template options)
- `product_variant_configs` (product→template assignments)
- `product_variant_options` (product-specific option configs)

---

## Use Cases

### Example 1: T-Shirt with Reusable Size & Color Templates

#### Step 1: Create Master Templates (Once)

**Create "Size" Template:**
```json
{
  "name": "Size",
  "description": "Standard clothing sizes",
  "options": [
    { "value": "Small", "displayOrder": 0 },
    { "value": "Medium", "displayOrder": 1 },
    { "value": "Large", "displayOrder": 2 },
    { "value": "X-Large", "displayOrder": 3 },
    { "value": "2X-Large", "displayOrder": 4 }
  ]
}
```

**Create "Color" Template:**
```json
{
  "name": "Color",
  "description": "Standard color options",
  "options": [
    { "value": "Black", "displayOrder": 0 },
    { "value": "White", "displayOrder": 1 },
    { "value": "Navy", "displayOrder": 2 },
    { "value": "Red", "displayOrder": 3 }
  ]
}
```

#### Step 2: Apply to T-Shirt Product

**Assign Size Template:**
```json
{
  "productId": "tshirt_001",
  "templateId": "size_template_id",
  "isRequired": true,
  "options": [
    {
      "optionId": "small_id",
      "priceAdjustment": 0,
      "sku": "TSHIRT-S",
      "barcode": "123456789001"
    },
    {
      "optionId": "medium_id",
      "priceAdjustment": 0,
      "sku": "TSHIRT-M",
      "barcode": "123456789002"
    },
    {
      "optionId": "large_id",
      "priceAdjustment": 2.00,
      "sku": "TSHIRT-L",
      "barcode": "123456789003"
    },
    {
      "optionId": "xlarge_id",
      "priceAdjustment": 3.00,
      "sku": "TSHIRT-XL",
      "barcode": "123456789004"
    }
  ]
}
```

**Assign Color Template:**
```json
{
  "productId": "tshirt_001",
  "templateId": "color_template_id",
  "isRequired": true,
  "options": [
    {
      "optionId": "black_id",
      "priceAdjustment": 0,
      "sku": "TSHIRT-BLACK"
    },
    {
      "optionId": "white_id",
      "priceAdjustment": 0,
      "sku": "TSHIRT-WHITE"
    },
    {
      "optionId": "navy_id",
      "priceAdjustment": 1.00,
      "sku": "TSHIRT-NAVY"
    }
  ]
}
```

**Result:** Customer selects Large + Navy = $19.99 + $2.00 + $1.00 = $22.99

---

### Example 2: Coffee with Size & Add-ons

#### Master Templates (Reusable)

**Coffee Size Template:**
- 8oz (+$0)
- 12oz (+$0.50)
- 16oz (+$1.00)
- 20oz (+$1.50)

**Milk Options Template:**
- Whole Milk (+$0)
- Almond Milk (+$0.75)
- Oat Milk (+$0.75)
- Soy Milk (+$0.50)

**Coffee Extras Template:**
- Extra Shot (+$1.50)
- Whipped Cream (+$0.50)
- Caramel Drizzle (+$0.50)

#### Applied to Latte Product

```
Product: Latte (Base: $4.50)
├─ Size (Required)
│  ├─ 12oz (+$0.50) [SKU: LATTE-12OZ]
│  └─ 16oz (+$1.00) [SKU: LATTE-16OZ]
├─ Milk (Optional)
│  ├─ Oat Milk (+$0.75) [SKU: LATTE-OAT]
│  └─ Almond Milk (+$0.75) [SKU: LATTE-ALM]
└─ Extras (Optional)
   └─ Extra Shot (+$1.50) [SKU: LATTE-XSHOT]

Customer Selection: 16oz + Oat Milk + Extra Shot = $7.75
```

---

### Example 3: Pizza with Multiple Templates

#### Master Templates

**Pizza Size Template:**
- Small 10" (+$0)
- Medium 12" (+$3.00)
- Large 14" (+$5.00)
- X-Large 16" (+$7.00)

**Crust Type Template:**
- Regular (+$0)
- Thin (+$0)
- Thick (+$2.00)
- Stuffed (+$4.00)

**Toppings Template:**
- Pepperoni (+$2.00)
- Sausage (+$2.00)
- Mushrooms (+$1.50)
- Onions (+$1.00)
- Extra Cheese (+$2.00)

#### Applied to Cheese Pizza

**Product-Specific Configuration:**
```json
{
  "product": "Cheese Pizza",
  "basePrice": 12.00,
  "configs": [
    {
      "template": "Pizza Size",
      "isRequired": true,
      "options": [
        { "value": "Large 14\"", "price": 17.00, "sku": "PIZZA-L" }
      ]
    },
    {
      "template": "Crust Type",
      "isRequired": true,
      "options": [
        { "value": "Stuffed", "priceAdjustment": 4.00, "sku": "PIZZA-STUFFED" }
      ]
    },
    {
      "template": "Toppings",
      "isRequired": false,
      "options": [
        { "value": "Pepperoni", "priceAdjustment": 2.00 },
        { "value": "Extra Cheese", "priceAdjustment": 2.00 }
      ]
    }
  ]
}
```

**Result:** Large + Stuffed + Pepperoni + Extra Cheese = $25.00

---

## Benefits of Master Variant System

### 1. **Reusability**
- Create "Size" template once
- Apply to 100+ products instantly
- Update option globally (affects all products)

### 2. **Consistency**
- Same "Small/Medium/Large" across all clothing
- Consistent pricing structure
- Unified SKU patterns

### 3. **Flexibility**
- Product-specific pricing per option
- Custom SKU and barcode per product
- Optional stock tracking per variant

### 4. **Scalability**
- Add new products quickly
- Bulk apply templates
- Easy to maintain

### 5. **Product-Specific Customization**
- T-Shirt Large: +$2.00
- Hoodie Large: +$5.00
- Same "Large" option, different pricing

---

## API Endpoints (To Be Created)

### Master Variant Templates

1. **GET /api/tenant/variant-templates**
   - List all variant templates
   - Include options

2. **POST /api/tenant/variant-templates**
   - Create new template with options

3. **PUT /api/tenant/variant-templates/:id**
   - Update template and options

4. **DELETE /api/tenant/variant-templates/:id**
   - Delete template (cascade to options)

### Product Variant Configuration

5. **GET /api/tenant/products/:productId/variant-configs**
   - Get variant configurations for product

6. **POST /api/tenant/products/:productId/variant-configs**
   - Assign template to product with custom options

7. **PUT /api/tenant/products/:productId/variant-configs/:configId**
   - Update product variant configuration

8. **DELETE /api/tenant/products/:productId/variant-configs/:configId**
   - Remove variant from product

---

## Frontend UI Flow

### 1. Manage Master Templates Page

**Location:** `/dashboard/master-variants`

**Features:**
- List all variant templates
- Create/Edit/Delete templates
- Manage options per template
- Drag-and-drop reordering
- Active/Inactive toggles

**UI:**
```
┌─────────────────────────────────────────┐
│ Master Variant Templates                │
├─────────────────────────────────────────┤
│ [+ New Template]                        │
│                                         │
│ ┌─ Size Template ────────────────────┐ │
│ │ ✎ Edit  🗑️ Delete  ⚡ 3 products  │ │
│ │ Options (5):                        │ │
│ │ • Small (+$0)                       │ │
│ │ • Medium (+$0)                      │ │
│ │ • Large (+$0)                       │ │
│ │ • X-Large (+$0)                     │ │
│ │ • 2X-Large (+$0)                    │ │
│ └────────────────────────────────────┘ │
│                                         │
│ ┌─ Color Template ───────────────────┐ │
│ │ ✎ Edit  🗑️ Delete  ⚡ 5 products  │ │
│ │ Options (4):                        │ │
│ │ • Black (+$0)                       │ │
│ │ • White (+$0)                       │ │
│ │ • Navy (+$1.00)                     │ │
│ │ • Red (+$1.00)                      │ │
│ └────────────────────────────────────┘ │
└─────────────────────────────────────────┘
```

### 2. Product Variant Configuration

**Location:** In Product Create/Edit Form

**UI:**
```
┌─────────────────────────────────────────┐
│ Product: T-Shirt Basic                  │
│ Price: $19.99                           │
├─────────────────────────────────────────┤
│ Variant Configuration                   │
│                                         │
│ [+ Assign Variant Template]             │
│                                         │
│ ┌─ Size (Required) ──────────────────┐ │
│ │ Template: Size                      │ │
│ │ [✓] Small   SKU: [TSHIRT-S] +$0   │ │
│ │ [✓] Medium  SKU: [TSHIRT-M] +$0   │ │
│ │ [✓] Large   SKU: [TSHIRT-L] +$2   │ │
│ │ [✓] X-Large SKU: [TSHIRT-XL] +$3  │ │
│ │ [ ] 2X-Large (disabled)            │ │
│ └────────────────────────────────────┘ │
│                                         │
│ ┌─ Color (Required) ─────────────────┐ │
│ │ Template: Color                     │ │
│ │ [✓] Black   SKU: [TSHIRT-BLK] +$0 │ │
│ │ [✓] White   SKU: [TSHIRT-WHT] +$0 │ │
│ │ [✓] Navy    SKU: [TSHIRT-NVY] +$1 │ │
│ │ [ ] Red (disabled)                  │ │
│ └────────────────────────────────────┘ │
└─────────────────────────────────────────┘
```

---

## Next Steps

1. ✅ Database schema created
2. ✅ Migration completed (7/7 tenants)
3. ⏳ Create Master Variant Templates API
4. ⏳ Create Product Variant Configuration API
5. ⏳ Build Master Variants Management UI
6. ⏳ Update Product form with variant configuration
7. ⏳ Integrate with order creation
8. ⏳ Add barcode scanning support

---

## Backward Compatibility

The old `product_variants` and `product_variant_items` tables remain intact for backward compatibility. You can:
- Continue using old system
- Migrate data to new system
- Use both systems simultaneously
- Gradually phase out old system

---

## Comparison: Old vs New System

| Feature | Old System | New System (Master) |
|---------|-----------|---------------------|
| **Reusability** | ❌ Per product | ✅ Reusable templates |
| **Consistency** | ❌ Manual | ✅ Automatic |
| **Bulk Apply** | ❌ No | ✅ Yes |
| **Product Customization** | ✅ Yes | ✅ Yes + Better |
| **Barcode Support** | ❌ No | ✅ Yes |
| **Stock Tracking** | ✅ Yes | ✅ Yes |
| **SKU per Option** | ✅ Yes | ✅ Yes + Barcode |
| **Maintenance** | ❌ High | ✅ Low |
