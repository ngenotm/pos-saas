# Variant Combinations UI - User Guide

## Overview
The new variant combinations system allows you to create product variants using **combinations** of variant dimensions (like Size × Color = "Small Red", "Large Blue", etc.) rather than pricing individual options.

## How to Use

### 1. Access Variant Configuration
1. Go to **Dashboard** → **Products**
2. Click on any product
3. Click the **Configure Variants** button or navigate to the variants tab

### 2. Add Variant Dimensions

**Step 1: Add Dimensions Tab**
- Click the **"Dimensions"** tab
- Click **"Add Dimension"** button
- Select a variant template from the dropdown (e.g., "Size", "Color")
- Click **"Add Dimension"**

**Important Notes:**
- You must first create variant templates in the **Master Variants** page
- Each template can only be added once per product
- You can add multiple dimensions (e.g., Size + Color + Material)

**Example:**
- Add "Size" dimension (Small, Medium, Large)
- Add "Color" dimension (Red, Blue, Green)

### 3. Generate Combinations

**Auto-Generate All Combinations:**
1. After adding dimensions, you'll see a **"Generate All Combinations"** button
2. Click the button to automatically create ALL possible combinations
3. The system will create combinations using a cartesian product:
   - 3 sizes × 3 colors = 9 combinations
   - Each combination gets:
     - Auto-generated SKU (e.g., `TSHIRT-SMA-RED`)
     - Default price from product
     - Stock set to 0
     - Unique combination of options

**Generated Combinations Example:**
- Small + Red
- Small + Blue
- Small + Green
- Medium + Red
- Medium + Blue
- Medium + Green
- Large + Red
- Large + Blue
- Large + Green

### 4. Edit Combinations

**Inline Editing:**
1. Switch to the **"Combinations"** tab
2. Click the **Edit** icon (✏️) on any combination row
3. The row becomes editable with input fields for:
   - **SKU**: Unique product code (required)
   - **Barcode**: Optional barcode
   - **Price**: Selling price (required)
   - **Cost**: Optional cost price
   - **Stock**: Available quantity
4. Click the **checkmark** (✓) to save
5. Click the **X** to cancel

**Editable Fields:**
```
| Combination     | SKU           | Barcode    | Price  | Cost   | Stock |
|-----------------|---------------|------------|--------|--------|-------|
| Small + Red     | TSHIRT-SMA-RED| 1234567890 | $29.99 | $15.00 | 100   |
```

### 5. Delete Combinations
- Click the **trash** icon (🗑️) next to any combination
- Confirm deletion in the popup
- The combination will be permanently removed

### 6. Remove Dimensions
1. Go to the **"Dimensions"** tab
2. Click the **trash** icon on a dimension card
3. **Warning**: This will delete ALL combinations using that dimension
4. Confirm deletion

## Key Features

### ✅ Two-Tab Interface
- **Dimensions Tab**: Manage which variant types the product has
- **Combinations Tab**: Manage individual SKUs with their prices and stock

### ✅ Smart Auto-Generation
- Automatically creates all possible combinations
- Uses cartesian product algorithm
- Generates meaningful SKUs based on option codes

### ✅ Inline Editing
- Edit combinations directly in the table
- No need for separate edit forms
- Real-time updates

### ✅ Visual Badges
- Dimensions show all available options as badges
- Combinations display their option values with template names
- Stock badges show green (in stock) or gray (out of stock)

### ✅ Empty States
- Helpful messages when no dimensions configured
- "Go to Dimensions" button from combinations tab
- Generate button prominently displayed when ready

## Architecture

### Data Models
```typescript
ProductVariantDimension
├── id
├── productId
├── templateId
├── displayOrder
└── isRequired

ProductVariantCombination
├── id
├── productId
├── sku
├── barcode
├── price
├── cost
├── stock
└── isActive

ProductVariantCombinationOption
├── combinationId
├── optionId
└── (junction table)
```

