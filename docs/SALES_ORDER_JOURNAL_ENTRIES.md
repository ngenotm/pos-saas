# Sales Order Journal Entries - Accounts Receivable

## Overview
Automatically creates journal entries for accounts receivable when a sales order is confirmed, following the same pattern as purchase order goods receipt journal entries.

## Implementation

### 1. Helper Function Added
**File:** `lib/journal-entry-helpers.ts`

**Function:** `createSalesOrderEntry()`

**Purpose:** Creates journal entry when sales order is confirmed

**Accounting Entry:**
```
DR Accounts Receivable    (total amount)
  CR Revenue Account       (subtotal)
  CR Output Tax Account    (tax amount)
```

### 2. API Integration
**File:** `app/api/tenant/sales-orders/[id]/route.ts`

**Trigger:** When `status` is updated to `CONFIRMED`

**Process:**
1. Detect status change to CONFIRMED
2. Get employee ID from session
3. Call `createSalesOrderEntry()`
4. Log success or warning
5. Return journal entry info in response

## Accounting Logic

### When Sales Order is Confirmed

**Example:** Sales Order for $1,000 + $80 tax = $1,080 total

| Account | Debit | Credit | Type |
|---------|-------|--------|------|
| Accounts Receivable | $1,080 | - | Asset |
| Revenue | - | $1,000 | Revenue |
| Output Tax (VAT) | - | $80 | Liability |

**Explanation:**
- **Accounts Receivable increases** (customer owes us money)
- **Revenue increases** (we made a sale)
- **Output Tax increases** (we owe tax to government)

### Account Mappings Required

In the account mappings configuration, these must be set:

```json
{
  "sales": {
    "accountsReceivableAccountId": "acc_xxx",  // Asset account
    "revenueAccountId": "acc_yyy",              // Revenue account
    "outputTaxAccountId": "acc_zzz"             // Liability account
  }
}
```

## Comparison with Purchase Orders

| Aspect | Purchase Order (Goods Receipt) | Sales Order (Confirmation) |
|--------|-------------------------------|---------------------------|
| **Trigger** | Status → RECEIVED | Status → CONFIRMED |
| **DR Account** | Inventory Asset | Accounts Receivable |
| **CR Accounts** | Accounts Payable | Revenue + Output Tax |
| **Reference** | PO-{number} | SO-{number} |
| **Description** | "Goods received from PO..." | "Sales order confirmed..." |
| **Tax Type** | Input Tax (VAT paid) | Output Tax (VAT collected) |

## Journal Entry Details

### Entry Fields
- **Entry Number**: Auto-generated (JE-00001, JE-00002, etc.)
- **Date**: Sales order date
- **Description**: "Sales order confirmed - SO-{number}"
- **Reference**: "SO-{number}"
- **Status**: POSTED (immediately posted)
- **Created By**: Employee ID from session
- **Approved By**: Same employee (auto-approved)

### Line Items
1. **Line 1 - DR Accounts Receivable**
   - Account: From sales mappings
   - Description: "Amount receivable from customer - SO {number}"
   - Debit: Total amount (subtotal + tax)
   
2. **Line 2 - CR Revenue**
   - Account: From sales mappings
   - Description: "Sales revenue - SO {number}"
   - Credit: Subtotal amount
   
3. **Line 3 - CR Output Tax**
   - Account: From sales mappings
   - Description: "Output tax - SO {number}"
   - Credit: Tax amount

## Error Handling

### Graceful Degradation
- Journal entry creation does NOT block sales order update
- If journal entry fails, sales order is still confirmed
- Error logged but process continues

### Common Scenarios

#### 1. Account Mappings Not Configured
```
⚠️ Sales account mappings not configured
→ Sales order confirmed successfully
→ No journal entry created
→ Warning logged
```

#### 2. Journal Entry Already Exists
```
⚠️ Journal entry already exists for SO-2024-001
→ Sales order remains confirmed
→ No duplicate entry created
→ Warning logged
```

#### 3. Sales Order Still Draft
```
⚠️ Sales order not confirmed
→ No journal entry created
→ Must be CONFIRMED or later status
```

### Response Format

**Success with Journal Entry:**
```json
{
  "salesOrder": { ... },
  "journalEntry": {
    "success": true,
    "entryId": "je_xxx",
    "message": "Journal entry created successfully"
  }
}
```

**Success without Journal Entry:**
```json
{
  "salesOrder": { ... },
  "journalEntry": {
    "success": false,
    "message": "Account mappings not configured"
  }
}
```

**Success (No Status Change):**
```json
{
  "salesOrder": { ... },
  "journalEntry": null
}
```

## Status Flow

```
DRAFT → CONFIRMED [Journal Entry Created Here]
         ↓
      PROCESSING
         ↓
   PARTIALLY_DELIVERED
         ↓
      DELIVERED
         ↓
      INVOICED
         ↓
      CLOSED
```

**Note:** Journal entry only created once when moving from DRAFT to CONFIRMED

## Validation Rules

### Journal Entry Will Be Created If:
- ✅ Status changed TO `CONFIRMED`
- ✅ Previous status was NOT `CONFIRMED`
- ✅ Account mappings configured
- ✅ No existing journal entry for this SO
- ✅ Employee found for current user

