# Product Combo/Bundle System - Complete Documentation

## 📋 Overview

This document provides complete information about the Product Combo/Bundle system implementation in the W-SAAS platform. The system allows creating combo products (bundles) with configurable components, customization options, and proper inventory tracking.

## 🏗️ Architecture

### Design Philosophy

The combo system follows these design principles:

1. **Use Existing Models**: Extends the existing `Product` model instead of creating separate combo tables
2. **Junction Table Pattern**: Uses `ProductComboItem` as a flexible junction table
3. **Separation of Concerns**: Separate `ComboSelection` model from `OrderItem` for clean architecture
4. **Hybrid Storage**: Stores both JSON (for flexibility) and relational data (for querying)
5. **Inventory Tracking**: Tracks inventory at the component level, not combo level

### Data Model Structure

```
Product (productType: COMBO)
  ↓ (one-to-many)
ProductComboItem (junction: combo ↔ components)
  ↓ (many-to-one)
Product (component products)

Order → OrderItem → ComboSelection (1:1)
                    ↓ (one-to-many)
                    ComboSelectionItem (detailed tracking)
```

## 📊 Database Schema

### 1. ProductType Enum

```prisma
enum ProductType {
  SIMPLE  // Regular standalone product
  COMBO   // Bundle/combo product
}
```

### 2. Product Model Updates

**New Fields:**
```prisma
model Product {
  // ... existing fields ...
  
  // Combo/Bundle Configuration
  productType              ProductType @default(SIMPLE)
  allowComboCustomization  Boolean     @default(false) // Allow customer to customize combo items
  comboTrackInventory      Boolean     @default(true)  // Track inventory at component level
  
  // Combo/Bundle Relations
  comboItems          ProductComboItem[]   @relation("ComboProduct")      // Items in this combo
  componentOf         ProductComboItem[]   @relation("ComponentProduct")  // Combos using this product
  comboSelectionItems ComboSelectionItem[] // Selections including this product
  
  @@index([productType])
}
```

**Field Descriptions:**

- `productType`: Determines if product is a simple item or a combo
- `allowComboCustomization`: When true, customers can modify combo components
- `comboTrackInventory`: When true, inventory is tracked at component level

### 3. ProductComboItem Model (Junction Table)

```prisma
model ProductComboItem {
  id                   String  @id @default(cuid())
  comboProductId       String  // The combo product (productType = COMBO)
  componentProductId   String  // The component/item product
  variantCombinationId String? // Optional: specific variant of component

  // Group Configuration
  groupId          String? // Group identifier (e.g., "main", "side", "drink")
  groupName        String? // Display name (e.g., "Choose Main Dish")
  groupDescription String? // Additional info

  // Quantity & Requirements
  quantity    Int     @default(1)     // Default quantity
  minQuantity Int     @default(0)     // Minimum selection (0 = optional)
  maxQuantity Int?                    // Maximum selection (null = unlimited)
  isRequired  Boolean @default(false) // Must be selected

  // Customization
  isDefault         Boolean @default(false) // Pre-selected by default
  allowSubstitution Boolean @default(false) // Allow replacing with other items
  priceAdjustment   Decimal @default(0) @db.Decimal(10, 2) // Additional price (+/-)

  // Display & Status
  displayOrder Int     @default(0)
  isAvailable  Boolean @default(true)

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  // Relations
  comboProduct       Product                    @relation("ComboProduct", fields: [comboProductId], references: [id], onDelete: Cascade)
  componentProduct   Product                    @relation("ComponentProduct", fields: [componentProductId], references: [id], onDelete: Cascade)
  variantCombination ProductVariantCombination? @relation(fields: [variantCombinationId], references: [id], onDelete: SetNull)

  @@unique([comboProductId, componentProductId, groupId, variantCombinationId])
  @@index([comboProductId])
  @@index([componentProductId])
  @@index([groupId])
  @@index([isAvailable])
  @@index([displayOrder])
  @@map("product_combo_items")
}
```

**Key Features:**

- **Groups**: Organize components into logical groups (e.g., "Main", "Side", "Drink")
- **Quantity Control**: Set min/max quantities for each component
- **Price Adjustments**: Add extra charges for premium options
- **Substitution**: Allow customers to swap default items
- **Display Order**: Control the order components appear in UI

### 4. ComboSelection Model

```prisma
model ComboSelection {
  id          String   @id @default(cuid())
  orderItemId String   @unique // One-to-one with OrderItem
  selections  String   @db.Text // JSON: Store selected items with groups
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  // Relations
  orderItem           OrderItem            @relation(fields: [orderItemId], references: [id], onDelete: Cascade)
  comboSelectionItems ComboSelectionItem[] // Detailed relational tracking

  @@index([orderItemId])
  @@map("combo_selections")
}
```

