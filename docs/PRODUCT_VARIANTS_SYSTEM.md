# Product Variants System - Implementation Summary

## Overview
Added product variant and variant item tables to support product variations like size, color, material, etc. This allows selling the same product with different options and pricing.

## Database Schema

### Tables Created

#### 1. `product_variants` Table
Defines variant types for products (e.g., "Size", "Color", "Material")

| Column | Type | Description |
|--------|------|-------------|
| `id` | TEXT | Primary key |
| `productId` | TEXT | Foreign key to products table |
| `name` | TEXT | Variant name (e.g., "Size", "Color") |
| `displayOrder` | INTEGER | Sort order for display |
| `isRequired` | BOOLEAN | Must select when ordering |
| `isActive` | BOOLEAN | Enable/disable variant |
| `createdAt` | TIMESTAMP | Creation timestamp |
| `updatedAt` | TIMESTAMP | Last update timestamp |

**Indexes:**
- `product_variants_productId_idx` on `productId`

**Foreign Keys:**
- `productId` → `products.id` (CASCADE on delete)

#### 2. `product_variant_items` Table
Defines specific values for each variant (e.g., "Small", "Medium", "Large" for Size)

| Column | Type | Description |
|--------|------|-------------|
| `id` | TEXT | Primary key |
| `variantId` | TEXT | Foreign key to product_variants |
| `value` | TEXT | Option value (e.g., "Small", "Red") |
| `priceAdjustment` | DECIMAL(10,2) | Additional price for this option |
| `sku` | TEXT | Optional unique SKU for this variant |
| `stock` | INTEGER | Optional separate stock tracking |
| `isActive` | BOOLEAN | Enable/disable option |
| `displayOrder` | INTEGER | Sort order for display |
| `createdAt` | TIMESTAMP | Creation timestamp |
| `updatedAt` | TIMESTAMP | Last update timestamp |

**Indexes:**
- `product_variant_items_variantId_idx` on `variantId`

**Foreign Keys:**
- `variantId` → `product_variants.id` (CASCADE on delete)

### Prisma Schema

```prisma
model Product {
  id          String   @id @default(cuid())
  // ... existing fields
  variants    ProductVariant[]
}

model ProductVariant {
  id          String   @id @default(cuid())
  productId   String
  name        String   // e.g., "Size", "Color", "Material"
  displayOrder Int     @default(0)
  isRequired  Boolean  @default(false)
  isActive    Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  product     Product  @relation(fields: [productId], references: [id], onDelete: Cascade)
  items       ProductVariantItem[]
}

model ProductVariantItem {
  id          String   @id @default(cuid())
  variantId   String
  value       String   // e.g., "Small", "Red", "Cotton"
  priceAdjustment Decimal @default(0) @db.Decimal(10, 2)
  sku         String?
  stock       Int?
  isActive    Boolean  @default(true)
  displayOrder Int     @default(0)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  variant     ProductVariant @relation(fields: [variantId], references: [id], onDelete: Cascade)
}
```

## Use Cases & Examples

### Example 1: T-Shirt with Size and Color

**Product**: "Basic T-Shirt" - $20.00

**Variants:**
1. **Size** (Required)
   - Small (+$0.00)
   - Medium (+$0.00)
   - Large (+$0.00)
   - XL (+$2.00)
   - XXL (+$4.00)

2. **Color** (Required)
   - White (+$0.00)
   - Black (+$0.00)
   - Red (+$1.00)
   - Blue (+$1.00)

**Final Pricing:**
- Small White T-Shirt: $20.00
- XL Red T-Shirt: $23.00 ($20 + $2 + $1)
- XXL Blue T-Shirt: $25.00 ($20 + $4 + $1)

### Example 2: Coffee with Options

**Product**: "Latte" - $4.50

**Variants:**
1. **Size** (Required)
   - Small (+$0.00)
   - Medium (+$0.50)
   - Large (+$1.00)

2. **Milk Type** (Optional)
   - Regular (+$0.00)
   - Soy (+$0.50)
   - Almond (+$0.75)
   - Oat (+$0.75)

