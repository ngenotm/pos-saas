# Product Combo System - Quick Reference

## 🚀 Quick Start

### Schema Files Changed
- ✅ `prisma/schema-tenant.prisma` - Added combo models
- ✅ `scripts/migrate-product-combo-system.ts` - Migration script
- ✅ `docs/PRODUCT_COMBO_SYSTEM.md` - Full documentation

### Run Migration
```bash
npx tsx scripts/migrate-product-combo-system.ts
```

## 📊 Models Overview

### ProductType Enum
```
SIMPLE - Regular product
COMBO  - Bundle/combo product
```

### Product Model (Updated)
```typescript
{
  productType: 'SIMPLE' | 'COMBO',
  allowComboCustomization: boolean,
  comboTrackInventory: boolean,
  
  // Relations
  comboItems: ProductComboItem[]         // Components in this combo
  componentOf: ProductComboItem[]        // Combos using this product
  comboSelectionItems: ComboSelectionItem[]
}
```

### ProductComboItem (Junction Table)
```typescript
{
  comboProductId: string,           // The combo
  componentProductId: string,       // The component
  variantCombinationId?: string,
  
  // Grouping
  groupId?: string,                 // e.g., "main", "side", "drink"
  groupName?: string,               // e.g., "Choose Main Dish"
  
  // Rules
  quantity: number,                 // Default quantity
  minQuantity: number,              // Min selection (0 = optional)
  maxQuantity?: number,             // Max selection (null = unlimited)
  isRequired: boolean,
  
  // Customization
  isDefault: boolean,
  allowSubstitution: boolean,
  priceAdjustment: Decimal,         // Extra charge (+/-)
  
  // Display
  displayOrder: number,
  isAvailable: boolean
}
```

### ComboSelection
```typescript
{
  orderItemId: string,              // One-to-one with OrderItem
  selections: string,               // JSON of selections
  comboSelectionItems: ComboSelectionItem[]
}
```

### ComboSelectionItem
```typescript
{
  comboSelectionId: string,
  groupId?: string,
  productId: string,
  variantCombinationId?: string,
  quantity: number,
  priceAdjustment: Decimal
}
```

## 💡 Common Patterns

### Pattern 1: Fixed Combo
```typescript
// Example: Burger Meal (fixed items)
{
  productType: 'COMBO',
  allowComboCustomization: false,
  comboItems: [
    { componentProductId: 'burger', quantity: 1 },
    { componentProductId: 'fries', quantity: 1 },
    { componentProductId: 'coke', quantity: 1 }
  ]
}
```

### Pattern 2: Choose One from Group
```typescript
// Example: Choose main dish
{
  productType: 'COMBO',
  allowComboCustomization: true,
  comboItems: [
    { groupId: 'main', componentProductId: 'burger', minQuantity: 1, maxQuantity: 1 },
    { groupId: 'main', componentProductId: 'chicken', minQuantity: 1, maxQuantity: 1 },
    { groupId: 'main', componentProductId: 'fish', minQuantity: 1, maxQuantity: 1 }
  ]
}
```

### Pattern 3: Optional Add-ons
```typescript
// Example: Add 0-2 sides
{
  groupId: 'sides',
  componentProductId: 'wings',
  minQuantity: 0,
  maxQuantity: 2,
  priceAdjustment: 2.50
}
```

### Pattern 4: Premium Options
```typescript
// Example: Upgrade to salad (+$0.50)
{
  groupId: 'side',
  componentProductId: 'salad',
  minQuantity: 1,
  maxQuantity: 1,
  priceAdjustment: 0.50
}
```

## 🔍 Common Queries

### Get Combo with Components
```typescript
const combo = await prisma.product.findUnique({
  where: { id: comboId },
  include: {
    comboItems: {
      where: { isAvailable: true },
      include: { componentProduct: true },
      orderBy: { displayOrder: 'asc' }
    }
  }
});
```

