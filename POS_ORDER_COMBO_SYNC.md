# POS Order Combo Sync Implementation

## Overview
This document describes the updates made to the POS order sync endpoint to support combo product selections when syncing orders from POS devices to the server.

## Implementation Date
**Date**: December 19, 2025  
**Status**: ✅ Complete

---

## Updated Endpoint

### POST /api/pos/v1/sync/orders
**Purpose**: Upload orders from POS device to server

#### Authentication
- Requires `X-API-Key` header with device API key
- Requires `tenantId` query parameter

---

## Request Body Structure

### Order Item with Combo Selection

```typescript
{
  orders: [
    {
      orderNumber: "ORD-2024-001",
      orderType: "DINE_IN",
      orderStatus: "COMPLETED",
      totalAmount: 29.99,
      subtotal: 27.99,
      taxAmount: 2.00,
      paymentMethod: "CASH",
      items: [
        {
          productId: "prod_combo_123",
          quantity: 1,
          unitPrice: 29.99,
          totalPrice: 29.99,
          tax: 2.00,
          
          // NEW: Combo Selection (optional, only for combo products)
          comboSelection: {
            allowCustomization: true,
            items: [
              {
                componentProductId: "prod_burger_001",
                componentName: "Burger",
                groupName: "Main Item",
                quantity: 2,
                priceAdjustment: 0,
                priceAdjustmentType: "FIXED"
              },
              {
                componentProductId: "prod_fries_001",
                componentName: "Fries",
                groupName: "Side",
                quantity: 2,
                priceAdjustment: -0.50,
                priceAdjustmentType: "FIXED"
              },
              {
                componentProductId: "prod_soda_001",
                componentName: "Soda",
                groupName: "Drink",
                quantity: 2,
                priceAdjustment: -20,
                priceAdjustmentType: "PERCENTAGE"
              }
            ]
          }
        }
      ]
    }
  ]
}
```

### ComboSelection Object

```typescript
interface ComboSelection {
  allowCustomization: boolean           // Was customization allowed?
  items: ComboSelectionItem[]          // Selected components
}
```

### ComboSelectionItem Object

```typescript
interface ComboSelectionItem {
  componentProductId: string           // ID of selected component product
  componentName?: string               // Name for display (optional)
  groupName?: string                   // Group name (e.g., "Main", "Side")
  quantity: number                     // Quantity selected
  priceAdjustment?: number             // Price adjustment (default: 0)
  priceAdjustmentType?: 'FIXED' | 'PERCENTAGE'  // Adjustment type
}
```

---

## Response Structure

### Success Response

```json
{
  "success": true,
  "results": {
    "success": 1,
    "failed": 0,
    "errors": []
  },
  "message": "Successfully synced 1 order(s), 0 failed",
  "timestamp": "2024-12-19T12:00:00.000Z"
}
```

### Error Response

```json
{
  "success": true,
  "results": {
    "success": 0,
    "failed": 1,
    "errors": [
      {
        "orderNumber": "ORD-2024-001",
        "error": "Order already exists"
      }
    ]
  },
  "message": "Successfully synced 0 order(s), 1 failed",
  "timestamp": "2024-12-19T12:00:00.000Z"
}
```

---

## Database Structure

### Order Flow

```
Order
  └── OrderItem (productId, quantity, price)
       └── ComboSelection (if combo product)
            └── ComboSelectionItem[] (selected components)
```

### Tables Created

1. **OrderItem** - Existing, unchanged
2. **ComboSelection** - NEW (one-to-one with OrderItem)
3. **ComboSelectionItem** - NEW (many in ComboSelection)

---

## GET /api/pos/v1/sync/orders

### Response with Combo Selection

