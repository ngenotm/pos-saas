# POS Product Combo Sync Implementation

## Overview
This document describes the updates made to the POS API endpoints to include product combo/bundle information when syncing products to POS devices.

## Implementation Date
**Date**: December 19, 2025  
**Status**: ✅ Complete

---

## Updated Endpoints

### 1. Master Data Sync
**Endpoint**: `GET /api/pos/v1/sync/master`

#### What Changed
Products now include `comboItems` with full component product details.

#### Request
```http
GET /api/pos/v1/sync/master?lastSync=2024-12-19T10:00:00Z&tenantId=tenant_123
Headers:
  X-API-Key: pos_xxxxxxxxxx
  X-Device-ID: device_xxxxxxxxxx
```

#### Response (Updated)
```json
{
  "categories": [...],
  "products": [
    {
      "id": "prod_123",
      "sku": "MEAL-001",
      "name": "Family Meal",
      "price": 29.99,
      "productType": "COMBO",
      "allowComboCustomization": true,
      "comboTrackInventory": true,
      "comboItems": [
        {
          "id": "ci_001",
          "componentProductId": "prod_burger",
          "groupName": "Main Item",
          "quantity": 2,
          "priceAdjustment": 0,
          "priceAdjustmentType": "FIXED",
          "sortOrder": 0,
          "required": true,
          "componentProduct": {
            "id": "prod_burger",
            "sku": "BURGER-001",
            "name": "Burger",
            "price": 8.99,
            "stock": 50,
            "trackInventory": true,
            "image": "/images/burger.jpg"
          }
        },
        {
          "id": "ci_002",
          "componentProductId": "prod_fries",
          "groupName": "Side",
          "quantity": 2,
          "priceAdjustment": -0.50,
          "priceAdjustmentType": "FIXED",
          "sortOrder": 1,
          "required": true,
          "componentProduct": {
            "id": "prod_fries",
            "sku": "FRIES-001",
            "name": "Fries",
            "price": 3.99,
            "stock": 100,
            "trackInventory": true,
            "image": "/images/fries.jpg"
          }
        }
      ],
      "variants": [...],
      "variantDimensions": [...],
      "variantCombinations": [...]
    }
  ],
  "variantTemplates": [...],
  "customers": [...],
  "inventory": [...],
  "paymentMethods": [...],
  "employees": [...],
  "lastSync": "2024-12-19T12:00:00Z",
  "authMethod": "pos-api-key"
}
```

### 2. Products List
**Endpoint**: `GET /api/pos/v1/products`

#### What Changed
Products list includes combo items for offline access.

#### Request
```http
GET /api/pos/v1/products?lastSync=2024-12-19T10:00:00Z&limit=100&offset=0
Headers:
  X-API-Key: pos_xxxxxxxxxx
  X-Device-ID: device_xxxxxxxxxx
```

#### Response (Updated)
```json
{
  "success": true,
  "data": {
    "products": [
      {
        "id": "prod_combo",
        "sku": "MEAL-001",
        "name": "Family Meal",
        "productType": "COMBO",
        "comboItems": [
          {
            "id": "ci_001",
            "componentProductId": "prod_burger",
            "groupName": "Main Item",
            "quantity": 2,
            "priceAdjustment": 0,
            "priceAdjustmentType": "FIXED",
            "sortOrder": 0,
            "required": true,
            "componentProduct": {
              "id": "prod_burger",
              "sku": "BURGER-001",
              "name": "Burger",
              "price": 8.99,
              "stock": 50,
              "trackInventory": true,
              "image": "/images/burger.jpg",
              "barcode": "123456789"
            }
          }
        ],
        "category": {...},
        "inventory": [...],
        "storePrices": [...]
      }
    ],
    "pagination": {
      "total": 150,
      "limit": 100,
      "offset": 0,
      "hasMore": true
    },
    "lastSync": "2024-12-19T12:00:00Z"
  }
}
```

### 3. Barcode Lookup
**Endpoint**: `GET /api/pos/v1/products/barcode/:code`

#### What Changed
When scanning a combo product barcode, combo items are included.

#### Request
```http
GET /api/pos/v1/products/barcode/MEAL001
Headers:
  X-API-Key: pos_xxxxxxxxxx
  X-Device-ID: device_xxxxxxxxxx
```