3. **Extras** (Optional)
   - Extra Shot (+$1.00)
   - Whipped Cream (+$0.50)

**Final Pricing:**
- Small Latte with Regular Milk: $4.50
- Large Latte with Oat Milk + Extra Shot: $7.25 ($4.50 + $1.00 + $0.75 + $1.00)

### Example 3: Pizza with Custom Options

**Product**: "Margherita Pizza" - $12.00

**Variants:**
1. **Size** (Required)
   - Personal 10" (+$0.00)
   - Medium 12" (+$3.00)
   - Large 14" (+$6.00)
   - Family 18" (+$10.00)

2. **Crust** (Required)
   - Regular (+$0.00)
   - Thin Crust (+$0.00)
   - Thick Crust (+$1.50)
   - Stuffed Crust (+$3.00)

3. **Extra Toppings** (Optional)
   - Each additional topping (+$1.50)

## Migration Summary

### Migration Results
```
✅ Store 23 - Successfully migrated
✅ Store 24 - Successfully migrated
✅ Store 25 - Successfully migrated
✅ Store 26 - Successfully migrated
✅ Store 27 - Successfully migrated
✅ Store 28 - Successfully migrated
✅ Store 29 - Successfully migrated

📊 Final: 7/7 (100% Success)
```

### Tables Added Per Tenant
- `product_variants` - Variant types (Size, Color, etc.)
- `product_variant_items` - Variant options (Small, Red, etc.)

### Indexes Created
- Fast lookup by product ID
- Fast lookup by variant ID
- Efficient queries for product with variants

## API Design Suggestions

### Create Product with Variants

```typescript
POST /api/tenant/products

{
  "name": "Basic T-Shirt",
  "price": 20.00,
  "sku": "TSHIRT-001",
  // ... other product fields
  "variants": [
    {
      "name": "Size",
      "isRequired": true,
      "displayOrder": 1,
      "items": [
        { "value": "Small", "priceAdjustment": 0, "displayOrder": 1 },
        { "value": "Medium", "priceAdjustment": 0, "displayOrder": 2 },
        { "value": "Large", "priceAdjustment": 0, "displayOrder": 3 },
        { "value": "XL", "priceAdjustment": 2.00, "displayOrder": 4 },
        { "value": "XXL", "priceAdjustment": 4.00, "displayOrder": 5 }
      ]
    },
    {
      "name": "Color",
      "isRequired": true,
      "displayOrder": 2,
      "items": [
        { "value": "White", "priceAdjustment": 0, "displayOrder": 1 },
        { "value": "Black", "priceAdjustment": 0, "displayOrder": 2 },
        { "value": "Red", "priceAdjustment": 1.00, "displayOrder": 3 },
        { "value": "Blue", "priceAdjustment": 1.00, "displayOrder": 4 }
      ]
    }
  ]
}
```

### Get Product with Variants

```typescript
GET /api/tenant/products/:id

Response:
{
  "id": "product-123",
  "name": "Basic T-Shirt",
  "price": 20.00,
  "variants": [
    {
      "id": "variant-1",
      "name": "Size",
      "isRequired": true,
      "displayOrder": 1,
      "items": [
        {
          "id": "item-1",
          "value": "Small",
          "priceAdjustment": 0.00,
          "displayOrder": 1,
          "isActive": true
        },
        // ... more items
      ]
    },
    // ... more variants
  ]
}
```

### Add to Cart with Variant Selection

```typescript
POST /api/tenant/cart/add

{
  "productId": "product-123",
  "quantity": 2,
  "selectedVariants": [
    {
      "variantId": "variant-1",
      "itemId": "item-4",  // XL
      "value": "XL",
      "priceAdjustment": 2.00
    },
    {
      "variantId": "variant-2",
      "itemId": "item-8",  // Red
      "value": "Red",
      "priceAdjustment": 1.00
    }
  ]
}

// Calculated price: $20 + $2 + $1 = $23 per item
// Total: $23 × 2 = $46
```

