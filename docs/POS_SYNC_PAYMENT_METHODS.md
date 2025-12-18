# POS Sync API - Payment Methods Added

## Overview
Added `paymentMethods` to the `/api/pos/v1/sync/master` endpoint response. POS clients now receive all active payment methods configured in the system, including cash handling settings and rounding rules.

## Changes Made

### File: `app/api/pos/v1/sync/master/route.ts`

**Added Payment Methods Query:**
```typescript
const paymentMethods = await tenantDb.paymentMethod.findMany({
  where: { 
    updatedAt: { gt: dateFilter },
    isActive: true, // Only active payment methods
  },
});
```

**Updated Response:**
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
}, { headers: corsHeaders });
```

## Payment Method Data Structure

### Schema Fields

```typescript
interface PaymentMethod {
  id: string;                    // Unique identifier
  name: string;                  // e.g., "Cash", "Credit Card", "Debit Card"
  isCash: boolean;               // Is this a cash payment?
  isCashRounded: boolean;        // Should cash be rounded?
  cashRoundPrecision: number;    // Rounding precision (e.g., 0.05)
  cashRoundMethod: string;       // "nearest" | "up" | "down"
  isVoucher: boolean;            // Is this a voucher/gift card?
  isRounded: boolean;            // General rounding flag
  isActive: boolean;             // Is payment method active?
  createdAt: string;             // Creation timestamp
  updatedAt: string;             // Last update timestamp
}
```

### Example Response

```json
{
  "categories": [...],
  "products": [...],
  "variantTemplates": [...],
  "customers": [...],
  "inventory": [...],
  "paymentMethods": [
    {
      "id": "pm_cash",
      "name": "Cash",
      "isCash": true,
      "isCashRounded": true,
      "cashRoundPrecision": 0.05,
      "cashRoundMethod": "nearest",
      "isVoucher": false,
      "isRounded": true,
      "isActive": true,
      "createdAt": "2025-01-01T00:00:00Z",
      "updatedAt": "2025-12-18T10:00:00Z"
    },
    {
      "id": "pm_credit",
      "name": "Credit Card",
      "isCash": false,
      "isCashRounded": false,
      "cashRoundPrecision": 0.00,
      "cashRoundMethod": "nearest",
      "isVoucher": false,
      "isRounded": false,
      "isActive": true,
      "createdAt": "2025-01-01T00:00:00Z",
      "updatedAt": "2025-12-18T10:00:00Z"
    },
    {
      "id": "pm_debit",
      "name": "Debit Card",
      "isCash": false,
      "isCashRounded": false,
      "cashRoundPrecision": 0.00,
      "cashRoundMethod": "nearest",
      "isVoucher": false,
      "isRounded": false,
      "isActive": true,
      "createdAt": "2025-01-01T00:00:00Z",
      "updatedAt": "2025-12-18T10:00:00Z"
    },
    {
      "id": "pm_voucher",
      "name": "Gift Voucher",
      "isCash": false,
      "isCashRounded": false,
      "cashRoundPrecision": 0.00,
      "cashRoundMethod": "nearest",
      "isVoucher": true,
      "isRounded": false,
      "isActive": true,
      "createdAt": "2025-01-01T00:00:00Z",
      "updatedAt": "2025-12-18T10:00:00Z"
    }
  ],
  "employees": [...],
  "lastSync": "2025-12-18T12:00:00.000Z",
  "authMethod": "pos-api-key"
}
```

## Use Cases for POS

### 1. Display Payment Options
```typescript
function renderPaymentOptions(paymentMethods) {
  return paymentMethods
    .filter(pm => pm.isActive)
    .map(pm => ({
      id: pm.id,
      label: pm.name,
      type: pm.isCash ? 'cash' : pm.isVoucher ? 'voucher' : 'card'
    }));
}
```

### 2. Cash Rounding
```typescript
function applyCashRounding(amount, paymentMethod) {
  if (!paymentMethod.isCash || !paymentMethod.isCashRounded) {
    return amount;
  }

  const precision = paymentMethod.cashRoundPrecision;
  const method = paymentMethod.cashRoundMethod;

  switch (method) {
    case 'nearest':
      return Math.round(amount / precision) * precision;
    case 'up':
      return Math.ceil(amount / precision) * precision;
    case 'down':
      return Math.floor(amount / precision) * precision;
    default:
      return amount;
  }
}

