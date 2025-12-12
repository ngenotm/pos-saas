# Journal Entry Auto-Creation - Quick Reference

## 📋 What It Does

Automatically creates accounting journal entries when purchase orders are fully received.

## 🔄 Process Flow

```
Receive PO Items → Update Inventory → Check Status → Create Journal Entry (if RECEIVED)
```

## 📊 Journal Entry Structure

When PO is **RECEIVED**:

```
DR  Inventory Asset     $1,500  (goods cost)
DR  Input Tax           $150    (VAT/tax)
    CR  Accounts Payable     $1,650  (total due)
```

## ⚙️ Configuration Required

Before journal entries are created:

1. **Account Mappings** must be configured:
   - Go to: `/dashboard/accounting/account-mapping`
   - Tab: **Purchase Orders**
   - Set: Inventory Asset Account (e.g., 1300)
   - Set: Accounts Payable Account (e.g., 2000)
   - Set: Input Tax Account (e.g., 1000)

2. **Chart of Accounts** must have accounts:
   - Inventory Asset (typically 1300)
   - Accounts Payable (typically 2000)
   - Input Tax/VAT (typically 1000)

## ✅ When Journal Entry Is Created

- ✅ PO status changes to **RECEIVED** (all items received)
- ✅ Account mappings are configured
- ✅ Employee record exists for user

## ❌ When Journal Entry Is NOT Created

- ❌ Status is **PARTIALLY_RECEIVED** (some items pending)
- ❌ Account mappings not configured (warning logged)
- ❌ Journal entry already exists (prevents duplicates)

## 🔍 Verify Journal Entry Created

### Check in Database
```sql
-- Find journal entry for PO
SELECT * FROM journal_entries 
WHERE reference = 'PO-PO-2024-001';

-- View journal entry lines
SELECT 
  jel.line_number,
  a.code,
  a.name,
  jel.debit,
  jel.credit
FROM journal_entry_lines jel
JOIN journal_entries je ON jel.journal_entry_id = je.id
JOIN accounts a ON jel.account_id = a.id
WHERE je.reference = 'PO-PO-2024-001'
ORDER BY jel.line_number;
```

### Check API Response
```json
{
  "purchaseOrder": { /* ... */ },
  "message": "Items received successfully. Status: RECEIVED",
  "journalEntry": {
    "success": true,
    "entryId": "cm1abc123xyz",
    "message": "Journal entry created successfully"
  }
}
```

## 🚨 Troubleshooting

### No Journal Entry Created

**Check 1**: Account mappings configured?
```sql
SELECT * FROM account_mappings WHERE tenant_id = '[TENANT_ID]';
```

**Check 2**: PO fully received?
```sql
SELECT status FROM purchase_orders WHERE id = '[PO_ID]';
-- Must be 'RECEIVED', not 'PARTIALLY_RECEIVED'
```

**Check 3**: Employee exists?
```sql
SELECT * FROM employees WHERE user_id = '[USER_ID]';
```

**Check 4**: Duplicate entry?
```sql
SELECT * FROM journal_entries WHERE reference = 'PO-[PO-NUMBER]';
```

## 📝 Console Logs

### Success
```
✅ Created journal entry JE-00123 for PO PO-2024-045
```

### Warning (Mappings Not Configured)
```
⚠️ Journal entry creation skipped for PO PO-2024-045: Account mappings not configured
```

### Warning (Already Exists)
```
⚠️ Journal entry already exists for PO PO-2024-045
```

### Warning (Not Fully Received)
```
⚠️ Purchase order PO-2024-045 is not in RECEIVED status. Skipping journal entry.
```

## 🛠️ Key Files

| File | Purpose |
|------|---------|
| `lib/journal-entry-helpers.ts` | Helper functions for journal entry creation |
| `app/api/tenant/purchase-orders/[id]/receive/route.ts` | PO receive API with journal entry integration |

## 🔑 Key Functions

### `createGoodsReceiptEntry(tenantDb, tenantId, poId, employeeId)`

Creates journal entry for PO receipt.

**Returns:**
```typescript
{
  success: boolean
  entryId?: string
  error?: string
}
```

**Example Usage:**
```typescript
const result = await createGoodsReceiptEntry(
  tenantDb,
  'tenant123',
  'po456',
  'employee789'
)

if (result.success) {
  console.log('Journal entry created:', result.entryId)
} else {
  console.warn('Could not create entry:', result.error)
}
```

## 🎯 Entry Number Format

Journal entries are numbered sequentially:
- `JE-00001`
- `JE-00002`
- `JE-00003`
- ...

## 🔗 Reference Format

Journal entries link to source documents via `reference` field:
- `PO-PO-2024-001` (Purchase Order)
- `BILL-PAY-BILL-2024-001` (Bill Payment - future)
- `SALE-SALE-2024-001` (Sales - future)

## 📦 Account Balance Updates

Accounts are updated based on type:

| Account Type | Increases on | Decreases on |
|-------------|-------------|--------------|
| ASSET | DEBIT | CREDIT |
| EXPENSE | DEBIT | CREDIT |
| LIABILITY | CREDIT | DEBIT |
| EQUITY | CREDIT | DEBIT |
| REVENUE | CREDIT | DEBIT |

### Example for PO Receipt:
- **Inventory Asset** (ASSET): Increases by subtotal (DEBIT)
- **Input Tax** (ASSET): Increases by tax (DEBIT)
- **Accounts Payable** (LIABILITY): Increases by total (CREDIT)

## 🚀 Testing Steps

### Quick Test
1. Configure account mappings (Purchase Orders tab)
2. Create a purchase order with 1-2 items
3. Receive all items at once
4. Check PO status = `RECEIVED`
5. Query database: `SELECT * FROM journal_entries WHERE reference = 'PO-[PO-NUMBER]'`
6. Verify 3 journal entry lines exist
7. Check account balances updated

### Test Partial Receipt
1. Create PO with 10 items
2. Receive 5 items → Status = `PARTIALLY_RECEIVED` → NO journal entry
3. Receive remaining 5 items → Status = `RECEIVED` → Journal entry created ✅

## 📚 Related Docs

- **JOURNAL_ENTRY_PO_RECEIPT_IMPLEMENTATION.md**: Detailed implementation guide
- **ACCOUNT_MAPPING_COMPLETE.md**: Account mapping setup
- **ACCOUNTING_PROCESS_PO_PAYMENT.md**: Full accounting workflow

## 🎓 Key Concepts

### Double-Entry Bookkeeping
Every transaction has equal debits and credits:
```
DR Inventory + DR Tax = CR AP
$1,500 + $150 = $1,650 ✅
```

### Accrual Accounting
Record liability (AP) when goods received, even if not yet paid.

### Idempotency
System prevents duplicate entries for same PO (checks `reference` field).

### Graceful Degradation
If journal entry creation fails:
- ✅ Inventory updates still complete
- ⚠️ Warning logged for manual review
- 📋 Response includes error message

---

**Last Updated**: December 2024
**Version**: Phase 2 - Auto Journal Entry Creation
