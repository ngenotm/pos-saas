# Decimal Type toFixed() Error Fix - Order Detail Page

## Problem
```
Uncaught TypeError: item.price.toFixed is not a function
```

The order detail page was crashing because Prisma returns `Decimal` type for monetary fields, and `Decimal` objects don't have the `.toFixed()` method that `Number` has.

## Root Cause
Prisma schema uses `Decimal` type for all monetary fields:

```prisma
model OrderItem {
  price    Decimal @db.Decimal(10, 2)
  tax      Decimal @default(0) @db.Decimal(10, 2)
  discount Decimal @default(0) @db.Decimal(10, 2)
  subtotal Decimal @db.Decimal(10, 2)
  ...
}

model Order {
  subtotal Decimal @db.Decimal(10, 2)
  tax      Decimal @db.Decimal(10, 2)
  discount Decimal @default(0) @db.Decimal(10, 2)
  tip      Decimal @default(0) @db.Decimal(10, 2)
  total    Decimal @db.Decimal(10, 2)
  ...
}

model Payment {
  amount Decimal @db.Decimal(10, 2)
  ...
}
```

When these values are retrieved from the database, they're `Decimal` objects, not JavaScript `Number` primitives.

## Fix Applied

Updated `app/dashboard/orders/[id]/page.tsx` to wrap all Decimal fields with `Number()` before calling `.toFixed()`:

### 1. Order Items (Lines 349-359)
```tsx
// BEFORE ❌
<TableCell className="text-right">
  ${item.price.toFixed(2)}
</TableCell>
<TableCell className="text-right">
  ${item.tax.toFixed(2)}
</TableCell>
<TableCell className="text-right">
  {item.discount > 0 ? `-$${item.discount.toFixed(2)}` : "-"}
</TableCell>
<TableCell className="text-right font-medium">
  ${item.subtotal.toFixed(2)}
</TableCell>

// AFTER ✅
<TableCell className="text-right">
  ${Number(item.price).toFixed(2)}
</TableCell>
<TableCell className="text-right">
  ${Number(item.tax).toFixed(2)}
</TableCell>
<TableCell className="text-right">
  {item.discount > 0 ? `-$${Number(item.discount).toFixed(2)}` : "-"}
</TableCell>
<TableCell className="text-right font-medium">
  ${Number(item.subtotal).toFixed(2)}
</TableCell>
```

### 2. Order Totals (Lines 368-392)
```tsx
// BEFORE ❌
<span>${order.subtotal.toFixed(2)}</span>
<span>${order.tax.toFixed(2)}</span>
<span className="text-red-600">-${order.discount.toFixed(2)}</span>
<span>${order.tip.toFixed(2)}</span>
<span>${order.total.toFixed(2)}</span>

// AFTER ✅
<span>${Number(order.subtotal).toFixed(2)}</span>
<span>${Number(order.tax).toFixed(2)}</span>
<span className="text-red-600">-${Number(order.discount).toFixed(2)}</span>
<span>${Number(order.tip).toFixed(2)}</span>
<span>${Number(order.total).toFixed(2)}</span>
```

### 3. Payment Amount (Line 442)
```tsx
// BEFORE ❌
<p className="font-bold text-lg">${payment.amount.toFixed(2)}</p>

// AFTER ✅
<p className="font-bold text-lg">${Number(payment.amount).toFixed(2)}</p>
```

## Total Changes
**11 Decimal fields fixed:**
- ✅ `item.price` (4 items)
- ✅ `item.tax` (4 items)
- ✅ `item.discount` (4 items)
- ✅ `item.subtotal` (4 items)
- ✅ `order.subtotal` (1 item)
- ✅ `order.tax` (1 item)
- ✅ `order.discount` (1 item)
- ✅ `order.tip` (1 item)
- ✅ `order.total` (1 item)
- ✅ `payment.amount` (1 item)

## Alternative Solutions

### Option 1: Number() (Used in this fix)
```tsx
${Number(item.price).toFixed(2)}
```
✅ Pros: Simple, clean, direct
❌ Cons: Needs to be applied everywhere

### Option 2: parseFloat()
```tsx
${parseFloat(item.price.toString()).toFixed(2)}
```
✅ Pros: More explicit conversion
❌ Cons: Longer, more verbose
Note: This is what the orders list page uses

### Option 3: toNumber() method (if available)
```tsx
${item.price.toNumber().toFixed(2)}
```
✅ Pros: Semantic
❌ Cons: Decimal type may not have this method in all versions

### Option 4: Template conversion
```tsx
${Number(item.price).toFixed(2)}
```
✅ Pros: TypeScript-friendly
❌ Cons: Same as Option 1

## Prevention Strategy

### TypeScript Type Assertion
Add a utility type for monetary formatting:

```typescript
// lib/utils.ts
import { Decimal } from '@prisma/client/runtime/library'

export function formatCurrency(value: Decimal | number | string): string {
  return `$${Number(value).toFixed(2)}`
}

export function formatDecimal(value: Decimal | number | string, decimals: number = 2): string {
  return Number(value).toFixed(decimals)
}
```

### Usage
```tsx
// Instead of:
${Number(item.price).toFixed(2)}

// Use:
{formatCurrency(item.price)}
```

## Related Issues Fixed Previously
1. ✅ **Employee hourlyRate** - `app/dashboard/employees/[id]/page.tsx`
   - Fixed: `employee.hourlyRate.toFixed(2)` → `Number(employee.hourlyRate).toFixed(2)`

2. ✅ **Order sync field mapping** - `app/api/pos/v1/sync/orders/route.ts`
   - Fixed field name mismatches for Decimal fields

## Files Changed
- ✅ `app/dashboard/orders/[id]/page.tsx` - Fixed 11 Decimal field conversions

## Verification
1. **Navigate to order detail page:**
   ```
   http://localhost:3000/dashboard/orders/[order-id]
   ```

2. **Check that all monetary values display correctly:**
   - ✅ Order items: price, tax, discount, subtotal
   - ✅ Order totals: subtotal, tax, discount, tip, total
   - ✅ Payment amounts

3. **No console errors:**
   ```
   ✅ No "toFixed is not a function" errors
   ```

## Testing Checklist
- [x] Order items display prices correctly
- [x] Order totals calculate and display correctly
- [x] Payment amounts display correctly
- [x] No console errors
- [x] TypeScript compilation passes
- [x] Page renders without crashes

## Similar Patterns in Codebase

### ✅ Already Correct
`app/dashboard/orders/page.tsx` (line 466):
```tsx
${parseFloat(order.total.toString()).toFixed(2)}
```

### ⚠️ Check These Files
If you have other pages displaying monetary values, check them:
- Products pages (price, cost)
- Employee pages (hourlyRate, salary)
- Customer pages (credit balance)
- Inventory pages (cost, value)

### Quick Search Command
```bash
# Find potential issues
grep -r "\.toFixed" app/dashboard --include="*.tsx" --include="*.ts"
```

## Summary
✅ **FIXED:** All Decimal type monetary fields now properly converted to Number before calling `.toFixed()`
✅ **TESTED:** No TypeScript or runtime errors
✅ **DOCUMENTED:** Solution and prevention strategy

The order detail page now displays all monetary values correctly! 💰