## Frontend UI Suggestions

### Product Variants Selection UI

```tsx
<div className="space-y-4">
  {/* Size Variant */}
  <div>
    <Label>Size <span className="text-red-500">*</span></Label>
    <div className="grid grid-cols-5 gap-2 mt-2">
      {sizeVariant.items.map((item) => (
        <Button
          key={item.id}
          variant={selectedSize === item.id ? "default" : "outline"}
          onClick={() => setSelectedSize(item.id)}
        >
          {item.value}
          {item.priceAdjustment > 0 && (
            <span className="ml-1 text-xs">+${item.priceAdjustment}</span>
          )}
        </Button>
      ))}
    </div>
  </div>

  {/* Color Variant */}
  <div>
    <Label>Color <span className="text-red-500">*</span></Label>
    <div className="flex gap-2 mt-2">
      {colorVariant.items.map((item) => (
        <div
          key={item.id}
          className={cn(
            "w-12 h-12 rounded-full border-2 cursor-pointer",
            selectedColor === item.id ? "border-primary" : "border-muted"
          )}
          style={{ backgroundColor: item.value.toLowerCase() }}
          onClick={() => setSelectedColor(item.id)}
        />
      ))}
    </div>
  </div>

  {/* Price Display */}
  <div className="pt-4 border-t">
    <div className="flex justify-between text-lg font-bold">
      <span>Total Price:</span>
      <span>${calculatePrice()}</span>
    </div>
  </div>
</div>
```

### Product Management UI

```tsx
<Card>
  <CardHeader>
    <CardTitle>Product Variants</CardTitle>
    <CardDescription>
      Add variants like size, color, or material with different pricing
    </CardDescription>
  </CardHeader>
  <CardContent>
    {variants.map((variant, vIndex) => (
      <div key={vIndex} className="space-y-4 p-4 border rounded-lg">
        <div className="flex items-center justify-between">
          <Input
            placeholder="Variant name (e.g., Size, Color)"
            value={variant.name}
            onChange={(e) => updateVariantName(vIndex, e.target.value)}
          />
          <div className="flex items-center gap-2">
            <Checkbox
              checked={variant.isRequired}
              onCheckedChange={(checked) => 
                updateVariantRequired(vIndex, checked)
              }
            />
            <Label>Required</Label>
          </div>
        </div>

        {/* Variant Items */}
        {variant.items.map((item, iIndex) => (
          <div key={iIndex} className="flex gap-2">
            <Input
              placeholder="Option (e.g., Small, Red)"
              value={item.value}
              onChange={(e) => updateItemValue(vIndex, iIndex, e.target.value)}
            />
            <Input
              type="number"
              placeholder="Price adjustment"
              value={item.priceAdjustment}
              onChange={(e) => 
                updateItemPrice(vIndex, iIndex, parseFloat(e.target.value))
              }
            />
            <Button
              variant="ghost"
              size="icon"
              onClick={() => removeItem(vIndex, iIndex)}
            >
              <IconTrash className="h-4 w-4" />
            </Button>
          </div>
        ))}

        <Button
          variant="outline"
          onClick={() => addItem(vIndex)}
        >
          Add Option
        </Button>
      </div>
    ))}

    <Button onClick={addVariant}>
      <IconPlus className="h-4 w-4 mr-2" />
      Add Variant
    </Button>
  </CardContent>
</Card>
```

## Benefits

### 1. Flexible Product Configuration
- ✅ Support multiple product options
- ✅ Dynamic pricing based on selections
- ✅ Required vs optional variants
- ✅ Separate SKU tracking per variant

### 2. Better Inventory Management
- ✅ Track stock per variant item
- ✅ Know which sizes/colors are available
- ✅ Prevent overselling specific variants

### 3. Enhanced Customer Experience
- ✅ Clear option selection
- ✅ Real-time price updates
- ✅ Visual variant displays (color swatches)
- ✅ Required field validation

