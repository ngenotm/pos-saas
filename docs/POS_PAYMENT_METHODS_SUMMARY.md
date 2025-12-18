# POS Sync API - Payment Methods Update

## ✅ COMPLETED

Added `paymentMethods` to the sync/master endpoint.

## What Changed

**File:** `app/api/pos/v1/sync/master/route.ts`

### Query Added
```typescript
const paymentMethods = await tenantDb.paymentMethod.findMany({
  where: { 
    updatedAt: { gt: dateFilter },
    isActive: true,  // Only active payment methods
  },
});
```

### Response Updated
```typescript
return NextResponse.json({
  categories,
  products,
  variantTemplates,
  customers,
  inventory,
  paymentMethods,  // ✅ NEW
  employees,
  lastSync: new Date().toISOString(),
  authMethod,
});
```

## Payment Method Fields

```typescript
{
  id: string;                    // Unique ID
  name: string;                  // "Cash", "Credit Card", etc.
  isCash: boolean;               // Is this cash?
  isCashRounded: boolean;        // Should cash be rounded?
  cashRoundPrecision: number;    // 0.05 = nickel, 0.01 = cent
  cashRoundMethod: string;       // "nearest", "up", "down"
  isVoucher: boolean;            // Is this a voucher/gift card?
  isRounded: boolean;            // General rounding flag
  isActive: boolean;             // Active status
  createdAt: string;
  updatedAt: string;
}
```

## Example Response

```json
{
  "paymentMethods": [
    {
      "id": "pm_cash",
      "name": "Cash",
      "isCash": true,
      "isCashRounded": true,
      "cashRoundPrecision": 0.05,
      "cashRoundMethod": "nearest",
      "isVoucher": false,
      "isActive": true
    },
    {
      "id": "pm_credit",
      "name": "Credit Card",
      "isCash": false,
      "isCashRounded": false,
      "cashRoundPrecision": 0.00,
      "cashRoundMethod": "nearest",
      "isVoucher": false,
      "isActive": true
    },
    {
      "id": "pm_voucher",
      "name": "Gift Voucher",
      "isCash": false,
      "isCashRounded": false,
      "cashRoundPrecision": 0.00,
      "cashRoundMethod": "nearest",
      "isVoucher": true,
      "isActive": true
    }
  ]
}
```

## Use Cases

### 1. Display Payment Options
Show all available payment methods on POS checkout screen.

### 2. Cash Rounding
Apply proper rounding when customer pays with cash:
- `12.47` → `12.45` (nearest nickel)
- `12.48` → `12.50` (nearest nickel)

### 3. Payment Type Detection
Determine if cash drawer needs to be opened, change calculated, etc.

### 4. Split Payments
Support multiple payment methods in a single transaction.

## Cash Rounding Example

```typescript
function applyCashRounding(amount, paymentMethod) {
  if (!paymentMethod.isCash || !paymentMethod.isCashRounded) {
    return amount;
  }

  const precision = paymentMethod.cashRoundPrecision;
  
  switch (paymentMethod.cashRoundMethod) {
    case 'nearest':
      return Math.round(amount / precision) * precision;
    case 'up':
      return Math.ceil(amount / precision) * precision;
    case 'down':
      return Math.floor(amount / precision) * precision;
  }
}

// 12.47 with 0.05 precision, nearest → 12.45
// 12.48 with 0.05 precision, nearest → 12.50
```

## Testing

```powershell
# Test sync endpoint
$response = Invoke-RestMethod -Uri "http://localhost:3000/api/pos/v1/sync/master?tenantId=YOUR_ID" -Headers @{"X-API-Key"="pos_YOUR_KEY"}

# View payment methods
$response.paymentMethods | Format-Table name, isCash, isActive
```

## No Breaking Changes
- ✅ Backward compatible
- ✅ Existing POS clients continue to work
- ✅ New clients can use payment methods data

## Documentation
📄 Full details: `/docs/POS_SYNC_PAYMENT_METHODS.md`

## Summary
POS clients now receive complete payment method configuration including:
- Payment types (cash, card, voucher)
- Cash rounding settings
- Active/inactive status
- All configured payment options

Ready to use! 🎉