#### Response (Updated)
```json
{
  "success": true,
  "product": {
    "id": "prod_combo",
    "name": "Family Meal",
    "sku": "MEAL-001",
    "barcode": "MEAL001",
    "price": 29.99,
    "productType": "COMBO",
    "allowComboCustomization": true,
    "comboTrackInventory": true,
    "comboItems": [
      {
        "id": "ci_001",
        "componentProductId": "prod_burger",
        "groupName": "Main Item",
        "quantity": 2,
        "priceAdjustment": 0,
        "priceAdjustmentType": "FIXED",
        "sortOrder": 0,
        "required": true,
        "componentProduct": {
          "id": "prod_burger",
          "sku": "BURGER-001",
          "name": "Burger",
          "price": 8.99,
          "stock": 50,
          "trackInventory": true,
          "image": "/images/burger.jpg",
          "barcode": "123456789"
        }
      }
    ],
    "category": {...},
    "stock": {...}
  }
}
```

---

## Data Structure

### ComboItem Object
```typescript
interface ComboItem {
  id: string                          // Combo item ID
  componentProductId: string          // ID of component product
  groupName: string | null            // Optional group (e.g., "Main", "Side")
  quantity: number                    // Quantity of component (default: 1)
  priceAdjustment: number             // Price adjustment (default: 0)
  priceAdjustmentType: 'FIXED' | 'PERCENTAGE'
  sortOrder: number                   // Display order
  required: boolean                   // Is component required?
  componentProduct: ComponentProduct  // Full product details
}
```

### ComponentProduct Object
```typescript
interface ComponentProduct {
  id: string                // Product ID
  sku: string               // Product SKU
  name: string              // Product name
  price: number             // Base price
  stock: number             // Current stock
  trackInventory: boolean   // Track inventory?
  image: string | null      // Product image URL
  barcode: string | null    // Product barcode
}
```

---

## POS Client Implementation Guide

### 1. Detect Combo Products
```typescript
function isComboProduct(product: any): boolean {
  return product.productType === 'COMBO' && 
         product.comboItems && 
         product.comboItems.length > 0
}
```

### 2. Display Combo Components
```typescript
function displayComboComponents(product: any) {
  if (!isComboProduct(product)) return null
  
  // Group by groupName
  const groups = product.comboItems.reduce((acc, item) => {
    const group = item.groupName || 'Items'
    if (!acc[group]) acc[group] = []
    acc[group].push(item)
    return acc
  }, {})
  
  // Render grouped components
  return Object.entries(groups).map(([groupName, items]) => ({
    group: groupName,
    items: items.map(item => ({
      name: item.componentProduct.name,
      quantity: item.quantity,
      price: calculateComponentPrice(item),
      required: item.required,
    }))
  }))
}
```

### 3. Calculate Component Price
```typescript
function calculateComponentPrice(comboItem: any): number {
  const basePrice = comboItem.componentProduct.price
  const adjustment = comboItem.priceAdjustment
  const type = comboItem.priceAdjustmentType
  
  if (type === 'PERCENTAGE') {
    return basePrice * (1 + adjustment / 100)
  } else {
    return basePrice + adjustment
  }
}
```

### 4. Calculate Total Combo Value
```typescript
function calculateComboValue(product: any): number {
  if (!isComboProduct(product)) return product.price
  
  const componentTotal = product.comboItems.reduce((sum, item) => {
    const price = calculateComponentPrice(item)
    return sum + (price * item.quantity)
  }, 0)
  
  return componentTotal
}
```

### 5. Check Combo Availability
```typescript
function isComboAvailable(product: any): boolean {
  if (!isComboProduct(product)) return product.stock > 0
  
  if (!product.comboTrackInventory) {
    return true // Don't check component inventory
  }
  
  // Check all required components have stock
  return product.comboItems
    .filter(item => item.required)
    .every(item => {
      const component = item.componentProduct
      if (!component.trackInventory) return true
      return component.stock >= item.quantity
    })
}
```