**Purpose:**
- Stores customer selections when ordering a combo
- One-to-one relationship with OrderItem
- Hybrid storage: JSON + relational

### 5. ComboSelectionItem Model

```prisma
model ComboSelectionItem {
  id                   String  @id @default(cuid())
  comboSelectionId     String
  groupId              String? // Which group this selection belongs to
  productId            String  // Selected product
  variantCombinationId String? // Selected variant (if applicable)
  quantity             Int     @default(1)
  priceAdjustment      Decimal @default(0) @db.Decimal(10, 2) // Price modifier

  createdAt DateTime @default(now())

  // Relations
  comboSelection     ComboSelection             @relation(fields: [comboSelectionId], references: [id], onDelete: Cascade)
  product            Product                    @relation(fields: [productId], references: [id])
  variantCombination ProductVariantCombination? @relation(fields: [variantCombinationId], references: [id])

  @@index([comboSelectionId])
  @@index([productId])
  @@index([groupId])
  @@index([variantCombinationId])
  @@map("combo_selection_items")
}
```

**Purpose:**
- Tracks individual selections within a combo order
- Enables easy querying and reporting
- Links to actual products and variants

### 6. OrderItem Model Update

```prisma
model OrderItem {
  // ... existing fields ...
  
  comboSelection ComboSelection? // One-to-one: combo selections for this order item
}
```

### 7. ProductVariantCombination Model Update

```prisma
model ProductVariantCombination {
  // ... existing fields ...
  
  // Combo Relations
  comboItems          ProductComboItem[]   // Combo items using this variant
  comboSelectionItems ComboSelectionItem[] // Combo selections using this variant
}
```

## 🚀 Migration

### Migration Script

**Location:** `scripts/migrate-product-combo-system.ts`

**Purpose:** Adds combo system to all existing tenant databases

**What it does:**
1. Creates `ProductType` enum
2. Adds combo fields to `products` table
3. Creates `product_combo_items` table with indexes
4. Creates `combo_selections` table with indexes
5. Creates `combo_selection_items` table with indexes
6. Adds performance indexes

**Usage:**
```bash
npx tsx scripts/migrate-product-combo-system.ts
```

**Safety Features:**
- Uses `CREATE TABLE IF NOT EXISTS` for idempotency
- Wrapped in transaction (ROLLBACK on error)
- Comprehensive error reporting per tenant

## 💡 Use Cases

### 1. Fixed Combo (No Customization)

**Example:** Burger Meal
- 1 Burger (fixed)
- 1 Fries (fixed)
- 1 Drink (fixed)

**Configuration:**
```typescript
{
  productType: 'COMBO',
  allowComboCustomization: false,
  comboItems: [
    { componentProductId: 'burger', quantity: 1, isRequired: true },
    { componentProductId: 'fries', quantity: 1, isRequired: true },
    { componentProductId: 'coke', quantity: 1, isRequired: true }
  ]
}
```

### 2. Customizable Combo

**Example:** Build Your Own Meal
- Choose 1 Main (from 3 options)
- Choose 1 Side (from 5 options)
- Choose 1 Drink (from 4 options)

**Configuration:**
```typescript
{
  productType: 'COMBO',
  allowComboCustomization: true,
  comboItems: [
    // Main Group
    { groupId: 'main', groupName: 'Choose Main', componentProductId: 'burger', minQuantity: 1, maxQuantity: 1 },
    { groupId: 'main', componentProductId: 'chicken', minQuantity: 1, maxQuantity: 1 },
    { groupId: 'main', componentProductId: 'fish', minQuantity: 1, maxQuantity: 1 },
    
    // Side Group
    { groupId: 'side', groupName: 'Choose Side', componentProductId: 'fries', minQuantity: 1, maxQuantity: 1 },
    { groupId: 'side', componentProductId: 'salad', minQuantity: 1, maxQuantity: 1, priceAdjustment: 0.50 },
    
    // Drink Group
    { groupId: 'drink', groupName: 'Choose Drink', componentProductId: 'coke', minQuantity: 1, maxQuantity: 1 },
    { groupId: 'drink', componentProductId: 'sprite', minQuantity: 1, maxQuantity: 1 }
  ]
}
```

### 3. Flexible Combo with Optional Add-ons

**Example:** Pizza Combo
- 1 Pizza (required)
- 0-2 Sides (optional)
- 1 Drink (required)

