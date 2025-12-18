# Stock Adjustment - Quick Reference

## Quick Overview
Stock adjustment allows you to correct inventory discrepancies by updating product stock levels to match physical counts.

## API Endpoints

### Get Adjustments
```
GET /api/tenant/stock-adjustments?page=1&limit=10&search=term
```

### Create Adjustment
```
POST /api/tenant/stock-adjustments
Body: {
  storeId: string
  notes?: string
  items: Array<{ productId: string, countedStock: number }>
}
```

## Key Features

### ✅ What Works
- Batch stock adjustments (multiple products at once)
- Automatic calculation of differences
- Transaction grouping by reference number
- Full audit trail (previous/new stock)
- Search and pagination
- Validation and error handling

### 🔒 Data Integrity
- All updates in database transaction
- Skips items with no change
- Validates all products exist
- Validates all stock values are positive

### 📊 Tracking
- Reference number for each adjustment (e.g., `ADJ-1234567890`)
- Tracks who made the adjustment
- Records date/time of adjustment
- Optional notes for explanation

## Common Use Cases

### 1. Physical Inventory Count
```
1. Conduct physical count
2. Open stock adjustment
3. Select store
4. For each product: enter counted quantity
5. System calculates and shows differences
6. Submit to update stock
```

### 2. Damaged Goods
```
1. Note: "Damaged items removed"
2. Select affected products
3. Enter reduced quantities
4. Submit adjustment
```

### 3. Found Stock
```
1. Note: "Found stock in warehouse"
2. Select products
3. Enter increased quantities  
4. Submit adjustment
```

## Data Flow

```
Frontend Form
    ↓
Validation (client-side)
    ↓
POST API Request
    ↓
Server Validation
    ↓
Database Transaction:
  - Create InventoryTransaction records
  - Update Product.stock
    ↓
Return Success/Error
    ↓
Refresh History List
```

## Important Notes

⚠️ **Stock updates are immediate and permanent**
- Once submitted, stock levels are updated in the database
- Cannot be undone directly (must create new adjustment)

💡 **Best Practices**
- Always add notes explaining reason for adjustment
- Double-check counted quantities before submitting
- Use reference numbers to track related adjustments
- Perform adjustments during low-traffic periods

🔍 **Troubleshooting**
- If product not in list: Check it exists and has SKU
- If can't submit: Ensure at least one item added
- If error: Check browser console and server logs
- If stock not updating: Verify transaction completed

## Response Codes

| Code | Meaning |
|------|---------|
| 200 | Success |
| 400 | Validation error (check message) |
| 401 | Not authenticated |
| 404 | Store or product not found |
| 500 | Server error (check logs) |

## Example Responses

### Success
```json
{
  "success": true,
  "referenceNumber": "ADJ-1234567890",
  "transactionsCreated": 5,
  "message": "Successfully adjusted stock for 5 product(s)"
}
```

### Error
```json
{
  "error": "Store is required"
}
```

```json
{
  "error": "Product with ID xyz not found"
}
```

```json
{
  "error": "No stock changes detected. All counted stocks match current stocks."
}
```

## Related Models

### InventoryTransaction
- Tracks individual stock movements
- Links to Product and Store
- Contains before/after stock levels

### Product
- Has `stock` field (Int)
- Gets updated during adjustments
- Can have multiple transactions

## Keyboard Shortcuts

- `Enter` - Add item to adjustment (when in counted stock field)
- `Esc` - Close dialog

## Tips for Speed

1. Use Enter key to quickly add multiple items
2. Products already added are filtered from dropdown
3. Search adjustment history to find previous entries
4. Use notes field for batch operations reference
