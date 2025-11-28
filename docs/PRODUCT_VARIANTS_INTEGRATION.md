# Product Variants Integration - Complete Setup Guide

## 📁 File Structure

```
app/
├── api/
│   └── tenant/
│       ├── variant-templates/              # Master Variant Templates API
│       │   ├── route.ts                    # GET (list), POST (create)
│       │   └── [id]/
│       │       └── route.ts                # GET, PUT, DELETE
│       └── products/
│           └── [id]/
│               ├── route.ts                # Product CRUD
│               └── variant-configs/        # Product Variant Configuration API ✅
│                   ├── route.ts            # GET (list), POST (assign template)
│                   └── [configId]/
│                       └── route.ts        # GET, PUT, DELETE config
│
├── dashboard/
│   ├── master-variants/                    # Master Variants Management UI
│   │   └── page.tsx                        # Create/Edit/Delete templates
│   ├── products/
│   │   ├── page.tsx                        # Products list with variant config link ✅
│   │   └── [id]/
│   │       └── variants/                   # Product Variant Configuration UI ✅
│   │           └── page.tsx                # Assign/Configure variants per product
│   └── product-variants/
│       └── page.tsx                        # Legacy variant page (can be removed)
│
└── components/
    ├── app-sidebar.tsx                     # Navigation with Master Variants link
    └── ui/
        ├── dialog.tsx                      # Modal component
        ├── select.tsx                      # Dropdown component
        └── ...other components
```

## 🔗 How Everything Connects

### 1. Create Master Variant Templates

**Page**: `/dashboard/master-variants`

**Actions**:
- Create reusable templates (Size, Color, Material)
- Add options to each template (Small, Medium, Large)
- Edit or delete templates

**API Used**:
- `GET /api/tenant/variant-templates` - List all templates
- `POST /api/tenant/variant-templates` - Create new template
- `PUT /api/tenant/variant-templates/[id]` - Update template
- `DELETE /api/tenant/variant-templates/[id]` - Delete template

### 2. Assign Variants to Products

**Page**: `/dashboard/products`

**Actions**:
1. Click the **Settings icon (⚙️)** next to any product
2. Opens `/dashboard/products/[id]/variants`

**Link Code** (in `products/page.tsx`):
```tsx
<Button
  variant="ghost"
  size="icon"
  title="Configure Variants"
  onClick={() => router.push(`/dashboard/products/${product.id}/variants`)}
>
  <IconSettings className="h-4 w-4" />
</Button>
```

### 3. Configure Product Variants

**Page**: `/dashboard/products/[id]/variants`

**Actions**:
- View all variants assigned to this product
- Add new variant template to product
- Configure prices, SKU, barcode per option
- Set variant as required/optional
- Remove variants from product

**API Used**:
- `GET /api/tenant/products/[id]/variant-configs` - List product's variants
- `POST /api/tenant/products/[id]/variant-configs` - Assign template to product
- `PUT /api/tenant/products/[id]/variant-configs/[configId]` - Update config
- `DELETE /api/tenant/products/[id]/variant-configs/[configId]` - Remove variant

## 🔍 Verification Checklist

### ✅ Files Exist
- [x] `/app/api/tenant/products/[id]/variant-configs/route.ts`
- [x] `/app/api/tenant/products/[id]/variant-configs/[configId]/route.ts`
- [x] `/app/dashboard/products/[id]/variants/page.tsx`
- [x] `/app/dashboard/master-variants/page.tsx`
- [x] `/components/ui/dialog.tsx`
- [x] `/components/ui/select.tsx`

### ✅ Navigation Works
- [x] "Master Variants" link in sidebar → `/dashboard/master-variants`
- [x] Settings icon in products list → `/dashboard/products/[id]/variants`
- [x] Back button in variant config page → `/dashboard/products`

### ✅ API Routes Configured
- [x] Dynamic route uses consistent `[id]` parameter (not `[productId]`)
- [x] All routes use `{ params: Promise<{ id: string }> }`
- [x] Proper destructuring: `const { id: productId } = await params`

### ✅ Error Handling
- [x] Frontend: Null checks for `priceAdjustment` before calling `.toFixed()`
- [x] API: Nullish coalescing `priceAdjustment ?? 0` to ensure always a number
- [x] Proper tenant isolation and authentication checks

## 🧪 Testing Steps

### Test 1: Create Master Variant Template
1. Go to `/dashboard/master-variants`
2. Click "Add Template"
3. Enter:
   - Name: "Size"
   - Description: "Clothing sizes"