**Configuration:**
```typescript
{
  productType: 'COMBO',
  allowComboCustomization: true,
  comboItems: [
    { groupId: 'pizza', groupName: 'Choose Pizza', componentProductId: 'margherita', minQuantity: 1, maxQuantity: 1, isRequired: true },
    { groupId: 'sides', groupName: 'Add Sides', componentProductId: 'wings', minQuantity: 0, maxQuantity: 2, priceAdjustment: 2.50 },
    { groupId: 'drink', groupName: 'Choose Drink', componentProductId: 'coke', minQuantity: 1, maxQuantity: 1, isRequired: true }
  ]
}
```

## 🔧 Implementation Examples

### Creating a Combo Product

```typescript
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function createComboProduct() {
  const combo = await prisma.product.create({
    data: {
      sku: 'COMBO-MEAL-001',
      name: 'Burger Meal Combo',
      description: 'Burger + Fries + Drink',
      price: 9.99,
      productType: 'COMBO',
      allowComboCustomization: true,
      comboTrackInventory: true,
      
      comboItems: {
        create: [
          {
            componentProductId: 'burger-id',
            groupId: 'main',
            groupName: 'Choose Main',
            quantity: 1,
            minQuantity: 1,
            maxQuantity: 1,
            isRequired: true,
            isDefault: true,
            displayOrder: 1
          },
          {
            componentProductId: 'fries-id',
            groupId: 'side',
            groupName: 'Choose Side',
            quantity: 1,
            minQuantity: 1,
            maxQuantity: 1,
            isRequired: true,
            isDefault: true,
            displayOrder: 2
          },
          {
            componentProductId: 'coke-id',
            groupId: 'drink',
            groupName: 'Choose Drink',
            quantity: 1,
            minQuantity: 1,
            maxQuantity: 1,
            isRequired: true,
            isDefault: true,
            displayOrder: 3
          }
        ]
      }
    },
    include: {
      comboItems: {
        include: {
          componentProduct: true
        }
      }
    }
  });
  
  return combo;
}
```

### Retrieving Combo with Components

```typescript
async function getComboWithComponents(comboId: string) {
  const combo = await prisma.product.findUnique({
    where: { id: comboId },
    include: {
      comboItems: {
        where: { isAvailable: true },
        include: {
          componentProduct: true,
          variantCombination: true
        },
        orderBy: {
          displayOrder: 'asc'
        }
      }
    }
  });
  
  // Group items by groupId
  const groupedItems = combo?.comboItems.reduce((acc, item) => {
    const group = item.groupId || 'default';
    if (!acc[group]) {
      acc[group] = {
        groupId: item.groupId,
        groupName: item.groupName,
        groupDescription: item.groupDescription,
        items: []
      };
    }
    acc[group].items.push(item);
    return acc;
  }, {} as Record<string, any>);
  
  return {
    ...combo,
    groups: Object.values(groupedItems)
  };
}
```

### Creating an Order with Combo Selection

```typescript
async function createOrderWithCombo(orderData: {
  comboProductId: string;
  selections: {
    groupId: string;
    productId: string;
    variantCombinationId?: string;
    quantity: number;
    priceAdjustment: number;
  }[];
}) {
  // Create order with combo
  const order = await prisma.order.create({
    data: {
      // ... order fields ...
      
      items: {
        create: {
          productId: orderData.comboProductId,
          quantity: 1,
          price: 9.99,
          subtotal: 9.99,
          
          // Create combo selection
          comboSelection: {
            create: {
              selections: JSON.stringify(orderData.selections),
              
              // Create individual selection items
              comboSelectionItems: {
                create: orderData.selections.map(sel => ({
                  groupId: sel.groupId,
                  productId: sel.productId,
                  variantCombinationId: sel.variantCombinationId,
                  quantity: sel.quantity,
                  priceAdjustment: sel.priceAdjustment
                }))
              }
            }
          }
        }
      }
    },
    include: {
      items: {
        include: {
          comboSelection: {
            include: {
              comboSelectionItems: {
                include: {
                  product: true,
                  variantCombination: true
                }
              }
            }
          }
        }
      }
    }
  });
  
  return order;
}
```

### Inventory Management for Combos

