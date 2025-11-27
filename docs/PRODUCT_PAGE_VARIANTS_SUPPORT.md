# Product Page - Master Variants Support

## Changes Made

### 1. Products Page UI (`app/dashboard/products/page.tsx`)

**Updated Product Interface:**
```typescript
interface Product {
  id: string
  sku: string
  name: string
  price: number
  cost?: number
  stock: number
  isActive: boolean
  category?: {
    id: string
    name: string
  }
  variantConfigs?: {
    id: string
    isRequired: boolean
    template: {
      id: string
      name: string
    }
  }[]
  _count?: {
    variantConfigs: number
  }
}
```

**Added "Variants" Column to Table:**
- Shows variant count badge
- Example: "2 variants" or "1 variant"
- Shows "-" if no variants configured

**Table Structure:**
| SKU | Name | Category | **Variants** | Price | Cost | Stock | Status | Actions |

**Example Display:**
```
TSHIRT-001 | Basic T-Shirt | Clothing | 2 variants | $19.99 | $10.00 | 100 | Active | [Edit] [Delete]
```

---

### 2. Products API (`app/api/tenant/products/route.ts`)

**Updated GET Endpoint:**
```typescript
const products = await tenantDb.product.findMany({
  where,
  include: {
    category: {
      select: {
        id: true,
        name: true,
      },
    },
    _count: {
      select: {
        variantConfigs: true,  // ← Added variant count
      },
    },
  },
  // ...
})
```

**What it does:**
- Counts how many variant templates are assigned to each product
- Returns count in `_count.variantConfigs` field
- Displayed as badge in products table

---

### 3. Single Product API (`app/api/tenant/products/[id]/route.ts`)

**Fixed Async Params (Next.js 15):**
All routes updated to handle async params:
- `{ params: { id: string } }` → `{ params: Promise<{ id: string }> }`
- Added `const { id } = await params` before using

**Updated GET Endpoint with Full Variant Data:**
```typescript
const product = await tenantDb.product.findUnique({
  where: { id: id },
  include: {
    category: true,
    variantConfigs: {
      include: {
        template: {
          select: {
            id: true,
            name: true,
            description: true,
          },
        },
        options: {
          include: {
            option: {
              select: {
                id: true,
                value: true,
                displayOrder: true,
              },
            },
          },
          orderBy: {
            displayOrder: 'asc',
          },
        },
      },
      orderBy: {
        displayOrder: 'asc',
      },
    },
  },
})
```

**What it returns:**
```json
{
  "id": "prod_123",
  "name": "Basic T-Shirt",
  "sku": "TSHIRT-001",
  "price": 19.99,
  "category": { "id": "cat_1", "name": "Clothing" },
  "variantConfigs": [
    {
      "id": "config_1",
      "isRequired": true,
      "displayOrder": 0,
      "template": {
        "id": "template_size",
        "name": "Size",
        "description": "Standard clothing sizes"
      },
      "options": [
        {
          "id": "opt_1",
          "price": null,
          "priceAdjustment": 0,
          "sku": "TSHIRT-S",
          "barcode": "123456789001",
          "stock": 50,
          "option": {
            "id": "size_small",
            "value": "Small",
            "displayOrder": 0
          }
        },
        {
          "id": "opt_2",
          "price": null,
          "priceAdjustment": 2.00,
          "sku": "TSHIRT-L",
          "barcode": "123456789003",
          "stock": 30,
          "option": {
            "id": "size_large",
            "value": "Large",
            "displayOrder": 2
          }
        }
      ]
    },
    {
      "id": "config_2",
      "isRequired": true,
      "displayOrder": 1,
      "template": {
        "id": "template_color",
        "name": "Color",
        "description": "Standard color options"
      },
      "options": [
        {
          "id": "opt_3",
          "price": null,
          "priceAdjustment": 0,
          "sku": "TSHIRT-BLACK",
          "barcode": null,
          "stock": null,
          "option": {
            "id": "color_black",
            "value": "Black",
            "displayOrder": 0
          }
        }
      ]
    }
  ]
}
```

---

## Visual Example

### Before (No Variants Column)
```
┌────────────┬──────────────┬──────────┬─────────┬────────┬───────┬────────┬─────────┐
│ SKU        │ Name         │ Category │ Price   │ Cost   │ Stock │ Status │ Actions │
├────────────┼──────────────┼──────────┼─────────┼────────┼───────┼────────┼─────────┤
│ TSHIRT-001 │ Basic T-Shirt│ Clothing │ $19.99  │ $10.00 │ 100   │ Active │ [Edit]  │
│ HOODIE-001 │ Basic Hoodie │ Clothing │ $39.99  │ $20.00 │ 50    │ Active │ [Edit]  │
└────────────┴──────────────┴──────────┴─────────┴────────┴───────┴────────┴─────────┘
```

### After (With Variants Column) ✅
```
┌────────────┬──────────────┬──────────┬───────────┬─────────┬────────┬───────┬────────┬─────────┐
│ SKU        │ Name         │ Category │ Variants  │ Price   │ Cost   │ Stock │ Status │ Actions │
├────────────┼──────────────┼──────────┼───────────┼─────────┼────────┼───────┼────────┼─────────┤
│ TSHIRT-001 │ Basic T-Shirt│ Clothing │ 2 variants│ $19.99  │ $10.00 │ 100   │ Active │ [Edit]  │
│ HOODIE-001 │ Basic Hoodie │ Clothing │ 2 variants│ $39.99  │ $20.00 │ 50    │ Active │ [Edit]  │
│ MUG-001    │ Coffee Mug   │ Kitchen  │ -         │ $12.99  │ $5.00  │ 200   │ Active │ [Edit]  │
└────────────┴──────────────┴──────────┴───────────┴─────────┴────────┴───────┴────────┴─────────┘
```