```json
{
  "success": true,
  "data": {
    "syncTimestamp": "2024-12-19T12:00:00.000Z",
    "orders": [
      {
        "id": "order_123",
        "orderNumber": "ORD-2024-001",
        "total": 29.99,
        "items": [
          {
            "id": "item_123",
            "productId": "prod_combo_123",
            "quantity": 1,
            "price": 29.99,
            "product": {
              "id": "prod_combo_123",
              "name": "Family Meal",
              "sku": "MEAL-001",
              "productType": "COMBO"
            },
            "comboSelection": {
              "id": "cs_123",
              "orderItemId": "item_123",
              "allowCustomization": true,
              "items": [
                {
                  "id": "csi_001",
                  "componentProductId": "prod_burger_001",
                  "componentName": "Burger",
                  "groupName": "Main Item",
                  "quantity": 2,
                  "priceAdjustment": 0,
                  "priceAdjustmentType": "FIXED",
                  "sortOrder": 0,
                  "componentProduct": {
                    "id": "prod_burger_001",
                    "name": "Burger",
                    "sku": "BURGER-001",
                    "price": 8.99
                  }
                }
              ]
            }
          }
        ]
      }
    ],
    "count": 1,
    "hasMore": false
  }
}
```

---

## POS Client Implementation

### 1. Prepare Combo Order Item

```typescript
function prepareComboOrderItem(
  comboProduct: any,
  selectedComponents: any[]
): OrderItem {
  return {
    productId: comboProduct.id,
    quantity: 1,
    unitPrice: comboProduct.price,
    totalPrice: comboProduct.price,
    tax: calculateTax(comboProduct.price),
    
    // Include combo selection
    comboSelection: {
      allowCustomization: comboProduct.allowComboCustomization,
      items: selectedComponents.map(component => ({
        componentProductId: component.productId,
        componentName: component.name,
        groupName: component.groupName,
        quantity: component.quantity,
        priceAdjustment: component.priceAdjustment || 0,
        priceAdjustmentType: component.priceAdjustmentType || 'FIXED',
      }))
    }
  }
}
```

### 2. Create Order with Combo

```typescript
async function syncOrderToServer(order: Order) {
  const orderData = {
    orders: [
      {
        orderNumber: order.orderNumber,
        orderType: order.type,
        orderStatus: order.status,
        totalAmount: order.total,
        subtotal: order.subtotal,
        taxAmount: order.tax,
        paymentMethod: order.paymentMethod,
        
        items: order.items.map(item => {
          const orderItem = {
            productId: item.productId,
            quantity: item.quantity,
            unitPrice: item.price,
            totalPrice: item.subtotal,
            tax: item.tax,
          }
          
          // Add combo selection if item is a combo
          if (item.comboSelection) {
            orderItem.comboSelection = {
              allowCustomization: item.comboSelection.allowCustomization,
              items: item.comboSelection.components.map(comp => ({
                componentProductId: comp.productId,
                componentName: comp.name,
                groupName: comp.group,
                quantity: comp.quantity,
                priceAdjustment: comp.adjustment,
                priceAdjustmentType: comp.adjustmentType,
              }))
            }
          }
          
          return orderItem
        })
      }
    ]
  }
  
  const response = await fetch('/api/pos/v1/sync/orders?tenantId=xxx', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': 'pos_xxxxxxxxxx',
    },
    body: JSON.stringify(orderData),
  })
  
  return response.json()
}
```

### 3. Display Combo in Order History

```typescript
function displayOrderItem(item: OrderItem) {
  if (!item.comboSelection) {
    // Regular product
    return (
      <div>
        {item.product.name} × {item.quantity}
        <div className="price">${item.subtotal}</div>
      </div>
    )
  }
  
  // Combo product
  return (
    <div>
      <div className="combo-header">
        {item.product.name} × {item.quantity}
        <div className="price">${item.subtotal}</div>
      </div>
      
      <div className="combo-components">
        {item.comboSelection.items.map(comp => (
          <div key={comp.id} className="component">
            - {comp.componentName} × {comp.quantity}
            {comp.groupName && (
              <span className="group">({comp.groupName})</span>
            )}
            {comp.priceAdjustment !== 0 && (
              <span className="adjustment">
                {comp.priceAdjustmentType === 'PERCENTAGE' 
                  ? `${comp.priceAdjustment}%` 
                  : `$${comp.priceAdjustment}`
                }
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
```

### 4. Print Receipt with Combo

```typescript
function printReceipt(order: Order) {
  let receipt = `
