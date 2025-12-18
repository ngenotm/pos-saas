# Invoice Multiple Tax - Quick Reference

## 🎯 Key Features

- ✅ Multiple taxes per invoice item
- ✅ Automatic tax application from products
- ✅ Visual badge interface for tax management
- ✅ Real-time calculation updates
- ✅ Store-specific tax filtering

---

## 📋 Code Snippets

### Access Item Taxes
```typescript
// Get all taxes for an item
const itemTaxes = item.selectedTaxes || []

// Calculate total tax rate
const totalTaxRate = itemTaxes.reduce(
  (sum, tax) => sum + parseFloat(tax.amount.toString()), 
  0
)

// Check if item has specific tax
const hasSalesTax = itemTaxes.some(tax => tax.id === salesTaxId)
```

### Add Tax to Item
```typescript
// Function signature
addTaxToItem(itemIndex: number, tax: Tax)

// Usage
const salesTax = { id: '123', name: 'Sales Tax', amount: 5, type: 'EXCLUDE' }
addTaxToItem(0, salesTax)  // Add to first item
```

### Remove Tax from Item
```typescript
// Function signature
removeTaxFromItem(itemIndex: number, taxId: string)

// Usage
removeTaxFromItem(0, 'tax-123')  // Remove from first item
```

### Update Item (with auto tax application)
```typescript
// Function signature
updateItem(index: number, field: keyof InvoiceItem, value: any)

// Usage - selecting product auto-applies taxes
updateItem(0, 'productId', 'prod-123')

// The function automatically:
// 1. Fetches product info
// 2. Applies product's taxes
// 3. Recalculates totals
```

---

## 🏗️ Data Structures

### Tax Interface
```typescript
interface Tax {
  id: string          // Unique tax ID
  name: string        // Display name (e.g., "Sales Tax")
  amount: number      // Percentage (e.g., 5 for 5%)
  type: string        // "INCLUDE" or "EXCLUDE"
}
```

### InvoiceItem with Taxes
```typescript
interface InvoiceItem {
  id: string
  productId: string
  productName: string
  quantity: number
  unitPrice: number
  taxRate: number            // Sum of all tax rates
  taxAmount: number          // Calculated tax amount
  discountAmount: number
  total: number
  selectedTaxes?: Tax[]      // Array of applied taxes
}
```

### Product with Taxes
```typescript
interface Product {
  id: string
  name: string
  price: number
  productTaxes?: {
    id: string
    tax: Tax              // Tax details
  }[]
}
```

---

## 🔄 State Management

### Component State
```typescript
const [availableTaxes, setAvailableTaxes] = useState<Tax[]>([])
const [taxDropdownOpen, setTaxDropdownOpen] = useState<{ [key: number]: boolean }>({})
```

### Toggle Tax Dropdown
```typescript
// Open/close dropdown for specific item
setTaxDropdownOpen(prev => ({ ...prev, [itemIndex]: !prev[itemIndex] }))

// Close dropdown
setTaxDropdownOpen(prev => ({ ...prev, [itemIndex]: false }))
```

---

## 🧮 Tax Calculations

### Formula
```typescript
// Step 1: Calculate subtotal
const subtotal = quantity × unitPrice

// Step 2: Apply discount
const taxableAmount = subtotal - discountAmount

// Step 3: Calculate total tax rate
const totalTaxRate = selectedTaxes.reduce(
  (sum, tax) => sum + parseFloat(tax.amount.toString()), 
  0
)

// Step 4: Calculate tax amount
const taxAmount = taxableAmount × (totalTaxRate / 100)

// Step 5: Calculate item total
const itemTotal = subtotal + taxAmount - discountAmount
```

### Implementation
```typescript
const qty = parseFloat(item.quantity.toString()) || 0
const price = parseFloat(item.unitPrice.toString()) || 0
const discount = parseFloat(item.discountAmount.toString()) || 0
const subtotal = qty * price

const selectedTaxes = item.selectedTaxes || []
const totalTaxRate = selectedTaxes.reduce(
  (sum, tax) => sum + parseFloat(tax.amount.toString()), 
  0
)
const taxAmount = (subtotal - discount) * (totalTaxRate / 100)

item.taxRate = totalTaxRate
item.taxAmount = taxAmount
item.total = subtotal + taxAmount - discount
```

---

## 🎨 UI Components

### Tax Badge (Selected Tax)
```tsx
<Badge
  variant="secondary"
  className="cursor-pointer hover:bg-red-100 text-xs"
  onClick={() => removeTaxFromItem(index, tax.id)}
>
  {tax.name} ({tax.amount}%)
  <IconX className="ml-1 h-3 w-3" />
</Badge>
```

