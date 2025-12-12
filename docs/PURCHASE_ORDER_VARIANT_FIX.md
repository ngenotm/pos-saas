# Purchase Order Variant Fix - variantCombinationId Not Saving

## Issue

**Problem**: When creating or updating purchase orders with variant products, the `variantCombinationId` was not being saved to the `PurchaseOrderItem` records. This caused the receive API to not track variant-specific inventory correctly.

**Symptom**: 
- Variant selected in PO form ✅
- PO saved successfully ✅
- Receive items from PO ❌
- Inventory transaction shows `variantCombinationId: null` ❌
- Product stock updated instead of variant stock ❌

**Root Cause**: The purchase order creation (POST) and update (PATCH) APIs were not including `variantCombinationId` when saving items.

---

## Solution

### Files Fixed

#### 1. `app/api/tenant/purchase-orders/route.ts` (POST - Create)

**Line 216 - Added `variantCombinationId` field:**

```typescript
// BEFORE
items: {
  create: body.items.map((item: any) => ({
    productId: item.productId || null,
    description: item.description,
    // ... other fields
  }))
}

// AFTER
items: {
  create: body.items.map((item: any) => ({
    productId: item.productId || null,
    variantCombinationId: item.variantCombinationId || null,  // ✅ ADDED
    description: item.description,
    // ... other fields
  }))
}
```

#### 2. `app/api/tenant/purchase-orders/[id]/route.ts` (PATCH - Update)

**Line 165 - Added `variantCombinationId` field:**

```typescript
// BEFORE
updateData.items = {
  create: body.items.map((item: any) => ({
    productId: item.productId || null,
    description: item.description,
    // ... other fields
  }))
}

// AFTER
updateData.items = {
  create: body.items.map((item: any) => ({
    productId: item.productId || null,
    variantCombinationId: item.variantCombinationId || null,  // ✅ ADDED
    description: item.description,
    // ... other fields
  }))
}
```

---

## Impact

### ✅ What Now Works

1. **Create PO with Variant Product**
   ```typescript
   POST /api/tenant/purchase-orders
   {
     items: [{
       productId: "prod-123",
       variantCombinationId: "var-456",  // ✅ Now saves
       description: "T-Shirt - Size: Small, Color: Red",
       quantity: 10
     }]
   }
   ```
   → `variantCombinationId` is saved to database ✅

2. **Update PO with Variant Product**
   ```typescript
   PATCH /api/tenant/purchase-orders/po-123
   {
     items: [{
       productId: "prod-123",
       variantCombinationId: "var-789",  // ✅ Now saves
       description: "T-Shirt - Size: Large, Color: Blue",
       quantity: 5
     }]
   }
   ```
   → `variantCombinationId` is saved to database ✅

3. **Receive PO Items**
   ```typescript
   POST /api/tenant/purchase-orders/po-123/receive
   {
     items: [{ itemId: "poi-456", receiveQty: 10 }]
   }
   ```
   → Retrieves `variantCombinationId` from PO item ✅
   → Updates correct variant stock ✅
   → Creates inventory transaction with `variantCombinationId` ✅

---

## Complete Data Flow (Fixed)

### 1. Create Purchase Order

```
User selects: Product "T-Shirt" + Variant "Size: Small, Color: Red"
              ↓
Form submits: { productId: "prod-123", variantCombinationId: "var-456" }
              ↓
POST /api/tenant/purchase-orders
              ↓
Database saves:
  PurchaseOrderItem {
    id: "poi-789"
    productId: "prod-123"
    variantCombinationId: "var-456"  ✅ SAVED
    description: "T-Shirt - Size: Small, Color: Red"
    quantity: 10
  }
```

### 2. Receive Items

```
POST /api/tenant/purchase-orders/po-123/receive
{ items: [{ itemId: "poi-789", receiveQty: 10 }] }
              ↓
Load PO with items (variantCombinationId included)
              ↓
For each item:
  ├─ Check if variantCombinationId exists → "var-456" ✅
  ├─ Update ProductVariantCombination.stock += 10 ✅
  └─ Create InventoryTransaction {
       productId: "prod-123"
       variantCombinationId: "var-456"  ✅ SAVED
       type: 'IN'
       quantity: 10
     }
```

### 3. View Inventory Transactions

```
Inventory page displays:
  T-Shirt Premium
  SKU: TSHIRT-PREM
  [Size: Small] [Color: Red]
  Variant SKU: TSHIRT-S-RED-001
  ID: var-456  ✅ DISPLAYS CORRECTLY
```

---

## Testing Checklist

### ✅ Simple Products (No Variants)

- [ ] Create PO with simple product
- [ ] Verify `productId` saved, `variantCombinationId` = null
- [ ] Receive items
- [ ] Verify product stock updated
- [ ] Verify inventory transaction has `variantCombinationId` = null

### ✅ Variant Products

- [ ] Create PO with variant product
- [ ] Select specific variant (e.g., Size: Small, Color: Red)
- [ ] Submit PO
- [ ] **Verify in database**: `purchase_order_items.variant_combination_id` is NOT NULL
- [ ] Receive items
- [ ] **Verify variant stock updated** (not product stock)
- [ ] **Verify inventory transaction** has correct `variantCombinationId`
- [ ] View inventory transactions page
- [ ] **Verify variant information displays** correctly

### ✅ Mixed Products

