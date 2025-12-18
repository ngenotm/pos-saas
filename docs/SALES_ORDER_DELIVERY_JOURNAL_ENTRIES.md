# Sales Order Delivery - Journal Entries Implementation

## Overview
Added automatic journal entry creation for sales order deliveries to recognize Cost of Goods Sold (COGS) when inventory is delivered to customers. This completes the sales cycle accounting by recording the expense side of the transaction.

## Accounting Logic

### When Goods Are Delivered
When items from a sales order are delivered to customers, the inventory leaves the warehouse and becomes an expense:

```
DR Cost of Goods Sold (COGS)      $800 (expense)
  CR Inventory Asset Account        $800 (asset reduction)
```

This journal entry:
- **Recognizes the expense** of goods that were sold
- **Reduces inventory asset** to reflect goods leaving the warehouse
- **Matches costs to revenues** (matching principle)
- **Completes the sales cycle** accounting

## Full Sales Cycle Accounting

### 1. Sales Order Confirmed
When sales order status changes to CONFIRMED:
```
DR Accounts Receivable    $1,080 (asset)
  CR Revenue                $1,000 (income)
  CR Output Tax               $80 (liability)
```
**Function:** `createSalesOrderEntry()`
**Trigger:** Status changes to CONFIRMED
**Document:** `SALES_ORDER_AR_IMPLEMENTATION.md`

### 2. Goods Delivered
When goods are physically delivered (NEW):
```
DR Cost of Goods Sold     $800 (expense)
  CR Inventory Asset       $800 (asset reduction)
```
**Function:** `createSalesOrderDeliveryEntry()`
**Trigger:** Status changes to DELIVERED or PARTIALLY_DELIVERED
**Document:** This document

### 3. Invoice Created
Links the SO to an invoice for payment tracking.
**No additional journal entry** (AR already recorded at confirmation).

### 4. Payment Received
When customer pays the invoice:
```
DR Cash/Bank Account      $1,080 (asset)
  CR Accounts Receivable   $1,080 (asset reduction)
```
**Function:** `createInvoicePaymentEntry()` (future)
**Trigger:** Invoice payment recorded

## Implementation Details

### File: `lib/journal-entry-helpers.ts`

#### Function: `createSalesOrderDeliveryEntry()`

**Parameters:**
- `tenantDb` - Tenant database client
- `tenantId` - Tenant ID
- `soId` - Sales Order ID
- `employeeId` - Employee creating the entry
- `mappings` - Optional account mappings (auto-loaded if not provided)

**Returns:**
```typescript
{
  success: boolean
  entryId?: string  // Journal entry ID if successful
  error?: string    // Error message if failed
}
```

**Process:**
1. Load or validate account mappings
2. Check inventory mappings configured (COGS + Inventory Asset accounts)
3. Load sales order with items and products
4. Validate SO status (DELIVERED, PARTIALLY_DELIVERED, or PROCESSING)
5. Check for duplicate journal entries
6. Calculate total COGS based on product costs and delivered quantities
7. Generate journal entry number
8. Create journal entry with DR COGS / CR Inventory
9. Update account balances
10. Return success with entry ID

**Cost Calculation:**
```typescript
For each delivered item:
  costPerUnit = product.cost || item.unitPrice
  itemCOGS = costPerUnit × deliveredQty
  totalCOGS += itemCOGS
```

**Note:** Currently uses product cost if available, otherwise unit price. In production, you may want to implement:
- FIFO (First In, First Out)
- LIFO (Last In, First Out)
- Weighted Average Costing

### File: `app/api/tenant/sales-orders/[id]/deliver/route.ts`

**Integration Point:**
After sales order status update, when status is DELIVERED or PARTIALLY_DELIVERED:

```typescript
// Create journal entry for delivery (COGS recognition)
let journalEntryInfo = null
if (newStatus === 'DELIVERED' || newStatus === 'PARTIALLY_DELIVERED') {
  try {
    const employee = await tenantDb.employee.findFirst({
      where: { userId: session.user.id }
    })

    if (employee) {
      const journalResult = await createSalesOrderDeliveryEntry(
        tenantDb,
        tenantId,
        params.id,
        employee.id
      )

      if (journalResult.success) {
        journalEntryInfo = {
          success: true,
          entryId: journalResult.entryId,
          message: 'Journal entry created successfully'
        }
      } else {
        // Log warning but don't fail the delivery
        journalEntryInfo = {
          success: false,
          message: journalResult.error
        }
      }
    }
  } catch (error) {
    // Don't fail delivery if journal entry fails
    journalEntryInfo = {
      success: false,
      message: error.message
    }
  }
}
```

**Graceful Error Handling:**
- Journal entry errors do NOT block the delivery operation
- Warnings logged to console
- Error info returned in response for visibility
- Business process continues even if accounting fails

## Configuration Required

### Account Mappings
Users must configure inventory mappings in Settings → Account Mappings:

```json
{
  "inventoryMappings": {
    "inventoryAssetAccountId": "acc_inv_001",  // Asset account
    "cogsAccountId": "acc_cogs_001",           // Expense account
    "adjustmentAccountId": "acc_adj_001"       // Optional
  }
}
```

### Chart of Accounts Setup

#### Required Accounts:

1. **Inventory Asset Account** (Asset)
   - Type: Current Asset
   - Normal Balance: Debit
   - Example: "1200 - Inventory"

2. **Cost of Goods Sold Account** (Expense)
   - Type: Cost of Goods Sold / Operating Expense
   - Normal Balance: Debit
   - Example: "5000 - Cost of Goods Sold"

## Example Scenario

### Sales Order: SO-2024-001
- **Customer:** John Doe
- **Order Date:** Dec 1, 2024
- **Total:** $1,080 ($1,000 + $80 tax)

### Product Details:
| Product | Quantity | Unit Price | Unit Cost | Total Cost |
|---------|----------|------------|-----------|------------|
| Widget A | 10 | $50 | $30 | $300 |
| Widget B | 20 | $25 | $15 | $300 |
| Widget C | 5 | $40 | $40 | $200 |
| **Total** | 35 | - | - | **$800** |

---

### Step 1: Sales Order Confirmed (Dec 1)
**Status:** DRAFT → CONFIRMED

**Journal Entry JE-00050:**
```
Date: Dec 1, 2024
Reference: SO-2024-001

DR Accounts Receivable    $1,080
  CR Revenue                $1,000
  CR Output Tax               $80
```

**Impact:**
- Assets (AR): +$1,080
- Revenue: +$1,000
- Liabilities (Tax): +$80

---

### Step 2: Goods Delivered (Dec 5)
**Status:** CONFIRMED → DELIVERED

**Inventory Transactions Created:**
- Widget A: OUT 10 units
- Widget B: OUT 20 units
- Widget C: OUT 5 units

**Journal Entry JE-00051:**
```
Date: Dec 5, 2024
Reference: SO-DELIVERY-SO-2024-001

DR Cost of Goods Sold     $800
  CR Inventory Asset       $800
```

**Impact:**
- COGS (Expense): +$800
- Inventory (Asset): -$800

---

### Step 3: Create Invoice (Dec 5)
**Action:** Link invoice to sales order
**No new journal entry** (AR already recorded)

---

### Step 4: Customer Pays (Dec 10)
**Future:** Invoice payment journal entry
```
DR Cash/Bank              $1,080
  CR Accounts Receivable   $1,080
```

---

## Financial Statement Impact

### Income Statement (P&L)
```
Revenue
  Sales Revenue                    $1,000
Cost of Goods Sold
  COGS                              ($800)
                                   -------
Gross Profit                         $200
Gross Margin: 20%
```

### Balance Sheet (After Delivery)
```
Assets:
  Accounts Receivable              $1,080
  Inventory                         ($800)
  
Liabilities:
  Output Tax Payable                  $80
```