// Example usage
const total = 12.47;
const cashMethod = paymentMethods.find(pm => pm.isCash);
const roundedTotal = applyCashRounding(total, cashMethod);
// Result: 12.45 (if precision is 0.05 and method is "nearest")
```

### 3. Payment Type Detection
```typescript
function getPaymentType(paymentMethod) {
  if (paymentMethod.isCash) return 'CASH';
  if (paymentMethod.isVoucher) return 'VOUCHER';
  return 'CARD';
}

function requiresCashDrawer(paymentMethod) {
  return paymentMethod.isCash;
}

function requiresChange(paymentMethod) {
  return paymentMethod.isCash;
}
```

### 4. Payment Validation
```typescript
function validatePayment(amount, paymentMethod, tendered) {
  // Check if payment method is active
  if (!paymentMethod.isActive) {
    return { valid: false, error: 'Payment method not available' };
  }

  // For cash payments, ensure tendered >= amount
  if (paymentMethod.isCash) {
    if (tendered < amount) {
      return { valid: false, error: 'Insufficient cash tendered' };
    }
    
    // Calculate change
    const change = tendered - amount;
    return { valid: true, change };
  }

  // For card/voucher payments, amount must match exactly
  return { valid: true, change: 0 };
}
```

### 5. Split Payment Support
```typescript
function processSplitPayment(total, payments) {
  let remaining = total;
  const processed = [];

  for (const payment of payments) {
    const method = paymentMethods.find(pm => pm.id === payment.methodId);
    
    if (method.isCash && method.isCashRounded) {
      payment.amount = applyCashRounding(payment.amount, method);
    }

    remaining -= payment.amount;
    processed.push({
      methodId: payment.methodId,
      methodName: method.name,
      amount: payment.amount,
      type: getPaymentType(method)
    });
  }

  return {
    valid: remaining <= 0.01, // Allow 1 cent rounding tolerance
    remaining,
    payments: processed
  };
}
```

## Cash Rounding Methods

### CashRoundMethod Enum Values

- **`nearest`** - Round to nearest multiple
  - 12.47 → 12.45 (precision 0.05)
  - 12.48 → 12.50 (precision 0.05)

- **`up`** - Always round up
  - 12.47 → 12.50 (precision 0.05)
  - 12.51 → 12.55 (precision 0.05)

- **`down`** - Always round down
  - 12.47 → 12.45 (precision 0.05)
  - 12.59 → 12.55 (precision 0.05)

### Common Precision Values

- **0.01** - No rounding (exact cents)
- **0.05** - Round to nearest nickel (5 cents)
- **0.10** - Round to nearest dime (10 cents)
- **0.25** - Round to nearest quarter (25 cents)
- **1.00** - Round to nearest dollar

## Sync Behavior

### Initial Sync (No lastSync)
Returns **all active payment methods**:
```
GET /api/pos/v1/sync/master?tenantId=xxx
```

### Incremental Sync (With lastSync)
Returns only payment methods **updated since lastSync**:
```
GET /api/pos/v1/sync/master?tenantId=xxx&lastSync=2025-12-18T10:00:00Z
```

### Filtering
- ✅ Only returns **active** payment methods (`isActive: true`)
- ✅ Respects `updatedAt` filter for incremental sync
- ✅ Includes all payment types (cash, card, voucher)

## POS Client Implementation

### TypeScript Interface
```typescript
enum CashRoundMethod {
  NEAREST = 'nearest',
  UP = 'up',
  DOWN = 'down'
}