- [ ] Create PO with:
  - Item 1: Simple product
  - Item 2: Variant product (Size: Small)
  - Item 3: Variant product (Size: Large)
- [ ] Submit PO
- [ ] Verify all 3 items saved correctly
- [ ] Receive all items
- [ ] Verify:
  - Simple product stock updated
  - Small variant stock updated
  - Large variant stock updated
- [ ] Verify 3 inventory transactions created with correct IDs

### ✅ Update Existing PO

- [ ] Create PO with simple product
- [ ] Edit PO and change to variant product
- [ ] Save changes
- [ ] Verify `variantCombinationId` saved
- [ ] Receive items
- [ ] Verify variant stock updated correctly

---

## Database Verification Queries

### Check if variantCombinationId is saved

```sql
-- After creating PO with variants
SELECT 
  po.po_number,
  poi.description,
  poi.product_id,
  poi.variant_combination_id,  -- Should NOT be NULL for variant products
  poi.quantity
FROM purchase_order_items poi
JOIN purchase_orders po ON po.id = poi.purchase_order_id
WHERE po.po_number = 'PO-2025-0123'
ORDER BY poi.created_at;
```

**Expected Result:**
```
po_number      | description                   | product_id | variant_combination_id | quantity
---------------|-------------------------------|------------|------------------------|----------
PO-2025-0123   | T-Shirt - Size: Small, Co...  | prod-123   | var-456               | 10
```

### Check inventory transactions after receiving

```sql
-- After receiving PO items
SELECT 
  it.reference_number,
  p.name as product_name,
  it.variant_combination_id,  -- Should match PO item
  it.type,
  it.quantity,
  it.previous_stock,
  it.new_stock
FROM inventory_transactions it
JOIN products p ON p.id = it.product_id
WHERE it.reference_number = 'PO-2025-0123'
ORDER BY it.created_at;
```

**Expected Result:**
```
reference_number | product_name    | variant_combination_id | type | quantity | previous_stock | new_stock
-----------------|-----------------|------------------------|------|----------|----------------|----------
PO-2025-0123     | T-Shirt Premium | var-456               | IN   | 10       | 50             | 60
```

### Check variant stock updated

```sql
-- After receiving variant product
SELECT 
  p.name as product_name,
  pvc.sku as variant_sku,
  pvc.stock,
  STRING_AGG(pot.name || ': ' || po.value, ', ') as variant_options
FROM product_variant_combinations pvc
JOIN products p ON p.id = pvc.product_id
JOIN product_variant_combination_options pvco ON pvco.combination_id = pvc.id
JOIN product_options po ON po.id = pvco.option_id
JOIN product_option_templates pot ON pot.id = po.template_id
WHERE pvc.id = 'var-456'
GROUP BY p.name, pvc.sku, pvc.stock;
```

**Expected Result:**
```
product_name    | variant_sku        | stock | variant_options
----------------|--------------------| ------|------------------------
T-Shirt Premium | TSHIRT-S-RED-001   | 60    | Size: Small, Color: Red
```

---

## Before vs After Comparison

### Database Records

#### Before Fix
```sql
-- PurchaseOrderItem (BEFORE)
id       | product_id | variant_combination_id | description
---------|------------|------------------------|---------------------------
poi-789  | prod-123   | NULL                  | T-Shirt - Size: Small...
                         ❌ NULL - NOT SAVED!

-- InventoryTransaction (BEFORE)
id       | product_id | variant_combination_id | quantity | new_stock
---------|------------|------------------------|----------|----------
it-456   | prod-123   | NULL                  | 10       | 60
                         ❌ NULL - WRONG!
                         
-- Product stock (BEFORE)
id       | name            | stock
---------|-----------------|-------
prod-123 | T-Shirt Premium | 60      ❌ Product stock changed (WRONG!)

-- Variant stock (BEFORE)  
id       | sku              | stock
---------|------------------|-------
var-456  | TSHIRT-S-RED-001 | 50      ❌ Variant stock unchanged (WRONG!)
```

#### After Fix
```sql
-- PurchaseOrderItem (AFTER)
id       | product_id | variant_combination_id | description
---------|------------|------------------------|---------------------------
poi-789  | prod-123   | var-456               | T-Shirt - Size: Small...
                         ✅ SAVED CORRECTLY!

-- InventoryTransaction (AFTER)
id       | product_id | variant_combination_id | quantity | new_stock
---------|------------|------------------------|----------|----------
it-456   | prod-123   | var-456               | 10       | 60
                         ✅ SAVED CORRECTLY!
                         
-- Product stock (AFTER)
id       | name            | stock
---------|-----------------|-------
prod-123 | T-Shirt Premium | 50      ✅ Product stock unchanged (CORRECT!)

-- Variant stock (AFTER)  
id       | sku              | stock
---------|------------------|-------
var-456  | TSHIRT-S-RED-001 | 60      ✅ Variant stock increased (CORRECT!)
```

---

## Summary

✅ **Fixed**: Purchase order creation API now saves `variantCombinationId`  
✅ **Fixed**: Purchase order update API now saves `variantCombinationId`  
✅ **Result**: Receiving items now correctly updates variant stock  
✅ **Result**: Inventory transactions now track variant information  
✅ **Result**: Complete traceability from PO → Receive → Inventory  

**Status**: Ready for testing  
**Date Fixed**: December 7, 2025