**Variant Badge Styles:**
- `2 variants` - Secondary badge with variant count
- `-` - Gray text when no variants configured

---

## How It Works

### 1. Product List Page
- Fetches products with `_count.variantConfigs`
- Displays variant count in table
- Shows badge: "2 variants" or "-"

### 2. Edit Product
When editing a product:
1. Click [Edit] button
2. Product data fetched via GET `/api/tenant/products/:id`
3. Full variant configurations loaded
4. ProductForm can display/edit variants (future enhancement)

### 3. Data Flow
```
┌─────────────────┐
│ Products Table  │
│  - Show count   │
└────────┬────────┘
         │ Click Edit
         ▼
┌─────────────────┐
│ Product Detail  │
│  - Load full    │
│    variant data │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ ProductForm     │
│  - Edit product │
│  - (Manage      │
│    variants)    │
└─────────────────┘
```

---

## Next Steps

### Completed ✅
- [x] Add variant count to products table
- [x] Update Product interface to include variants
- [x] Update products API to include `_count`
- [x] Update single product API to include full variant data
- [x] Fix async params for Next.js 15

### To Do 🚧
- [ ] Create Master Variant Templates Management UI
- [ ] Add variant configuration section to ProductForm
- [ ] Create API endpoints for variant template CRUD
- [ ] Create API endpoints for product variant configuration
- [ ] Add variant selection to order creation
- [ ] Add variant filtering to product search

---

## API Endpoints Status

### Products
- ✅ `GET /api/tenant/products` - Lists products with variant count
- ✅ `GET /api/tenant/products/:id` - Get product with full variant data
- ✅ `PUT /api/tenant/products/:id` - Update product
- ✅ `DELETE /api/tenant/products/:id` - Delete product
- ✅ All routes support Next.js 15 async params

### Variants (Old System - Still Active)
- ✅ `GET /api/tenant/products/variants` - List products with old variants
- ✅ `POST /api/tenant/products/:id/variants` - Create variant
- ✅ `PUT /api/tenant/products/:id/variants/:variantId` - Update variant
- ✅ `DELETE /api/tenant/products/:id/variants/:variantId` - Delete variant

### Master Variants (New System - To Be Created)
- ⏳ `GET /api/tenant/variant-templates` - List master templates
- ⏳ `POST /api/tenant/variant-templates` - Create template
- ⏳ `PUT /api/tenant/variant-templates/:id` - Update template
- ⏳ `DELETE /api/tenant/variant-templates/:id` - Delete template
- ⏳ `GET /api/tenant/products/:id/variant-configs` - Get product variants
- ⏳ `POST /api/tenant/products/:id/variant-configs` - Assign template to product
- ⏳ `PUT /api/tenant/products/:id/variant-configs/:configId` - Update config
- ⏳ `DELETE /api/tenant/products/:id/variant-configs/:configId` - Remove variant

---

## Testing Checklist

### Products Table
- [ ] Verify "Variants" column displays
- [ ] Check variant count badge shows correctly
- [ ] Confirm "-" shows for products without variants
- [ ] Test search functionality still works
- [ ] Verify pagination works

### Product Edit
- [ ] Click Edit on product with variants
- [ ] Verify full variant data loads
- [ ] Check variant configs in API response
- [ ] Confirm variant options are ordered correctly

### API
- [ ] Test GET /api/tenant/products returns `_count.variantConfigs`
- [ ] Test GET /api/tenant/products/:id returns full variant data
- [ ] Verify variant configs are nested correctly
- [ ] Check ordering by displayOrder works

---

## Migration Path

### Old System → New System

**Old Way (Per-Product Variants):**
```
Product: T-Shirt
  └─ Variant: Size (created per product)
      ├─ Small (+$0)
      ├─ Medium (+$0)
      └─ Large (+$2)
```

**New Way (Master Templates):**
```
Master Template: Size
  ├─ Small
  ├─ Medium
  ├─ Large
  └─ X-Large

Product: T-Shirt → Uses "Size" template
  ├─ Small: SKU=TSHIRT-S, +$0
  ├─ Large: SKU=TSHIRT-L, +$2
  └─ X-Large: SKU=TSHIRT-XL, +$3

Product: Hoodie → Uses same "Size" template
  ├─ Small: SKU=HOODIE-S, +$0
  ├─ Large: SKU=HOODIE-L, +$5
  └─ X-Large: SKU=HOODIE-XL, +$7
```

**Benefits:**
1. Create "Size" once, reuse everywhere
2. Consistent naming across products
3. Product-specific pricing per option
4. Barcode support per variant
5. Easier maintenance

---

## Summary

The products page now fully supports displaying variant information:
- ✅ Shows variant count in table
- ✅ Loads full variant configurations when editing
- ✅ API returns complete variant data with templates and options
- ✅ Next.js 15 async params supported
- ✅ Ready for variant management UI integration

The foundation is ready for the next phase: creating the Master Variant Templates management UI!