### 6. Handle Combo Customization
```typescript
function canCustomizeCombo(product: any): boolean {
  return product.allowComboCustomization === true
}

function showCustomizationUI(product: any) {
  if (!canCustomizeCombo(product)) {
    // Just add combo as-is
    addComboToCart(product, product.comboItems)
    return
  }
  
  // Show UI to select/modify components
  const selectedItems = product.comboItems.map(item => ({
    ...item,
    selected: item.required, // Required items pre-selected
    canRemove: !item.required,
  }))
  
  return showComponentSelectionModal(selectedItems)
}
```

### 7. Add Combo to Cart
```typescript
function addComboToCart(product: any, selectedComponents: any[]) {
  const orderItem = {
    productId: product.id,
    name: product.name,
    price: product.price,
    quantity: 1,
    type: 'COMBO',
    comboSelection: {
      allowCustomization: product.allowComboCustomization,
      items: selectedComponents.map(item => ({
        componentProductId: item.componentProductId,
        componentName: item.componentProduct.name,
        groupName: item.groupName,
        quantity: item.quantity,
        priceAdjustment: item.priceAdjustment,
        priceAdjustmentType: item.priceAdjustmentType,
      }))
    }
  }
  
  cart.addItem(orderItem)
}
```

---

## Inventory Management

### Component-Level Tracking
When `comboTrackInventory` is `true`:
- Check each component's stock before allowing combo sale
- Deduct component quantities when combo is sold
- Show "Out of Stock" if any required component is unavailable

### Combo-Level Tracking
When `comboTrackInventory` is `false`:
- Use product's own stock level
- Don't check component availability
- Simpler for pre-packaged bundles

---

## Price Calculation Examples

### Example 1: Family Meal (No Adjustments)
```
Combo Price: $29.99

Components:
- Burger × 2      @ $8.99 each = $17.98
- Fries × 2       @ $3.99 each = $7.98
- Soda × 2        @ $2.99 each = $5.98
Total Value:                     $31.94

Savings: $1.95 (6% off)
```

### Example 2: Meal with Discounts
```
Combo Price: $24.99

Components:
- Burger × 2      @ $8.99, -10% = $8.09 × 2 = $16.18
- Fries × 2       @ $3.99, -$0.50 = $3.49 × 2 = $6.98
- Soda × 2        @ $2.99, no adj = $2.99 × 2 = $5.98
Total Value:                              $29.14

Savings: $4.15 (14% off)
```

### Example 3: Premium Bundle
```
Combo Price: $39.99

Components:
- Steak × 1       @ $15.99, +$2.00 = $17.99
- Salad × 1       @ $6.99, no adj  = $6.99
- Wine × 1        @ $12.99, +15%   = $14.94
Total Value:                         $39.92

Almost break-even pricing
```

---

## UI/UX Guidelines for POS

### 1. Product Card Display
```
┌────────────────────────────────┐
│ 🍔 Family Meal       $29.99   │
│ [COMBO]                        │
│                                │
│ Includes:                      │
│ • Burger × 2                   │
│ • Fries × 2                    │
│ • Soda × 2                     │
│                                │
│ [Add to Order]  [Customize >] │
└────────────────────────────────┘
```

### 2. Customization Modal
```
┌─────────────────────────────────────┐
│ Customize Family Meal               │
├─────────────────────────────────────┤
│ Main Item (Required)                │
│ ☑ Burger × 2                        │
│                                     │
│ Side (Choose 1)                     │
│ ☑ Fries × 2                         │
│ ☐ Onion Rings × 2    +$1.00        │
│ ☐ Salad × 2          +$2.00        │
│                                     │
│ Drink (Choose up to 2)              │
│ ☑ Soda × 2                          │
│ ☐ Juice × 2          +$1.50        │
│                                     │
│ Total: $29.99                       │
│                                     │
│ [Cancel]              [Add to Cart] │
└─────────────────────────────────────┘
```

### 3. Receipt Display
```
Family Meal                    $29.99
  - Burger × 2
  - Fries × 2
  - Soda × 2
```

---

## Offline Sync Strategy

### Initial Sync
1. Fetch all products with `lastSync=1970-01-01T00:00:00Z`
2. Store products in IndexedDB/SQLite
3. Include all combo items and component products

### Incremental Sync
1. Fetch updates since last sync timestamp
2. Update/merge combo products
3. Update component products if changed

