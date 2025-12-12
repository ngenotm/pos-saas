# Tax Calculation Quick Reference

## 🎯 One-Minute Guide

### INCLUDE Tax (📦)
**Tax is already in the price - DON'T add to total**
```
Price $100 + 10% INCLUDE Tax = Total $100 ✅
```

### EXCLUDE Tax (➕)
**Tax is added on top - ADD to total**
```
Price $100 + 10% EXCLUDE Tax = Total $110 ✅
```

---

## 📊 Side-by-Side Comparison

### Scenario: $100 Product with 10% Tax

| Type | Subtotal | Tax Amount | Add to Total? | Final Total |
|------|----------|------------|---------------|-------------|
| **EXCLUDE** | $100 | $10 | ✅ YES | **$110** |
| **INCLUDE** | $100 | $10 | ❌ NO | **$100** |

---

## 🧮 Quick Calculation Formula

```typescript
// Separate taxes by type
excludeTaxes = taxes where type === 'EXCLUDE'
includeTaxes = taxes where type === 'INCLUDE'

// Calculate amounts
excludeAmount = (subtotal - discount) × (excludeRate / 100)
includeAmount = (subtotal - discount) × (includeRate / 100)

// Final total
total = subtotal + excludeAmount - discount
       ↑          ↑
       base       only EXCLUDE taxes added

// Tax reporting
reportedTax = excludeAmount + includeAmount
              ↑
              show both for transparency
```

---

## 💰 Real Examples

### Example 1: US Store (EXCLUDE)
```
Product: Gaming Console
Price: $299.99
Tax: 8.25% Sales Tax (EXCLUDE)

Calculation:
$299.99 × 0.0825 = $24.75
Total = $299.99 + $24.75 = $324.74 ✅
```

### Example 2: EU Store (INCLUDE)
```
Product: Gaming Console
Price: €299.99 (VAT included)
Tax: 20% VAT (INCLUDE)

Calculation:
€299.99 × 0.20 = €60.00 (for reporting)
Total = €299.99 ✅ (no addition)

Note: Pre-tax price was €250
```

### Example 3: Mixed (Both Types)
```
Product: Electronics
Price: $1000
Taxes:
  - State Tax: 6% EXCLUDE
  - Import Duty: 10% INCLUDE

Calculation:
EXCLUDE: $1000 × 0.06 = $60 (add to total)
INCLUDE: $1000 × 0.10 = $100 (reporting only)
Total = $1000 + $60 = $1060 ✅
Tax Report = $60 + $100 = $160
```

---

## 🎨 Visual Indicators

```
Badge Colors:
📦 INCLUDE → Blue badge  (tax is packed in)
➕ EXCLUDE → Gray badge  (tax is added on)

Hover Tooltips:
📦 → "Tax included in price"
➕ → "Tax added to price"
```

---

## ✅ Testing Checklist

- [ ] EXCLUDE tax increases total ✅
- [ ] INCLUDE tax doesn't increase total ✅
- [ ] Multiple EXCLUDE taxes sum correctly ✅
- [ ] Multiple INCLUDE taxes sum correctly ✅
- [ ] Mixed taxes calculate correctly ✅
- [ ] Badge colors match tax type ✅
- [ ] Discount applies before tax ✅
- [ ] Tax report shows all taxes ✅

---

## 🚨 Remember

1. **INCLUDE = Price stays the same** 📦
2. **EXCLUDE = Price goes up** ➕
3. **Always report both** for accounting 📊
4. **Badge color = Quick visual cue** 🎨

---

## 💡 When to Use Which

### Use INCLUDE for:
- VAT countries (Europe, Australia)
- Consumer pricing (B2C)
- Menu/shelf prices
- Fixed contracts

### Use EXCLUDE for:
- US Sales Tax
- B2B invoices
- Service charges
- Import duties

---

## 🔢 Code Snippet

```typescript
// Quick implementation
const calculateTotal = (item) => {
  const subtotal = item.quantity * item.unitPrice
  const afterDiscount = subtotal - item.discount
  
  const excludeTax = item.taxes
    .filter(t => t.type === 'EXCLUDE')
    .reduce((sum, t) => sum + (afterDiscount * t.amount / 100), 0)
  
  return subtotal + excludeTax - item.discount
  //     ↑         ↑
  //     base      only EXCLUDE taxes
}
```