### API Endpoints
```
GET    /api/tenant/products/[id]/variant-dimensions
POST   /api/tenant/products/[id]/variant-dimensions
DELETE /api/tenant/products/[id]/variant-dimensions/[dimensionId]

GET    /api/tenant/products/[id]/variant-combinations
POST   /api/tenant/products/[id]/variant-combinations
PUT    /api/tenant/products/[id]/variant-combinations/[combinationId]
DELETE /api/tenant/products/[id]/variant-combinations/[combinationId]
```

## Common Workflows

### Workflow 1: T-Shirt with Size and Color
1. Create **Size** template with options: Small, Medium, Large
2. Create **Color** template with options: Red, Blue, White
3. Go to product "T-Shirt"
4. Add **Size** dimension
5. Add **Color** dimension
6. Click **"Generate All Combinations"** → Creates 9 SKUs
7. Edit each combination to set specific prices and stock

### Workflow 2: Shoes with Size Only
1. Create **Shoe Size** template with options: 7, 8, 9, 10, 11, 12
2. Go to product "Running Shoes"
3. Add **Shoe Size** dimension
4. Click **"Generate All Combinations"** → Creates 6 SKUs
5. Edit combinations to set prices (larger sizes might cost more)

### Workflow 3: Phone with Storage and Color
1. Create **Storage** template: 64GB, 128GB, 256GB
2. Create **Color** template: Black, White, Gold
3. Go to product "Smartphone"
4. Add **Storage** dimension
5. Add **Color** dimension
6. Click **"Generate All Combinations"** → Creates 9 SKUs
7. Set different prices based on storage capacity

## Tips

### 💡 Planning Dimensions
- Add dimensions in order of importance
- More dimensions = exponentially more combinations (3×3×3 = 27)
- Consider if all combinations make sense (avoid silly combinations)

### 💡 SKU Generation
- Auto-generated SKUs use format: `{ProductSKU}-{Option1}-{Option2}`
- Example: `PHONE-256GB-BLK`
- You can edit SKUs after generation

### 💡 Pricing Strategy
- Generated combinations inherit product's base price
- Edit prices based on combination value
- Example: Larger sizes or more storage = higher price

### 💡 Stock Management
- All combinations start with 0 stock
- Update stock individually per combination
- Use inline editing for quick updates

## Troubleshooting

### No Templates Available
**Problem**: "Add Dimension" button shows no templates
**Solution**: Go to Master Variants page and create variant templates first

### Can't Remove Dimension
**Problem**: Error when trying to delete dimension
**Solution**: Delete all combinations first, then remove the dimension

### Duplicate SKU Error
**Problem**: "SKU already exists" when editing
**Solution**: Choose a unique SKU - each combination must have a unique SKU within the product

### Combinations Not Showing
**Problem**: Generated combinations but table is empty
**Solution**: Refresh the page or check browser console for errors

## Migration from Old System

The old variant system (ProductVariantConfig) has been completely replaced. If you had old variant configurations:

1. Old data was NOT migrated (tables were dropped)
2. You need to reconfigure variants using the new system
3. Set up dimensions first, then generate combinations
4. Update prices and stock for each combination

## Benefits of New System

✅ **Proper E-Commerce Variants**: Combinations like "Small Red" instead of individual options  
✅ **Individual SKUs**: Each combination has its own SKU, barcode, and stock  
✅ **Flexible Pricing**: Set different prices for each combination  
✅ **Auto-Generation**: Quickly create all combinations with one click  
✅ **Better Inventory**: Track stock per combination, not per option  
✅ **Accurate Orders**: Orders reference specific combinations (SKUs)

## Future Enhancements

Coming soon:
- 🔄 Bulk edit combinations (update multiple at once)
- 📷 Image uploads per combination
- 📊 Stock alerts per combination
- 🏷️ Combination-specific discounts
- 📦 Low stock warnings
- 📈 Sales analytics per combination