### Data Storage
```typescript
// IndexedDB Schema
const productsStore = {
  keyPath: 'id',
  indexes: [
    { name: 'sku', keyPath: 'sku', unique: true },
    { name: 'barcode', keyPath: 'barcode', unique: false },
    { name: 'productType', keyPath: 'productType', unique: false },
    { name: 'updatedAt', keyPath: 'updatedAt', unique: false },
  ]
}

// Store combo items separately or embedded?
// Embedded (recommended for simplicity)
products: [
  { id: '1', ...product, comboItems: [...] }
]

// Separate (better for normalization)
products: [{ id: '1', ...product }]
comboItems: [
  { id: 'ci_1', comboProductId: '1', componentProductId: '2', ... }
]
```

---

## Testing Checklist

### API Testing
- [ ] Sync combo products via `/sync/master`
- [ ] Verify `comboItems` included in response
- [ ] Verify `componentProduct` details correct
- [ ] Test incremental sync (lastSync parameter)
- [ ] Test product list endpoint includes combos
- [ ] Test barcode lookup returns combo data
- [ ] Test with 0 components (empty array)
- [ ] Test with 10+ components

### POS Client Testing
- [ ] Display combo products in product grid
- [ ] Show "COMBO" badge on combo products
- [ ] Show component list on product detail
- [ ] Handle customization UI if allowed
- [ ] Calculate prices correctly (FIXED/PERCENTAGE)
- [ ] Check stock availability for components
- [ ] Add combo to cart with selections
- [ ] Print combo on receipt
- [ ] Sync combo orders back to server

### Edge Cases
- [ ] Combo with no components (shouldn't happen)
- [ ] Component product doesn't exist
- [ ] Circular reference (combo in combo)
- [ ] Component out of stock
- [ ] Price adjustment results in negative price
- [ ] Very large quantity (100+ units)

---

## Performance Considerations

### Data Size
- Average combo: 3-5 components
- Component product data: ~500 bytes per item
- Total overhead per combo: ~2-3 KB
- 100 combos = ~250 KB additional data

### Optimization
1. **Lazy Load Images**: Don't download component images until needed
2. **Partial Sync**: Only sync changed combos
3. **Compression**: Enable gzip on API responses
4. **Pagination**: Limit products per request
5. **Indexing**: Index productType for fast combo queries

---

## Migration Notes

### Existing POS Clients
Old POS clients will:
- Receive `comboItems` field (ignored if unknown)
- Continue to work with simple products
- Should update to support combos

### Backward Compatibility
- ✅ All fields are additive
- ✅ Simple products unchanged
- ✅ No breaking changes
- ✅ Optional combo handling

---

## Next Steps

### Phase 1: Basic Combo Support (✅ DONE)
- [x] Sync combo items in API
- [x] Include component product details
- [x] Support all POS endpoints

### Phase 2: POS Client Update
- [ ] Display combo products
- [ ] Show component lists
- [ ] Basic combo ordering (no customization)
- [ ] Inventory checking

### Phase 3: Customization
- [ ] Component selection UI
- [ ] Substitution handling
- [ ] Price recalculation
- [ ] Validation

### Phase 4: Advanced Features
- [ ] Combo recommendations
- [ ] "Build Your Own" combos
- [ ] Combo upselling
- [ ] Analytics

---

## Support

### Common Issues

**Issue**: Combo items not appearing in sync  
**Solution**: Ensure Prisma client regenerated after schema changes

**Issue**: Component product missing  
**Solution**: Check that component product exists and is active

**Issue**: Performance slow with many combos  
**Solution**: Use pagination, limit included fields

**Issue**: Stock check failing  
**Solution**: Verify `comboTrackInventory` setting

---

## Summary

### What Was Updated
1. ✅ `/api/pos/v1/sync/master` - Includes combo items
2. ✅ `/api/pos/v1/products` - Includes combo items
3. ✅ `/api/pos/v1/products/barcode/:code` - Includes combo items

### Data Included
- All combo items ordered by `sortOrder`
- Full component product details
- Group names, quantities, pricing
- Required flags

### Client Benefits
- Complete offline combo data
- No additional API calls needed
- Full price calculation capability
- Stock availability checking

---

**Document Version:** 1.0  
**Last Updated:** December 19, 2025  
**Status:** ✅ Complete and Ready for POS Client Integration