```typescript
async function deductComboInventory(comboSelectionId: string) {
  // Get combo selections
  const comboSelection = await prisma.comboSelection.findUnique({
    where: { id: comboSelectionId },
    include: {
      comboSelectionItems: true,
      orderItem: {
        include: {
          product: true
        }
      }
    }
  });
  
  if (!comboSelection) throw new Error('Combo selection not found');
  
  // Only deduct if combo tracks inventory
  if (comboSelection.orderItem.product.comboTrackInventory) {
    // Deduct inventory for each component
    for (const item of comboSelection.comboSelectionItems) {
      await prisma.inventory.update({
        where: {
          storeId_productId: {
            storeId: 'store-id',
            productId: item.productId
          }
        },
        data: {
          quantity: {
            decrement: item.quantity
          }
        }
      });
      
      // Create inventory transaction
      await prisma.inventoryTransaction.create({
        data: {
          productId: item.productId,
          storeId: 'store-id',
          type: 'OUT',
          quantity: item.quantity,
          reference: `Combo order: ${comboSelection.orderItemId}`,
          notes: `Deducted from combo: ${comboSelection.orderItem.product.name}`
        }
      });
    }
  }
}
```

## 📈 Performance Considerations

### Indexes

All critical fields are indexed for optimal query performance:

**Product:**
- `productType` - Filter combo vs simple products

**ProductComboItem:**
- `comboProductId` - Find all components of a combo
- `componentProductId` - Find which combos use a product
- `groupId` - Group components by category
- `isAvailable` - Filter available items
- `displayOrder` - Sort items

**ComboSelection:**
- `orderItemId` - Link to order item (unique)

**ComboSelectionItem:**
- `comboSelectionId` - Find all selections in a combo
- `productId` - Product usage reporting
- `groupId` - Group-based reporting
- `variantCombinationId` - Variant usage tracking

### Query Optimization Tips

1. **Use `include` selectively**: Only include relations you need
2. **Filter early**: Use `where` clauses before `include`
3. **Paginate results**: Use `take` and `skip` for large lists
4. **Use indexes**: All queries should utilize existing indexes

## 🧪 Testing Checklist

- [ ] Create simple product
- [ ] Create combo product with components
- [ ] Create combo with groups
- [ ] Order combo with default selections
- [ ] Order combo with custom selections
- [ ] Verify inventory deduction for combo components
- [ ] Update combo configuration
- [ ] Add/remove combo components
- [ ] Disable component availability
- [ ] Calculate combo price with adjustments
- [ ] Generate sales reports by component
- [ ] Test variant combinations in combos
- [ ] Test optional components (minQuantity: 0)
- [ ] Test quantity limits (maxQuantity)
- [ ] Verify unique constraints
- [ ] Test cascade deletes

## 🔐 Security Considerations

1. **Validate Selections**: Always validate customer selections match combo rules
2. **Price Verification**: Recalculate prices server-side, don't trust client
3. **Inventory Checks**: Verify component availability before order
4. **Permission Checks**: Restrict combo management to authorized users
5. **Audit Logging**: Track all combo configuration changes

## 📝 Next Steps

### Phase 1: Core Implementation ✅
- [x] Database schema design
- [x] Prisma models
- [x] Migration script

### Phase 2: Backend Logic (TODO)
- [ ] Combo management API endpoints
- [ ] Validation logic
- [ ] Price calculation utilities
- [ ] Inventory management integration

### Phase 3: Admin UI (TODO)
- [ ] Combo product creation form
- [ ] Component management interface
- [ ] Group configuration UI
- [ ] Preview combo in POS format

### Phase 4: POS Integration (TODO)
- [ ] Combo selection UI
- [ ] Real-time inventory checks
- [ ] Price display with adjustments
- [ ] Order submission with selections

### Phase 5: Reporting (TODO)
- [ ] Combo sales reports
- [ ] Component popularity analysis
- [ ] Inventory impact tracking
- [ ] Revenue by combo vs simple products

## 📚 Related Files

- **Schema**: `prisma/schema-tenant.prisma`
- **Migration**: `scripts/migrate-product-combo-system.ts`
- **Documentation**: `docs/PRODUCT_COMBO_SYSTEM.md` (this file)

## 🆘 Troubleshooting

### Issue: Combo not appearing in product list
**Solution:** Check `productType` filter is set correctly

### Issue: Inventory not deducting for combo
**Solution:** Verify `comboTrackInventory` is true and inventory management is triggered

### Issue: Price calculation incorrect
**Solution:** Ensure all `priceAdjustment` values are included in calculation

### Issue: Can't save combo selections
**Solution:** Check validation rules (min/max quantities, required items)

## 📧 Support

For questions or issues:
1. Check this documentation first
2. Review migration logs
3. Check Prisma query logs
4. Contact development team

---

**Version:** 1.0.0  
**Last Updated:** December 2024  
**Status:** Schema Implemented ✅