### Add Tax Button
```tsx
<Button
  type="button"
  variant="outline"
  size="sm"
  onClick={() => setTaxDropdownOpen(prev => ({ ...prev, [index]: !prev[index] }))}
  className="w-full justify-between text-xs"
>
  Add Tax
  <IconChevronDown className="h-3 w-3" />
</Button>
```

### Tax Dropdown
```tsx
{taxDropdownOpen[index] && (
  <div className="absolute z-10 w-full mt-1 bg-white border rounded-md shadow-lg max-h-48 overflow-y-auto">
    {availableTaxes
      .filter(tax => !item.selectedTaxes?.find(st => st.id === tax.id))
      .map((tax) => (
        <div
          key={tax.id}
          className="px-3 py-2 cursor-pointer hover:bg-gray-100 text-xs"
          onClick={() => {
            addTaxToItem(index, tax)
            setTaxDropdownOpen(prev => ({ ...prev, [index]: false }))
          }}
        >
          <div className="font-medium">{tax.name}</div>
          <div className="text-xs text-gray-500">{tax.amount}% {tax.type}</div>
        </div>
      ))}
  </div>
)}
```

---

## 📡 API Calls

### Fetch Products with Taxes
```typescript
const response = await fetch(
  `/api/tenant/products?tenantId=${tenantId}&limit=1000`
)
const data = await response.json()
// data.products includes productTaxes relationship
```

### Fetch Taxes for Store
```typescript
const response = await fetch(
  `/api/tenant/taxes?tenantId=${tenantId}&storeId=${storeId}&limit=1000&isActive=true`
)
const data = await response.json()
setAvailableTaxes(data.taxes || [])
```

---

## 🐛 Common Issues & Solutions

### Issue: Taxes not showing
**Solution**: Ensure store is selected before loading taxes
```typescript
if (!formData.storeId || !tenantId) {
  setAvailableTaxes([])
  return
}
```

### Issue: Taxes not auto-applying
**Solution**: Check product has `productTaxes` relationship loaded
```typescript
if (product.productTaxes && product.productTaxes.length > 0) {
  items[index].selectedTaxes = product.productTaxes.map(pt => pt.tax)
}
```

### Issue: Calculation not updating
**Solution**: Ensure recalculation runs after any change
```typescript
// Always recalculate after updating selectedTaxes
const totalTaxRate = items[index].selectedTaxes!.reduce(...)
items[index].taxAmount = ...
items[index].total = ...
```

### Issue: Duplicate taxes
**Solution**: Check before adding tax
```typescript
if (currentTaxes.find(t => t.id === tax.id)) {
  return prev  // Don't add duplicate
}
```

---

## 🧪 Testing

### Test Cases
```typescript
// 1. Product with no taxes
✓ Select product → selectedTaxes = []

// 2. Product with multiple taxes
✓ Select product → selectedTaxes = [tax1, tax2, tax3]
✓ Verify total calculated correctly

// 3. Add tax manually
✓ Click "Add Tax" → Select tax → Verify added
✓ Verify calculation updates

// 4. Remove tax
✓ Click tax badge → Verify removed
✓ Verify calculation updates

// 5. Store change
✓ Change store → Verify taxes reload
✓ Verify only store-specific taxes available

// 6. Edit existing invoice
✓ Load invoice → Verify taxes loaded
✓ Modify taxes → Save → Reload → Verify persisted
```

---

## 📊 Performance Tips

### Optimization
```typescript
// 1. Memoize tax calculations
const totalTax = useMemo(() => 
  items.reduce((sum, item) => sum + item.taxAmount, 0),
  [items]
)

// 2. Debounce dropdown close
const closeDropdown = useCallback(
  debounce((index) => {
    setTaxDropdownOpen(prev => ({ ...prev, [index]: false }))
  }, 200),
  []
)

// 3. Batch state updates
setFormData(prev => ({
  ...prev,
  items: updatedItems  // Update all items at once
}))
```

---

## 🔗 Related Files

- **Main Component**: `components/tenant/invoices/invoice-form.tsx`
- **Product Form**: `components/tenant/products/product-form.tsx`
- **Products API**: `app/api/tenant/products/route.ts`
- **Taxes API**: `app/api/tenant/taxes/route.ts`
- **Schema**: `prisma/schema-tenant.prisma`

---

## 💡 Tips

1. **Always check for undefined**: `item.selectedTaxes || []`
2. **Parse numbers carefully**: Use `parseFloat()` for calculations
3. **Keep taxRate updated**: Set it to sum of all taxes for compatibility
4. **Handle empty states**: Show helpful messages when no taxes available
5. **Test edge cases**: Zero taxes, 100% discount, etc.

---

## 📞 Need Help?

- Check `INVOICE_MULTIPLE_TAX_IMPLEMENTATION.md` for detailed explanation
- Check `INVOICE_TAX_UI_COMPARISON.md` for UI examples
- Review product form for similar tax implementation pattern