### Journal Entry Will NOT Be Created If:
- ❌ Status not changed
- ❌ Already confirmed (no status change)
- ❌ Account mappings not configured
- ❌ Journal entry already exists
- ❌ Error in processing (logged, doesn't fail SO)

## Account Balance Updates

When journal entry is posted, account balances are automatically updated:

```typescript
// For Asset accounts (Accounts Receivable)
balance += debit - credit

// For Revenue accounts
balance += credit - debit

// For Liability accounts (Output Tax)
balance += credit - debit
```

## Use Cases

### Use Case 1: Standard Sales Flow
```
1. Create SO in DRAFT
2. Edit/review SO
3. Change status to CONFIRMED
   → Journal entry created
   → AR increases
   → Revenue recorded
4. Deliver items
5. Create invoice
6. Receive payment
```

### Use Case 2: Immediate Confirmation
```
1. Create SO directly as CONFIRMED
   → Journal entry created immediately
2. Process order
```

### Use Case 3: Draft Saved for Later
```
1. Create SO in DRAFT
2. Save without confirming
   → No journal entry yet
3. Later: Confirm SO
   → Journal entry created
```

## Financial Impact

### Balance Sheet
```
Assets:
  Accounts Receivable +$1,080  ↑ (customer owes us)

Liabilities:
  Output Tax Payable +$80      ↑ (we owe tax authority)
```

### Income Statement
```
Revenue:
  Sales Revenue +$1,000        ↑ (revenue recognized)
```

### Net Effect
- Net Assets increase by $1,000 (AR $1,080 - Tax $80)
- Equity increases by $1,000 (via Revenue)
- Accounting equation balanced ✓

## Configuration Setup

### Step 1: Configure Account Mappings
Navigate to: Settings → Account Mappings

### Step 2: Set Sales Accounts
```
Sales Mappings:
  - Accounts Receivable: [Select AR Account]
  - Revenue: [Select Revenue Account]
  - Output Tax: [Select Tax Payable Account]
```

### Step 3: Test
1. Create a sales order
2. Confirm it
3. Check journal entries
4. Verify account balances

## Monitoring & Debugging

### Check Journal Entries
```sql
SELECT * FROM journal_entries 
WHERE reference LIKE 'SO-%' 
ORDER BY created_at DESC;
```

### Check Account Balances
```sql
SELECT 
  a.code,
  a.name,
  a.type,
  a.balance
FROM accounts a
JOIN account_mappings am ON (
  a.id = am.sales_mappings->>'accountsReceivableAccountId'
  OR a.id = am.sales_mappings->>'revenueAccountId'
  OR a.id = am.sales_mappings->>'outputTaxAccountId'
);
```

### Console Logs
```
🔍 createSalesOrderEntry started
✅ Sales account mappings configured
✅ Sales order found: SO-2024-001
💰 Amounts: { subtotal: 1000, taxAmount: 80, total: 1080 }
🔢 Entry number: JE-00042
💾 Creating journal entry...
✅ Journal entry created
💰 Updating account balances...
✅ Account balances updated
✅ Created journal entry JE-00042 for SO SO-2024-001
```

## Best Practices

### 1. Configure Mappings First
Set up account mappings before confirming sales orders

### 2. Review Journal Entries
Periodically review auto-created journal entries for accuracy

### 3. Monitor Failed Entries
Check logs for warnings about failed journal entry creation

### 4. Reconcile Regularly
Reconcile AR account with outstanding sales orders

### 5. Audit Trail
Journal entries provide audit trail for all confirmed sales orders

## Troubleshooting

### Problem: No Journal Entry Created
**Solutions:**
1. Check account mappings configured
2. Verify status changed to CONFIRMED
3. Check console logs for errors
4. Ensure employee exists for user

### Problem: Duplicate Entry Error
**Solution:** Entry already exists (check reference)

### Problem: Balance Not Updated
**Solution:** Check account balance update logic

### Problem: Wrong Amounts
**Solution:** Verify SO subtotal and tax calculations

## Future Enhancements

Consider adding:
1. **Reversal on Cancellation**: Create reversing entry if SO cancelled
2. **Adjustment Entries**: Handle SO modifications after confirmation
3. **Partial Recognition**: Revenue recognition based on delivery
4. **Multi-currency**: Support for foreign currency sales
5. **Approval Workflow**: Require approval before posting entry

## Related Documentation

- Purchase Order Journal Entries
- Account Mapping Architecture
- Journal Entry System
- Revenue Recognition Policies

## Summary

The sales order journal entry feature:
- ✅ Automatically creates AR journal entries on confirmation
- ✅ Follows double-entry accounting principles
- ✅ Matches purchase order pattern for consistency
- ✅ Gracefully handles errors without blocking SO updates
- ✅ Provides complete audit trail
- ✅ Updates account balances automatically
- ✅ Requires account mappings configuration
- ✅ Creates entries only once per SO
- ✅ Logs all actions for debugging
- ✅ Maintains data integrity

This completes the accounts receivable tracking for the sales order lifecycle!
