# Invoice Multiple Tax Implementation

## Overview
Updated the invoice form to support **multiple taxes per invoice item** instead of a single tax rate. The system now automatically applies product taxes when a product is selected.

## Changes Made

### 1. **Interface Updates**

#### Added Tax Interface
```typescript
interface Tax {
  id: string
  name: string
  amount: number
  type: string
}
```

#### Updated Product Interface
```typescript
interface Product {
  // ... existing fields
  productTaxes?: {
    id: string
    tax: Tax
  }[]
}
```

#### Updated InvoiceItem Interface
```typescript
interface InvoiceItem {
  // ... existing fields
  selectedTaxes?: Tax[]  // NEW: Multiple taxes per item
}
```

### 2. **State Management**

Added new state variables:
- `availableTaxes`: List of all available taxes for the selected store
- `taxDropdownOpen`: Object to track which item's tax dropdown is open

### 3. **Automatic Tax Application**

When a product is selected:
1. The product's associated taxes are fetched from `productTaxes` relationship
2. Taxes are automatically applied to the invoice item
3. Tax calculations are immediately updated

```typescript
// In updateItem function
if (field === "productId" && value) {
  const product = products.find(p => p.id === value)
  if (product) {
    items[index].productName = product.name
    items[index].unitPrice = parseFloat(product.price.toString())
    
    // Auto-apply taxes from product
    if (product.productTaxes && product.productTaxes.length > 0) {
      items[index].selectedTaxes = product.productTaxes.map(pt => pt.tax)
    } else {
      items[index].selectedTaxes = []
    }
  }
}
```

### 4. **Tax Calculation Logic**

Updated to sum all selected taxes:
```typescript
// Calculate total tax from all selected taxes
const selectedTaxes = items[index].selectedTaxes || []
const totalTaxRate = selectedTaxes.reduce(
  (sum, tax) => sum + parseFloat(tax.amount.toString()), 
  0
)
const taxAmount = (subtotal - discount) * (totalTaxRate / 100)
```

### 5. **Tax Management Functions**

#### Add Tax to Item
```typescript
const addTaxToItem = (itemIndex: number, tax: Tax)
```
- Adds a tax to an invoice item
- Prevents duplicate taxes
- Recalculates totals automatically

#### Remove Tax from Item
```typescript
const removeTaxFromItem = (itemIndex: number, taxId: string)
```
- Removes a specific tax from an item
- Recalculates totals automatically

### 6. **UI Updates**

#### Table Header
Changed from "Tax %" to "Taxes" with wider column (w-[200px])

#### Tax Display
- **Selected Taxes**: Display as badges with tax name and percentage
- **Click to Remove**: Click on a badge to remove that tax
- **Add Tax Button**: Dropdown button to select additional taxes
- **Tax Dropdown**: Shows available taxes not already selected

```tsx
{/* Selected taxes display */}
{item.selectedTaxes && item.selectedTaxes.length > 0 && (
  <div className="flex flex-wrap gap-1 mb-2">
    {item.selectedTaxes.map((tax) => (
      <Badge
        key={tax.id}
        variant="secondary"
        className="cursor-pointer hover:bg-red-100 text-xs"
        onClick={() => removeTaxFromItem(index, tax.id)}
      >
        {tax.name} ({tax.amount}%)
        <IconX className="ml-1 h-3 w-3" />
      </Badge>
    ))}
  </div>
)}

{/* Tax selection dropdown */}
<Button
  type="button"
  variant="outline"
  size="sm"
  onClick={() => setTaxDropdownOpen(prev => ({ ...prev, [index]: !prev[index] }))}
>
  Add Tax
  <IconChevronDown className="h-3 w-3" />
</Button>
```

### 7. **Data Fetching**

#### Fetch Taxes for Store
```typescript
useEffect(() => {
  const fetchTaxes = async () => {
    if (!formData.storeId || !tenantId) {
      setAvailableTaxes([])
      return
    }

    const response = await fetch(
      `/api/tenant/taxes?tenantId=${tenantId}&storeId=${formData.storeId}&limit=1000&isActive=true`
    )
    if (response.ok) {
      const data = await response.json()
      setAvailableTaxes(data.taxes || [])
    }
  }
  fetchTaxes()
}, [tenantId, formData.storeId])
```

## User Workflow

### Creating a New Invoice

1. **Select Store**: Choose a store (taxes are fetched for this store)
2. **Add Item**: Click "Add Item" button
3. **Select Product**: Choose a product from dropdown
4. **Auto Tax Application**: Product's taxes are automatically applied
5. **Modify Taxes** (optional):
   - Click on a tax badge to remove it
   - Click "Add Tax" to add additional taxes
6. **View Calculations**: Total tax and item total update automatically

### Editing an Existing Invoice

1. Items load with their existing tax configuration
2. Can add or remove taxes as needed
3. Can select different products (taxes update automatically)

## Features

### ✅ Multiple Taxes per Item
- Each invoice item can have 0 or more taxes
- Taxes are cumulative (percentages add up)

### ✅ Automatic Tax Application
- Selecting a product automatically applies its configured taxes
- No manual tax entry required

### ✅ Visual Tax Management
- Badge display for selected taxes
- Click to remove unwanted taxes
- Dropdown to add additional taxes

### ✅ Real-time Calculations
- Tax amounts recalculate on any change
- Item totals update immediately
- Invoice totals reflect all changes

### ✅ Store-Specific Taxes
- Only taxes for the selected store are available
- Ensures correct tax application per location

## Backward Compatibility

The `taxRate` field is still maintained for:
- Database compatibility
- Legacy systems
- Display purposes

The field now represents the **sum of all selected tax rates**.

## Example Usage

### Product with Multiple Taxes
```typescript
Product: "Widget A"
Taxes: 
  - Sales Tax: 5%
  - Local Tax: 2%
  - Environmental Fee: 1%

Total Tax Rate: 8%
```

### Invoice Item Calculation
```typescript
Quantity: 10
Unit Price: $100
Subtotal: $1,000
Discount: $50
Taxable Amount: $950
Total Tax (8%): $76
Item Total: $1,026
```

## Future Enhancements

- [ ] Tax type filtering (INCLUDE vs EXCLUDE)
- [ ] Conditional tax application rules
- [ ] Tax exemption handling
- [ ] Tax reporting by type
- [ ] Import taxes from product variants

## Related Files

- `components/tenant/invoices/invoice-form.tsx` - Main implementation
- `components/tenant/products/product-form.tsx` - Product tax configuration
- `app/api/tenant/products/route.ts` - Product API with tax relationships
- `app/api/tenant/taxes/route.ts` - Tax API
- `prisma/schema-tenant.prisma` - Tax and ProductTax models

## Testing Checklist

- [ ] Create invoice with product that has taxes
- [ ] Verify taxes are automatically applied
- [ ] Remove a tax from an item
- [ ] Add additional tax to an item
- [ ] Verify calculations are correct
- [ ] Edit existing invoice
- [ ] Save and reload invoice
- [ ] Test with product that has no taxes
- [ ] Test with multiple items with different taxes
- [ ] Verify tax totals in invoice summary