Order #${order.orderNumber}
Date: ${formatDate(order.createdAt)}
--------------------------------
`
  
  order.items.forEach(item => {
    if (!item.comboSelection) {
      // Regular item
      receipt += `
${item.product.name} × ${item.quantity}
  @ $${item.price}           $${item.subtotal}
`
    } else {
      // Combo item
      receipt += `
${item.product.name} × ${item.quantity}
                         $${item.subtotal}
`
      
      // Print components
      item.comboSelection.items.forEach(comp => {
        let line = `  - ${comp.componentName} × ${comp.quantity}`
        
        if (comp.groupName) {
          line += ` (${comp.groupName})`
        }
        
        if (comp.priceAdjustment !== 0) {
          const adj = comp.priceAdjustmentType === 'PERCENTAGE'
            ? `${comp.priceAdjustment}%`
            : `$${comp.priceAdjustment}`
          line += ` ${adj}`
        }
        
        receipt += line + '\n'
      })
    }
  })
  
  receipt += `
--------------------------------
Subtotal:                 $${order.subtotal}
Tax:                      $${order.tax}
--------------------------------
Total:                    $${order.total}
`
  
  return receipt
}
```

---

## Example Use Cases

### Use Case 1: Standard Combo (No Customization)

Customer orders "Family Meal" as configured:

```json
{
  "productId": "prod_family_meal",
  "quantity": 1,
  "unitPrice": 29.99,
  "totalPrice": 29.99,
  "comboSelection": {
    "allowCustomization": false,
    "items": [
      {
        "componentProductId": "prod_burger",
        "componentName": "Burger",
        "groupName": "Main",
        "quantity": 2,
        "priceAdjustment": 0,
        "priceAdjustmentType": "FIXED"
      },
      {
        "componentProductId": "prod_fries",
        "componentName": "Fries",
        "groupName": "Side",
        "quantity": 2,
        "priceAdjustment": 0,
        "priceAdjustmentType": "FIXED"
      }
    ]
  }
}
```

### Use Case 2: Customized Combo

Customer swaps fries for salad:

```json
{
  "productId": "prod_family_meal",
  "quantity": 1,
  "unitPrice": 29.99,
  "totalPrice": 31.49,
  "comboSelection": {
    "allowCustomization": true,
    "items": [
      {
        "componentProductId": "prod_burger",
        "componentName": "Burger",
        "groupName": "Main",
        "quantity": 2,
        "priceAdjustment": 0,
        "priceAdjustmentType": "FIXED"
      },
      {
        "componentProductId": "prod_salad",
        "componentName": "Garden Salad",
        "groupName": "Side",
        "quantity": 2,
        "priceAdjustment": 1.50,
        "priceAdjustmentType": "FIXED"
      }
    ]
  }
}
```

### Use Case 3: Multiple Combos in One Order

```json
{
  "orders": [
    {
      "orderNumber": "ORD-2024-123",
      "totalAmount": 59.98,
      "items": [
        {
          "productId": "prod_family_meal",
          "quantity": 1,
          "unitPrice": 29.99,
          "totalPrice": 29.99,
          "comboSelection": { /* combo 1 */ }
        },
        {
          "productId": "prod_lunch_special",
          "quantity": 1,
          "unitPrice": 12.99,
          "totalPrice": 12.99,
          "comboSelection": { /* combo 2 */ }
        },
        {
          "productId": "prod_soda",
          "quantity": 3,
          "unitPrice": 2.99,
          "totalPrice": 8.97
          // No comboSelection - regular product
        }
      ]
    }
  ]
}
```

---

## Receipt Examples

### Receipt with Combo

```
================================
    RESTAURANT NAME
    123 Main Street
    Phone: (555) 123-4567
================================

Order #ORD-2024-001
Table: 5
Cashier: John Doe
Date: 2024-12-19 14:30

--------------------------------

Family Meal × 1         $29.99
  - Burger × 2 (Main)
  - Fries × 2 (Side)
  - Soda × 2 (Drink) -20%

Caesar Salad × 1         $8.99

--------------------------------
Subtotal:               $38.98
Tax (7%):                $2.73
--------------------------------
Total:                  $41.71
================================

Payment Method: CASH
Received:               $50.00
Change:                  $8.29

Thank you for dining with us!
================================
```

