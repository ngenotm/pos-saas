# POS Order Sync with Combo Products - Corrected Implementation

## Overview

This document describes the corrected implementation for syncing orders with combo product selections between POS devices and the server, matching the actual Prisma schema structure.

## Schema Structure

### ComboSelection Model

```prisma
model ComboSelection {
  id          String   @id @default(cuid())
  orderItemId String   @unique
  selections  String   @db.Text // JSON storage for full selection data
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  orderItem              OrderItem              @relation(fields: [orderItemId], references: [id], onDelete: Cascade)
  comboSelectionItems    ComboSelectionItem[]
}
```

### ComboSelectionItem Model

```prisma
model ComboSelectionItem {
  id                   String   @id @default(cuid())
  comboSelectionId     String
  groupId              String?  // Optional group identifier
  productId            String   // Selected product reference
  variantCombinationId String?  // Optional variant reference
  quantity             Int      @default(1)
  priceAdjustment      Decimal  @default(0)
  
  comboSelection     ComboSelection             @relation(fields: [comboSelectionId], references: [id], onDelete: Cascade)
  product            Product                    @relation("ComboSelectionProduct", fields: [productId], references: [id], onDelete: Cascade)
  variantCombination ProductVariantCombination? @relation(fields: [variantCombinationId], references: [id], onDelete: SetNull)
}
```

## Key Changes from Previous Implementation

1. **selections Field**: The `selections` TEXT field stores the full JSON data including names and metadata
2. **productId**: Changed from `componentProductId` to `productId` (schema field name)
3. **groupId**: Changed from `groupName` to `groupId` (can store identifier or name)
4. **Removed Fields**: `componentName`, `priceAdjustmentType`, `sortOrder` (not in schema)
5. **Added Field**: `variantCombinationId` for variant support

---

## API Endpoint: POST /api/pos/v1/sync/orders

### Request Body

```json
{
  "orders": [
    {
      "orderNumber": "ORD-2024-001",
      "orderDate": "2024-12-19T10:30:00.000Z",
      "status": "COMPLETED",
      "subtotal": 45.00,
      "tax": 4.50,
      "discount": 5.00,
      "total": 44.50,
      "paymentMethod": "CASH",
      "customerCode": "CUST-001",
      "employeeCode": "EMP-001",
      "notes": "Extra napkins",
      "items": [
        {
          "productCode": "COMBO-001",
          "quantity": 1,
          "unitPrice": 45.00,
          "subtotal": 45.00,
          "tax": 4.50,
          "discount": 5.00,
          "total": 44.50,
          "notes": "No onions",
          "comboSelection": {
            "allowCustomization": true,
            "items": [
              {
                "componentProductId": "prod_burger_001",
                "componentName": "Burger",
                "groupName": "Main Item",
                "variantCombinationId": null,
                "quantity": 1,
                "priceAdjustment": 0
              },
              {
                "componentProductId": "prod_fries_001",
                "componentName": "French Fries",
                "groupName": "Side",
                "variantCombinationId": null,
                "quantity": 1,
                "priceAdjustment": 0
              },
              {
                "componentProductId": "prod_soda_001",
                "componentName": "Coca Cola",
                "groupName": "Drink",
                "variantCombinationId": "variant_large_001",
                "quantity": 1,
                "priceAdjustment": 0
              }
            ]
          }
        }
      ]
    }
  ]
}
```

### ComboSelection Structure

```typescript
interface ComboSelection {
  allowCustomization: boolean    // Was customization allowed?
  items: ComboSelectionItem[]   // Selected components
}

interface ComboSelectionItem {
  componentProductId: string     // Product ID (maps to productId in DB)
  componentName: string          // Product name (stored in selections JSON)
  groupName: string              // Group identifier (maps to groupId in DB)
  variantCombinationId?: string  // Optional variant
  quantity: number               // Component quantity
  priceAdjustment: number        // Price adjustment amount
}
```

---

## Implementation Details

### POST - Creating Orders with Combo

```typescript
// After creating order items
for (let i = 0; i < orderData.items.length; i++) {
  const item = orderData.items[i]
  const createdItem = order.items[i]
  
  if (item.comboSelection && item.comboSelection.items?.length > 0) {
    // Store full selection as JSON in selections field
    const selections = {
      allowCustomization: item.comboSelection.allowCustomization || false,
      items: item.comboSelection.items,
    }

    await tenantDb.comboSelection.create({
      data: {
        orderItemId: createdItem.id,
        selections: JSON.stringify(selections), // Store full data
        comboSelectionItems: {
          create: item.comboSelection.items.map((comboItem: any) => ({
            productId: comboItem.componentProductId,         // Map to schema field
            groupId: comboItem.groupName || null,            // Can be identifier or name
            variantCombinationId: comboItem.variantCombinationId || null,
            quantity: comboItem.quantity,
            priceAdjustment: comboItem.priceAdjustment || 0,
          })),
        },
      },
    })
  }
}
```

### GET - Retrieving Orders with Combo