## Validation Rules

### Journal Entry Created When:
✅ Status changes to DELIVERED or PARTIALLY_DELIVERED
✅ Inventory mappings configured (COGS + Inventory Asset)
✅ Items have delivered quantities > 0
✅ Products have cost information
✅ No duplicate entry exists
✅ Employee found in session

### Journal Entry NOT Created When:
❌ Status is DRAFT, CONFIRMED, CANCELLED, etc.
❌ Account mappings not configured
❌ No items delivered yet
❌ COGS calculation results in zero or negative
❌ Duplicate entry already exists

## Console Output Example

```
🔍 createSalesOrderDeliveryEntry started
Parameters: { tenantId: 't_123', soId: 'so_456', employeeId: 'emp_789' }
📂 Loading account mappings...
Account mappings loaded: Yes
✅ Inventory account mappings configured:
  - COGS Account: acc_cogs_001
  - Inventory Asset Account: acc_inv_001
📄 Loading sales order...
✅ Sales order found: SO-2024-001
  Item: Widget A
    Delivered: 10, Cost/Unit: 30, COGS: 300
  Item: Widget B
    Delivered: 20, Cost/Unit: 15, COGS: 300
  Item: Widget C
    Delivered: 5, Cost/Unit: 40, COGS: 200
💰 Total COGS: 800
🔢 Generating entry number...
✅ Entry number: JE-00051
💾 Creating journal entry...
✅ Journal entry created: je_xyz
💰 Updating account balances...
✅ Account balances updated
✅ Created journal entry JE-00051 for SO SO-2024-001 delivery
```

## Comparison: Purchase vs Sales

| Aspect | Purchase Order Receipt | Sales Order Delivery |
|--------|------------------------|----------------------|
| **Event** | Goods Received | Goods Delivered |
| **Status** | RECEIVED | DELIVERED |
| **Direction** | IN (buying) | OUT (selling) |
| **DR Account** | Inventory Asset | Cost of Goods Sold |
| **CR Account** | Accounts Payable | Inventory Asset |
| **Account Type** | Asset ↑, Liability ↑ | Expense ↑, Asset ↓ |
| **Purpose** | Record inventory acquisition | Recognize COGS |
| **Reference** | PO-{number} | SO-DELIVERY-{number} |
| **Trigger File** | receive/route.ts | deliver/route.ts |
| **Helper Function** | createGoodsReceiptEntry() | createSalesOrderDeliveryEntry() |

## API Response

### Success Response:
```json
{
  "message": "Items delivered successfully",
  "salesOrder": {
    "id": "so_xxx",
    "soNumber": "SO-2024-001",
    "status": "DELIVERED",
    // ... other fields
  },
  "journalEntry": {
    "success": true,
    "entryId": "je_xxx",
    "message": "Journal entry created successfully"
  }
}
```

### Warning Response (No Mappings):
```json
{
  "message": "Items delivered successfully",
  "salesOrder": { /* ... */ },
  "journalEntry": {
    "success": false,
    "message": "COGS or Inventory Asset account not configured"
  }
}
```

### No Journal Entry (Partial Delivery, First Time):
```json
{
  "message": "Items delivered successfully",
  "salesOrder": {
    "status": "PARTIALLY_DELIVERED"
    // ...
  },
  "journalEntry": {
    "success": true,
    "entryId": "je_xxx",
    "message": "Journal entry created successfully"
  }
}
```

## Testing Checklist

- [ ] Delivery creates COGS journal entry ✓
- [ ] COGS calculated correctly from product costs ✓
- [ ] Inventory asset account debited correctly ✓
- [ ] Account balances updated ✓
- [ ] Entry number auto-generated ✓
- [ ] Duplicate entry prevention works ✓
- [ ] Graceful failure without account mappings ✓
- [ ] Partial deliveries create journal entries ✓
- [ ] Multiple deliveries don't create duplicates ✓
- [ ] Console logging shows detailed progress ✓
- [ ] Employee ID retrieved from session ✓
- [ ] Journal entry appears in journal list ✓
- [ ] Reference links back to sales order ✓
- [ ] Financial statements updated correctly ✓