### Receipt with Customized Combo

```
================================
    RESTAURANT NAME
================================

Order #ORD-2024-002
Type: TAKEOUT
Date: 2024-12-19 15:45

--------------------------------

Family Meal × 1         $31.49
  (Customized)
  - Burger × 2 (Main)
  - Garden Salad × 2 (Side) +$1.50
  - Orange Juice × 2 (Drink) +$0.50

--------------------------------
Subtotal:               $31.49
Tax:                     $2.20
--------------------------------
Total:                  $33.69
================================

Paid by: CREDIT CARD

Thank you!
================================
```

---

## Validation Rules

### Server-Side Validation

1. **ComboSelection Presence**
   - Optional - only include for combo products
   - If present, must have `items` array

2. **ComboSelectionItem Requirements**
   - `componentProductId` is required
   - `quantity` must be > 0
   - `priceAdjustmentType` must be 'FIXED' or 'PERCENTAGE'

3. **Product Type Check** (Optional)
   - Verify product is actually a COMBO type
   - Can warn but not fail if mismatch

### Client-Side Validation

1. **Before Sending**
   - Ensure all required components selected
   - Validate quantity limits
   - Check customization allowed

2. **Price Consistency**
   - totalPrice should match combo price + adjustments
   - Tax calculated on final price

---

## Error Handling

### Common Errors

**1. Invalid Component Product**
```json
{
  "orderNumber": "ORD-2024-001",
  "error": "Component product 'prod_xyz' not found"
}
```

**2. Missing Required Fields**
```json
{
  "orderNumber": "ORD-2024-002",
  "error": "ComboSelectionItem missing required field: componentProductId"
}
```

**3. Invalid Adjustment Type**
```json
{
  "orderNumber": "ORD-2024-003",
  "error": "Invalid priceAdjustmentType: must be FIXED or PERCENTAGE"
}
```

---

## Performance Considerations

### Batch Processing
- Process combo selections after order items created
- Use transaction to ensure atomicity
- Index on `orderItemId` for fast lookup

### Data Size
- Average combo: 3-5 components
- Each component: ~200 bytes
- Total per combo: ~1 KB
- 100 orders with combos: ~100 KB

---

## Testing Checklist

### API Testing
- [ ] Upload order with single combo
- [ ] Upload order with multiple combos
- [ ] Upload order with combo + regular items
- [ ] Upload order with customized combo
- [ ] Upload order without combo selection
- [ ] Test invalid component product ID
- [ ] Test missing required fields
- [ ] Test very large combos (10+ components)

### Data Integrity
- [ ] Verify combo selection saved
- [ ] Verify component items saved
- [ ] Verify sort order preserved
- [ ] Verify price adjustments saved
- [ ] Verify relationships intact

### Order History
- [ ] Download orders with combos
- [ ] Verify combo selections included
- [ ] Verify component products loaded
- [ ] Test pagination with combos
- [ ] Test filtering by date

---

## Migration Notes

### Backward Compatibility
- ✅ `comboSelection` is optional
- ✅ Existing orders work unchanged
- ✅ Old POS clients can ignore field
- ✅ No breaking changes

### Forward Compatibility
- New POS clients detect combo products
- Include `comboSelection` when available
- Gracefully handle missing component products

---

## Summary

### What Was Added

1. ✅ **Request Body**: `comboSelection` object in order items
2. ✅ **Database**: Save combo selections and items
3. ✅ **Response**: Include combo selections in order history
4. ✅ **Documentation**: Complete API documentation

### Key Features

- Track selected combo components
- Store customization details
- Support price adjustments
- Preserve group organization
- Enable accurate receipt printing

### Client Benefits

- Complete order history
- Accurate combo tracking
- Customization details
- Proper receipt formatting
- Refund/modification support

---

**Document Version:** 1.0  
**Last Updated:** December 19, 2025  
**Status:** ✅ Complete and Ready for Testing