### Get All Combos
```typescript
const combos = await prisma.product.findMany({
  where: { productType: 'COMBO', isActive: true },
  include: {
    comboItems: {
      where: { isAvailable: true },
      include: { componentProduct: true }
    }
  }
});
```

### Find Combos Using a Product
```typescript
const combos = await prisma.productComboItem.findMany({
  where: { componentProductId: productId },
  include: { comboProduct: true }
});
```

### Create Order with Combo
```typescript
const order = await prisma.order.create({
  data: {
    items: {
      create: {
        productId: comboId,
        quantity: 1,
        price: 9.99,
        comboSelection: {
          create: {
            selections: JSON.stringify(selections),
            comboSelectionItems: {
              create: [
                { productId: 'burger', groupId: 'main', quantity: 1 },
                { productId: 'fries', groupId: 'side', quantity: 1 },
                { productId: 'coke', groupId: 'drink', quantity: 1 }
              ]
            }
          }
        }
      }
    }
  }
});
```

## ⚡ Performance Tips

1. **Always filter by `isAvailable`** when querying combo items
2. **Use `orderBy: { displayOrder: 'asc' }`** for UI display
3. **Include only needed relations** - avoid over-fetching
4. **Use indexes** - all key fields are indexed
5. **Paginate large lists** with `take` and `skip`

## 🧪 Testing Flow

1. ✅ Create simple products (burger, fries, coke)
2. ✅ Create combo product with `productType: 'COMBO'`
3. ✅ Add combo items with groups
4. ✅ Set quantity rules (min/max)
5. ✅ Add price adjustments for premium options
6. ✅ Create order with combo selections
7. ✅ Verify inventory deduction for components
8. ✅ Test validation (required items, quantity limits)

## 🔐 Validation Rules

### Creating Combo
- Must have at least one combo item
- Group min/max quantities must be logical
- Price adjustments must be valid decimals
- Display order must be unique within combo

### Ordering Combo
- All required items must be selected
- Selection quantities must respect min/max rules
- Selected products must be available
- Total price must match calculated price

## 🚨 Common Issues

| Issue | Solution |
|-------|----------|
| Combo not showing | Check `productType = 'COMBO'` and `isActive = true` |
| Components missing | Verify `isAvailable = true` on ProductComboItem |
| Inventory not deducting | Enable `comboTrackInventory = true` |
| Price incorrect | Include all `priceAdjustment` values |
| Can't customize | Set `allowComboCustomization = true` |

## 📋 Checklist for New Combo

- [ ] Create combo product with `productType: 'COMBO'`
- [ ] Set `allowComboCustomization` (true/false)
- [ ] Set `comboTrackInventory` (usually true)
- [ ] Add combo items with groups
- [ ] Set min/max quantities for each group
- [ ] Configure price adjustments
- [ ] Set display order
- [ ] Test in POS UI
- [ ] Verify inventory tracking
- [ ] Test order placement
- [ ] Check reporting

## 🎯 Next Implementation Steps

### Backend APIs Needed
1. `POST /api/tenant/combos` - Create combo
2. `GET /api/tenant/combos` - List combos
3. `GET /api/tenant/combos/:id` - Get combo details
4. `PUT /api/tenant/combos/:id` - Update combo
5. `DELETE /api/tenant/combos/:id` - Delete combo

### Frontend Components Needed
1. Combo creation form
2. Component selector with groups
3. Price calculator
4. POS combo selector UI
5. Order preview with selections

### Business Logic Needed
1. Combo validation service
2. Price calculation utility
3. Inventory deduction handler
4. Selection validation
5. Reporting aggregations

## 📚 Related Documentation

- **Full Docs**: `docs/PRODUCT_COMBO_SYSTEM.md`
- **Schema**: `prisma/schema-tenant.prisma`
- **Migration**: `scripts/migrate-product-combo-system.ts`

---

**Quick Ref Version:** 1.0.0  
**Schema Status:** ✅ Implemented  
**Migration Status:** ⏳ Ready to run