```typescript
const orders = await tenantDb.order.findMany({
  where: filter,
  include: {
    items: {
      include: {
        product: {
          select: {
            id: true,
            name: true,
            sku: true,
            productType: true,
          },
        },
        comboSelection: {
          include: {
            comboSelectionItems: {
              include: {
                product: {
                  select: {
                    id: true,
                    name: true,
                    sku: true,
                    price: true,
                  },
                },
                variantCombination: {
                  select: {
                    id: true,
                    sku: true,
                    price: true,
                  },
                },
              },
            },
          },
        },
      },
    },
    customer: { ... },
    employee: { ... },
  },
})
```

---

## Response Structure

### GET Response with Combo

```json
{
  "success": true,
  "data": {
    "syncTimestamp": "2024-12-19T12:00:00.000Z",
    "orders": [
      {
        "id": "order_123",
        "orderNumber": "ORD-2024-001",
        "status": "COMPLETED",
        "total": 44.50,
        "items": [
          {
            "id": "item_456",
            "quantity": 1,
            "unitPrice": 45.00,
            "total": 44.50,
            "product": {
              "id": "combo_001",
              "name": "Burger Combo",
              "sku": "COMBO-001",
              "productType": "COMBO"
            },
            "comboSelection": {
              "id": "selection_789",
              "orderItemId": "item_456",
              "selections": "{\"allowCustomization\":true,\"items\":[...]}",
              "comboSelectionItems": [
                {
                  "id": "sel_item_001",
                  "groupId": "Main Item",
                  "quantity": 1,
                  "priceAdjustment": 0,
                  "product": {
                    "id": "prod_burger_001",
                    "name": "Burger",
                    "sku": "BURG-001",
                    "price": 15.00
                  },
                  "variantCombination": null
                },
                {
                  "id": "sel_item_002",
                  "groupId": "Side",
                  "quantity": 1,
                  "priceAdjustment": 0,
                  "product": {
                    "id": "prod_fries_001",
                    "name": "French Fries",
                    "sku": "FRIES-001",
                    "price": 5.00
                  },
                  "variantCombination": null
                },
                {
                  "id": "sel_item_003",
                  "groupId": "Drink",
                  "quantity": 1,
                  "priceAdjustment": 0,
                  "product": {
                    "id": "prod_soda_001",
                    "name": "Coca Cola",
                    "sku": "SODA-001",
                    "price": 3.00
                  },
                  "variantCombination": {
                    "id": "variant_large_001",
                    "sku": "SODA-001-L",
                    "price": 4.00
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

### Sending Orders with Combo

```javascript
async function syncOrdersWithCombo(orders) {
  const payload = {
    orders: orders.map(order => ({
      orderNumber: order.number,
      orderDate: order.date.toISOString(),
      status: order.status,
      subtotal: order.subtotal,
      tax: order.tax,
      discount: order.discount,
      total: order.total,
      paymentMethod: order.paymentMethod,
      customerCode: order.customer?.code,
      employeeCode: order.employee?.code,
      notes: order.notes,
      items: order.items.map(item => {
        const itemData = {
          productCode: item.product.code,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          subtotal: item.subtotal,
          tax: item.tax,
          discount: item.discount,
          total: item.total,
          notes: item.notes,
        }
        
        // Add combo selection if item is a combo product
        if (item.product.type === 'COMBO' && item.comboSelection) {
          itemData.comboSelection = {
            allowCustomization: item.comboSelection.allowCustomization,
            items: item.comboSelection.components.map(component => ({
              componentProductId: component.productId,
              componentName: component.productName,
              groupName: component.groupName,
              variantCombinationId: component.variantId || null,
              quantity: component.quantity,
              priceAdjustment: component.priceAdjustment || 0,
            })),
          }
        }
        
        return itemData
      }),
    })),
  }
  
  const response = await fetch('/api/pos/v1/sync/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': deviceToken,
    },
    body: JSON.stringify(payload),
  })
  
  return await response.json()
}
```

### Receiving Orders with Combo

```javascript
async function downloadOrders(lastSyncAt = null) {
  const params = new URLSearchParams()
  if (lastSyncAt) {
    params.append('lastSyncAt', lastSyncAt.toISOString())
  }
  params.append('limit', '100')
  
  const response = await fetch(`/api/pos/v1/sync/orders?${params}`, {
    headers: {
      'X-API-Key': deviceToken,
    },
  })
  
  const data = await response.json()
  
  // Process orders with combo selections
  for (const order of data.data.orders) {
    for (const item of order.items) {
      if (item.comboSelection) {
        // Parse the selections JSON if needed
        const selections = JSON.parse(item.comboSelection.selections)
        
        // Process combo items
        for (const comboItem of item.comboSelection.comboSelectionItems) {
          console.log(`Component: ${comboItem.product.name}`)
          console.log(`Group: ${comboItem.groupId}`)
          console.log(`Quantity: ${comboItem.quantity}`)
          
          if (comboItem.variantCombination) {
            console.log(`Variant: ${comboItem.variantCombination.sku}`)
          }
        }
      }
    }
  }
  
  return data
}
```

---

## Receipt Printing with Combo

### Receipt Template

```javascript
function printComboReceipt(order) {
  let receipt = `
===================================
         YOUR RESTAURANT
===================================
Order: ${order.orderNumber}
Date: ${new Date(order.orderDate).toLocaleString()}
-----------------------------------
`
  
  for (const item of order.items) {
    if (item.product.productType === 'COMBO' && item.comboSelection) {
      // Parse selections for display names
      const selections = JSON.parse(item.comboSelection.selections)
      
      receipt += `${item.quantity}x ${item.product.name}\n`
      receipt += `   Base Price: $${item.unitPrice.toFixed(2)}\n`
      
      // List combo components
      receipt += `   Components:\n`
      for (const comboItem of item.comboSelection.comboSelectionItems) {
        const selectionData = selections.items.find(
          i => i.componentProductId === comboItem.productId
        )
        
        let line = `   - ${comboItem.product.name}`
        
        if (comboItem.groupId) {
          line += ` (${comboItem.groupId})`
        }
        
        if (comboItem.variantCombination) {
          line += ` - ${comboItem.variantCombination.sku}`
        }
        
        if (comboItem.quantity > 1) {
          line += ` x${comboItem.quantity}`
        }
        
        if (comboItem.priceAdjustment != 0) {
          const adj = parseFloat(comboItem.priceAdjustment)
          line += ` ${adj > 0 ? '+' : ''}$${adj.toFixed(2)}`
        }
        
        receipt += line + '\n'
      }
      
      receipt += `   Total: $${item.total.toFixed(2)}\n`
    } else {
      receipt += `${item.quantity}x ${item.product.name}\n`
      receipt += `   $${item.total.toFixed(2)}\n`
    }
    
    if (item.notes) {
      receipt += `   Note: ${item.notes}\n`
    }
  }
  
  receipt += `
-----------------------------------
Subtotal:        $${order.subtotal.toFixed(2)}
Tax:             $${order.tax.toFixed(2)}
Discount:       -$${order.discount.toFixed(2)}
-----------------------------------
TOTAL:           $${order.total.toFixed(2)}
===================================
     Thank you for your order!
===================================
`
  
  return receipt
}
```

### Example Receipt Output

```
===================================
         YOUR RESTAURANT