4. Add options: Small, Medium, Large, XL
5. Click "Save"
6. ✅ Should see template in list

### Test 2: Assign Variant to Product
1. Go to `/dashboard/products`
2. Click **Settings icon (⚙️)** on any product
3. Click "Add Variant"
4. Select "Size" template
5. Configure options:
   - Small: Price $18, SKU "PROD-S"
   - Medium: Price $20, SKU "PROD-M"
   - Large: Price $22, SKU "PROD-L"
   - XL: Price Adjustment +$5, SKU "PROD-XL"
6. Check "Required"
7. Click "Add Variant"
8. ✅ Should see variant configuration displayed

### Test 3: Edit Variant Configuration
1. On variant config page, click **Edit icon** on a variant
2. Change prices or SKUs
3. Click "Update Variant"
4. ✅ Changes should be saved

### Test 4: Remove Variant
1. On variant config page, click **Delete icon** on a variant
2. Confirm deletion
3. ✅ Variant should be removed

## 🐛 Common Issues & Solutions

### Issue 1: 404 Page Not Found
**Symptom**: Clicking Settings icon shows "Page Not Found"

**Cause**: Dynamic route slug mismatch (`[id]` vs `[productId]`)

**Solution**: ✅ Already fixed - all routes use `[id]`

### Issue 2: `priceAdjustment.toFixed is not a function`
**Symptom**: Error when viewing variant configurations

**Cause**: `priceAdjustment` is `null` or `undefined`

**Solution**: ✅ Already fixed
- Frontend: Added null checks before calling `.toFixed()`
- API: Use `?? 0` instead of `|| 0`

### Issue 3: Variant Configuration Not Saving
**Symptom**: Click "Add Variant" but nothing happens

**Possible Causes**:
1. Tenant ID not set
2. Template not selected
3. API endpoint not reachable

**Debug Steps**:
```javascript
// Check browser console (F12) for:
console.log("Product ID:", productId)
console.log("Tenant ID:", tenantId)
console.log("Selected Template:", selectedTemplate)
```

### Issue 4: Templates Not Loading
**Symptom**: Template dropdown is empty

**Possible Causes**:
1. No templates created yet
2. API error

**Solution**:
1. Create templates first at `/dashboard/master-variants`
2. Check browser console for API errors
3. Verify API endpoint: `GET /api/tenant/variant-templates`

## 📊 Database Schema Reference

```prisma
model VariantTemplate {
  id          String   @id @default(cuid())
  tenantId    String
  name        String   // e.g., "Size", "Color"
  description String?
  options     VariantOption[]
  configs     ProductVariantConfig[]
}

model VariantOption {
  id           String   @id @default(cuid())
  templateId   String
  value        String   // e.g., "Small", "Red"
  displayOrder Int
  template     VariantTemplate @relation(...)
  productOptions ProductVariantOption[]
}

model ProductVariantConfig {
  id           String   @id @default(cuid())
  productId    String
  templateId   String
  isRequired   Boolean  @default(false)
  displayOrder Int      @default(0)
  isActive     Boolean  @default(true)
  product      Product  @relation(...)
  template     VariantTemplate @relation(...)
  options      ProductVariantOption[]
}

model ProductVariantOption {
  id              String   @id @default(cuid())
  configId        String
  optionId        String
  price           Decimal? // Override base price
  priceAdjustment Decimal  @default(0) // Add/subtract from base
  sku             String?  // Unique SKU
  barcode         String?
  stock           Int?
  isActive        Boolean  @default(true)
  displayOrder    Int      @default(0)
  config          ProductVariantConfig @relation(...)
  option          VariantOption @relation(...)
  
  @@unique([configId, optionId])
}
```

## 🎯 Next Steps

1. ✅ All core functionality implemented
2. 🔄 Optional: Integrate variant selection in product form
3. 🔄 Optional: Add variant combination generator
4. 🔄 Optional: Add variant images
5. 🔄 Optional: Add inventory tracking per variant

## 📝 Summary

All files are in place and connected:
- ✅ Master Variants API - Complete
- ✅ Master Variants UI - Complete
- ✅ Product Variant Config API - Complete
- ✅ Product Variant Config UI - Complete
- ✅ Navigation links - Complete
- ✅ Error handling - Complete
- ✅ Dynamic routing - Fixed

**The system is ready to use!** 🚀

If you encounter any issues, check:
1. Browser console for errors (F12)
2. Network tab to see API calls
3. This documentation for troubleshooting steps