## Benefits

### 1. **Accurate Cost Recognition** 💰
- COGS recorded when goods actually delivered
- Matches expense to revenue (matching principle)
- Real-time gross profit tracking

### 2. **Automated Accounting** ⚡
- No manual journal entries needed
- Reduces accounting errors
- Saves time

### 3. **Complete Sales Cycle** 🔄
- Confirmation: Record AR and Revenue
- Delivery: Record COGS and reduce Inventory
- Payment: Record Cash and reduce AR
- Full transaction lifecycle tracked

### 4. **Inventory Accuracy** 📦
- Inventory value reduced when goods leave
- Balance sheet reflects actual inventory
- COGS matches physical inventory movement

### 5. **Financial Visibility** 📊
- Real-time gross margin calculation
- Accurate profit & loss statements
- Instant financial reporting

### 6. **Audit Trail** 🔍
- Every delivery has journal entry
- Reference links to sales order
- Complete transaction history

### 7. **Flexible Implementation** 🛠️
- Works with or without mappings
- Graceful error handling
- Non-blocking operations

## Future Enhancements

### 1. Advanced Costing Methods
- [ ] FIFO (First In, First Out) costing
- [ ] LIFO (Last In, First Out) costing
- [ ] Weighted Average costing
- [ ] Specific Identification

### 2. Landed Cost Allocation
- [ ] Include freight in COGS
- [ ] Allocate customs duties
- [ ] Include other landed costs

### 3. Standard Costing
- [ ] Set standard costs per product
- [ ] Calculate variances
- [ ] Variance analysis reports

### 4. Batch/Lot Tracking
- [ ] Track COGS by batch
- [ ] Batch cost reconciliation
- [ ] Expiry date costing

### 5. Multi-Currency
- [ ] Handle foreign currency costs
- [ ] Exchange rate differences
- [ ] Currency gain/loss tracking

## Related Features

- ✅ Sales Order Confirmation Journal Entries
- ✅ Purchase Order Goods Receipt Journal Entries
- ✅ Bill Payment Journal Entries
- ✅ Inventory Transaction System
- ✅ Account Mapping Configuration
- 🔜 Invoice Payment Journal Entries
- 🔜 Sales Return COGS Reversal
- 🔜 Inventory Adjustment Journal Entries

## Notes

### Why Trigger on DELIVERED or PARTIALLY_DELIVERED?
- COGS should be recognized when goods physically leave the warehouse
- Partial deliveries still incur costs that should be recorded
- Matches the revenue recognition from confirmation

### Why Not Trigger on INVOICED?
- Invoice is just a billing document
- COGS relates to physical goods movement, not billing
- Customer may be invoiced before or after delivery

### Cost Calculation Method
Current implementation uses:
1. `product.cost` if available (recommended)
2. Falls back to `item.unitPrice` if no cost set

**Recommendation:** Always set product costs for accurate COGS tracking.

## Troubleshooting

### Issue: No journal entry created
**Check:**
- [ ] Inventory mappings configured?
- [ ] Products have cost values?
- [ ] Items were actually delivered (deliveredQty > 0)?
- [ ] Status is DELIVERED or PARTIALLY_DELIVERED?

### Issue: Incorrect COGS amount
**Check:**
- [ ] Product costs set correctly
- [ ] Delivered quantities accurate
- [ ] No calculation errors in logs

### Issue: Duplicate entry error
**Cause:** Journal entry already exists for this delivery
**Solution:** Check existing journal entries for this SO

---

**Implementation Date:** December 8, 2025
**Status:** ✅ Complete
**Pattern:** Matches purchase order goods receipt pattern
**Integration:** Seamless with existing journal entry system