===================================
Order: ORD-2024-001
Date: 12/19/2024, 10:30 AM
-----------------------------------
1x Burger Combo
   Base Price: $45.00
   Components:
   - Burger (Main Item)
   - French Fries (Side)
   - Coca Cola (Drink) - SODA-001-L
   Total: $44.50
   Note: No onions
-----------------------------------
Subtotal:        $45.00
Tax:             $4.50
Discount:       -$5.00
-----------------------------------
TOTAL:           $44.50
===================================
     Thank you for your order!
===================================
```

---

## Data Flow Summary

### Upload (POS → Server)

1. **POS collects combo selections** with product names and metadata
2. **POST request** includes `comboSelection` with `items[]`
3. **Server stores**:
   - Full selection data in `ComboSelection.selections` (JSON)
   - Relational data in `ComboSelectionItem` records
4. **Mapping**:
   - `componentProductId` → `productId`
   - `groupName` → `groupId`
   - Names/metadata stored in JSON for display

### Download (Server → POS)

1. **GET request** with optional `lastSyncAt`
2. **Server returns** orders with nested combo data
3. **POS receives**:
   - `comboSelection.selections` (JSON with display names)
   - `comboSelection.comboSelectionItems[]` (relational data)
4. **POS uses**:
   - Display names from selections JSON
   - Product details from included relations
   - Variant info if applicable

---

## Validation Rules

### Server-Side

1. ✅ Verify `componentProductId` exists in Product table
2. ✅ Verify `variantCombinationId` exists if provided
3. ✅ Validate quantity > 0
4. ✅ Validate priceAdjustment format (Decimal)
5. ✅ Ensure groupId matches expected combo structure

### POS-Side

1. ✅ Ensure all required components selected
2. ✅ Respect quantity limits per group
3. ✅ Calculate correct pricing with adjustments
4. ✅ Store complete selection for receipt printing
5. ✅ Include variant information if applicable

---

## Testing Checklist

- [ ] Create order with simple combo (no customization)
- [ ] Create order with customized combo selections
- [ ] Create order with variant selections in combo
- [ ] Sync order to server successfully
- [ ] Download order from server
- [ ] Verify combo data integrity
- [ ] Test receipt printing with combo details
- [ ] Test price adjustment calculations
- [ ] Test multiple combo items in one order
- [ ] Test error handling for invalid product IDs

---

## Related Documentation

- [Product Combo Schema Design](./PRODUCT_COMBO_SCHEMA_DESIGN.md)
- [Product Combo UI Implementation](./PRODUCT_COMBO_UI_IMPLEMENTATION.md)
- [POS Product Sync](./POS_COMBO_SYNC_IMPLEMENTATION.md)
- [POS API Quick Reference](./POS_API_QUICK_REFERENCE.md)