### 4. Business Intelligence
- ✅ Track popular variant combinations
- ✅ Analyze pricing effectiveness
- ✅ Identify best-selling options
- ✅ Optimize inventory based on demand

## Implementation Checklist

### Backend
- [x] Create database schema
- [x] Add to tenant-database-manager
- [x] Create migration script
- [x] Run migration on all tenants
- [ ] Create API endpoints (CRUD for variants)
- [ ] Add variant support in product endpoints
- [ ] Update order creation to handle variants

### Frontend
- [ ] Product creation form with variants
- [ ] Product edit form with variants
- [ ] Variant selection UI for customers
- [ ] Price calculation with variants
- [ ] Cart handling with variants
- [ ] Order display with variant details

### Testing
- [ ] Test product creation with variants
- [ ] Test variant price calculations
- [ ] Test required vs optional variants
- [ ] Test inventory tracking per variant
- [ ] Test order creation with variants
- [ ] Test variant updates and deletions

## Database Queries Examples

### Create Product with Variants

```typescript
const product = await tenantPrisma.product.create({
  data: {
    name: "Basic T-Shirt",
    price: 20.00,
    sku: "TSHIRT-001",
    variants: {
      create: [
        {
          name: "Size",
          isRequired: true,
          displayOrder: 1,
          items: {
            create: [
              { value: "Small", priceAdjustment: 0, displayOrder: 1 },
              { value: "Medium", priceAdjustment: 0, displayOrder: 2 },
              { value: "Large", priceAdjustment: 0, displayOrder: 3 },
              { value: "XL", priceAdjustment: 2.00, displayOrder: 4 },
            ]
          }
        }
      ]
    }
  },
  include: {
    variants: {
      include: {
        items: true
      }
    }
  }
})
```

### Get Product with Variants

```typescript
const product = await tenantPrisma.product.findUnique({
  where: { id: productId },
  include: {
    variants: {
      where: { isActive: true },
      orderBy: { displayOrder: 'asc' },
      include: {
        items: {
          where: { isActive: true },
          orderBy: { displayOrder: 'asc' }
        }
      }
    }
  }
})
```

### Calculate Final Price

```typescript
function calculatePrice(
  basePrice: number,
  selectedVariants: { itemId: string, priceAdjustment: number }[]
): number {
  return selectedVariants.reduce(
    (total, variant) => total + variant.priceAdjustment,
    basePrice
  )
}

// Example:
const finalPrice = calculatePrice(20.00, [
  { itemId: "item-4", priceAdjustment: 2.00 },  // XL
  { itemId: "item-8", priceAdjustment: 1.00 }   // Red
])
// Result: $23.00
```

## Files Modified

1. ✅ `prisma/schema-tenant.prisma` - Schema definitions
2. ✅ `lib/tenant-database-manager.ts` - Table creation SQL
3. ✅ `scripts/migrate-add-product-variants.ts` - Migration script (NEW)

## Next Steps

1. **Create API Endpoints**
   - `POST /api/tenant/products/:id/variants` - Add variant
   - `PUT /api/tenant/products/:id/variants/:variantId` - Update variant
   - `DELETE /api/tenant/products/:id/variants/:variantId` - Delete variant
   - `POST /api/tenant/products/:id/variants/:variantId/items` - Add item
   - `PUT /api/tenant/variants/items/:itemId` - Update item
   - `DELETE /api/tenant/variants/items/:itemId` - Delete item

2. **Build Product Management UI**
   - Variant creation interface
   - Drag-and-drop reordering
   - Bulk operations
   - Preview mode

3. **Update Order Creation**
   - Variant selection for products
   - Price calculation display
   - Validation for required variants
   - Cart with variant display

4. **Reporting & Analytics**
   - Popular variant combinations
   - Variant sales analysis
   - Inventory alerts per variant
   - Price optimization insights

---

**Status**: ✅ Database Schema Complete
**Migration Date**: 2025-11-27
**Databases Migrated**: 7/7 (100%)
**Next Phase**: API & UI Implementation