interface PaymentMethod {
  id: string;
  name: string;
  isCash: boolean;
  isCashRounded: boolean;
  cashRoundPrecision: number;
  cashRoundMethod: CashRoundMethod;
  isVoucher: boolean;
  isRounded: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface SyncResponse {
  categories: Category[];
  products: Product[];
  variantTemplates: VariantTemplate[];
  customers: Customer[];
  inventory: Inventory[];
  paymentMethods: PaymentMethod[];  // NEW
  employees: Employee[];
  lastSync: string;
  authMethod: string;
}
```

### Local Storage/Database
```sql
-- SQLite schema for POS client
CREATE TABLE payment_methods (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  is_cash BOOLEAN DEFAULT 0,
  is_cash_rounded BOOLEAN DEFAULT 0,
  cash_round_precision REAL DEFAULT 0.0,
  cash_round_method TEXT DEFAULT 'nearest',
  is_voucher BOOLEAN DEFAULT 0,
  is_rounded BOOLEAN DEFAULT 0,
  is_active BOOLEAN DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  synced_at TEXT NOT NULL
);

-- Index for quick lookup
CREATE INDEX idx_payment_methods_active ON payment_methods(is_active);
CREATE INDEX idx_payment_methods_cash ON payment_methods(is_cash);
```

### Sync Logic
```typescript
async function syncPaymentMethods(data: SyncResponse) {
  const db = await getLocalDatabase();
  
  for (const method of data.paymentMethods) {
    await db.run(`
      INSERT OR REPLACE INTO payment_methods 
      (id, name, is_cash, is_cash_rounded, cash_round_precision, 
       cash_round_method, is_voucher, is_rounded, is_active, 
       created_at, updated_at, synced_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      method.id,
      method.name,
      method.isCash ? 1 : 0,
      method.isCashRounded ? 1 : 0,
      method.cashRoundPrecision,
      method.cashRoundMethod,
      method.isVoucher ? 1 : 0,
      method.isRounded ? 1 : 0,
      method.isActive ? 1 : 0,
      method.createdAt,
      method.updatedAt,
      new Date().toISOString()
    ]);
  }
  
  console.log(`Synced ${data.paymentMethods.length} payment methods`);
}
```

## Testing

### Test the Endpoint
```powershell
# Full sync
Invoke-RestMethod -Uri "http://localhost:3000/api/pos/v1/sync/master?tenantId=YOUR_TENANT_ID" -Headers @{"X-API-Key"="pos_YOUR_KEY"}

# Check payment methods in response
$response = Invoke-RestMethod -Uri "http://localhost:3000/api/pos/v1/sync/master?tenantId=YOUR_TENANT_ID" -Headers @{"X-API-Key"="pos_YOUR_KEY"}
$response.paymentMethods | Format-Table id, name, isCash, isActive
```

### Verify Response
```javascript
// Browser/Node.js test
const response = await fetch('/api/pos/v1/sync/master?tenantId=xxx', {
  headers: { 'X-API-Key': 'pos_xxx' }
});
const data = await response.json();

console.log('Payment Methods:', data.paymentMethods);
console.log('Count:', data.paymentMethods.length);
console.log('Active:', data.paymentMethods.filter(pm => pm.isActive).length);
console.log('Cash Methods:', data.paymentMethods.filter(pm => pm.isCash).length);
```

## Common Payment Method Configurations

### Cash
```json
{
  "name": "Cash",
  "isCash": true,
  "isCashRounded": true,
  "cashRoundPrecision": 0.05,
  "cashRoundMethod": "nearest",
  "isVoucher": false,
  "isActive": true
}
```

### Credit Card
```json
{
  "name": "Credit Card",
  "isCash": false,
  "isCashRounded": false,
  "cashRoundPrecision": 0.00,
  "cashRoundMethod": "nearest",
  "isVoucher": false,
  "isActive": true
}
```

### Gift Voucher
```json
{
  "name": "Gift Voucher",
  "isCash": false,
  "isCashRounded": false,
  "cashRoundPrecision": 0.00,
  "cashRoundMethod": "nearest",
  "isVoucher": true,
  "isActive": true
}
```

### Mobile Payment (e.g., Apple Pay)
```json
{
  "name": "Apple Pay",
  "isCash": false,
  "isCashRounded": false,
  "cashRoundPrecision": 0.00,
  "cashRoundMethod": "nearest",
  "isVoucher": false,
  "isActive": true
}
```

## Performance Impact

**Minimal** - Payment methods are typically:
- Small dataset (5-20 records)
- Rarely updated (only admin changes)
- Indexed on `updatedAt` and `isActive`
- No complex relations

## Breaking Changes

**None** - This is a backward-compatible addition.

## Related Documentation

- `/docs/POS_API_ENDPOINTS.md` - Complete POS API reference
- `/docs/POS_SYNC_COMBINATION_OPTIONS.md` - Variant combinations sync
- `/docs/POS_SYNC_EMPLOYEE_FILTER.md` - Employee sync filtering
- `/prisma/schema-tenant.prisma` - Full database schema

## Migration Notes

If you're already consuming this API:
1. Update your types to include `paymentMethods` field
2. Store payment methods in local POS database
3. Implement cash rounding logic
4. Update payment UI to show available methods
5. Handle voucher-type payments appropriately

## Changelog

### v1.2 (December 18, 2025)
- ✅ Added `paymentMethods` to sync response
- ✅ Filters to only active payment methods
- ✅ Includes cash rounding configuration
- ✅ Supports incremental sync with `lastSync`
- ✅ Backward compatible - no breaking changes
