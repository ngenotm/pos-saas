# Journal Entry Auto-Creation for Bill Payments - Quick Reference

## 📋 What It Does

Automatically creates accounting journal entries when bill payments are recorded.

## 🔄 Process Flow

```
Record Bill Payment → Update Bill Status → Create Journal Entry
```

## 📊 Journal Entry Structure

When a bill payment is made:

```
Date: [Payment Date]
Description: Payment for bill [BILL-NUMBER]
Reference: BILL-PAY-[BILL-NUMBER]
Status: POSTED

DR  Accounts Payable Account    $1,000  (reduce liability)
    CR  Bank/Cash Account             $1,000  (money paid out)
```

## ⚙️ Configuration Required

Before journal entries are created:

1. **Account Mappings** must be configured:
   - Go to: `/dashboard/accounting/account-mapping`
   - Tab: **Bills**
   - Set: Accounts Payable Account (e.g., 2000)
   
2. **Account Mappings** for payment method:
   - Tab: **Payments**
   - Map each payment method to its bank/cash account
   - Example: "Bank Transfer" → Account 1100 (Bank Account)
   - Example: "Cash" → Account 1000 (Cash on Hand)

3. **Chart of Accounts** must have accounts:
   - Accounts Payable (typically 2000)
   - Bank accounts (typically 1100-1199)
   - Cash account (typically 1000-1099)

## ✅ When Journal Entry Is Created

- ✅ Bill payment is successfully recorded
- ✅ Payment method is specified (`paymentMethodId` provided)
- ✅ Account mappings are configured for bills
- ✅ Payment method is mapped to a bank/cash account
- ✅ Employee record exists for user

## ❌ When Journal Entry Is NOT Created

- ❌ No payment method specified (paymentMethodId is null)
- ❌ Account mappings not configured (warning logged)
- ❌ Payment method not mapped to an account
- ❌ Employee record missing

## 🔍 Verify Journal Entry Created

### Check in Database
```sql
-- Find journal entry for bill payment
SELECT * FROM journal_entries 
WHERE reference = 'BILL-PAY-BILL-2024-001';

-- View journal entry lines
SELECT 
  jel.line_number,
  a.code,
  a.name,
  jel.description,
  jel.debit,
  jel.credit
FROM journal_entry_lines jel
JOIN journal_entries je ON jel.journal_entry_id = je.id
JOIN accounts a ON jel.account_id = a.id
WHERE je.reference = 'BILL-PAY-BILL-2024-001'
ORDER BY jel.line_number;
```

### Check API Response
```json
{
  "payment": { /* ... */ },
  "bill": { /* ... */ },
  "journalEntry": {
    "success": true,
    "entryId": "cm1abc123xyz",
    "message": "Journal entry created successfully"
  },
  "message": "Payment recorded successfully"
}
```

## 🚨 Troubleshooting

### No Journal Entry Created

**Check 1**: Payment method provided?
```json
// In request body:
{
  "amount": 1000,
  "paymentMethodId": "cm123abc", // Must be provided
  // ...
}
```

**Check 2**: Account mappings configured?
```sql
-- Check bill mappings
SELECT * FROM account_mappings WHERE tenant_id = '[TENANT_ID]';
-- Should have billMappings.accountsPayableAccountId
```

**Check 3**: Payment method mapped?
```sql
-- Check payment mappings
SELECT * FROM account_mappings WHERE tenant_id = '[TENANT_ID]';
-- Should have paymentMappings.methodMappings with paymentMethodId
```

**Check 4**: Employee exists?
```sql
SELECT * FROM employees WHERE user_id = '[USER_ID]';
```

## 📝 Console Logs

### Success
```
✅ Created journal entry for bill payment BILL-2024-045
```

### Warning (Mappings Not Configured)
```
⚠️ Journal entry creation skipped for bill payment: Account mappings not configured
```

### Warning (Payment Method Not Mapped)
```
⚠️ Journal entry creation skipped for bill payment: Payment method not mapped
```

## 🔑 Example Usage

### Record Payment with Journal Entry

**API Request:**
```bash
POST /api/tenant/bills/cm123abc/payments
Content-Type: application/json

{
  "tenantId": "tenant123",
  "amount": 1000.00,
  "paymentMethodId": "pm456def",  // Required for journal entry
  "paymentDate": "2024-12-07",
  "reference": "CHK-12345",
  "notes": "Payment via bank transfer"
}
```

**API Response:**
```json
{
  "payment": {
    "id": "payment789",
    "billId": "cm123abc",
    "amount": "1000.00",
    "paymentMethodId": "pm456def",
    "status": "COMPLETED",
    // ...
  },
  "bill": {
    "id": "cm123abc",
    "billNumber": "BILL-2024-001",
    "total": "1500.00",
    "paidAmount": "1000.00",
    "balanceDue": "500.00",
    "status": "PARTIALLY_PAID",
    // ...
  },
  "journalEntry": {
    "success": true,
    "entryId": "je999xyz",
    "message": "Journal entry created successfully"
  },
  "message": "Payment recorded successfully"
}
```

**Created Journal Entry:**
```
Entry Number: JE-00124
Date: 2024-12-07
Reference: BILL-PAY-BILL-2024-001
Status: POSTED

Line 1: DR Account 2000 (Accounts Payable)    $1,000.00
Line 2: CR Account 1100 (Bank Account)              $1,000.00
```

## 📦 Account Balance Updates

| Account Type | Entry | Effect |
|-------------|-------|--------|
| Accounts Payable (LIABILITY) | DEBIT $1,000 | Decreases (reduces what you owe) |
| Bank Account (ASSET) | CREDIT $1,000 | Decreases (money paid out) |

### Example Balance Changes:
- **Before Payment:**
  - Accounts Payable: $5,000 (you owe suppliers)
  - Bank Account: $10,000 (cash available)

- **After $1,000 Payment:**
  - Accounts Payable: $4,000 (reduced liability)
  - Bank Account: $9,000 (cash reduced)

## 🎯 Accounting Logic

### Full Payment
```
Bill Total: $1,500
Payment: $1,500

DR  Accounts Payable    $1,500
    CR  Bank Account         $1,500

Result: Bill status → PAID, Balance Due → $0
```

### Partial Payment
```
Bill Total: $1,500
Payment 1: $1,000

DR  Accounts Payable    $1,000
    CR  Bank Account         $1,000

Result: Bill status → PARTIALLY_PAID, Balance Due → $500

Payment 2: $500

DR  Accounts Payable      $500
    CR  Bank Account           $500

Result: Bill status → PAID, Balance Due → $0
```

## 🔗 Payment Method Mapping

Different payment methods map to different accounts:

| Payment Method | Typical Account | Account Code |
|---------------|-----------------|--------------|
| Bank Transfer | Bank Account | 1100 |
| Cash | Cash on Hand | 1000 |
| Credit Card | Bank Account | 1110 |
| Check | Bank Account | 1100 |
| E-Wallet | Digital Wallet Account | 1120 |

Configure these in: `/dashboard/accounting/account-mapping` → **Payments** tab

## 🚀 Testing Steps

### Quick Test
1. Configure account mappings:
   - Bills tab: Set Accounts Payable (e.g., 2000)
   - Payments tab: Map payment method to bank account (e.g., Bank Transfer → 1100)
2. Create a bill (or use existing)
3. Record a payment with payment method
4. Check bill status updated (PAID or PARTIALLY_PAID)
5. Query: `SELECT * FROM journal_entries WHERE reference = 'BILL-PAY-[BILL-NUMBER]'`
6. Verify 2 journal entry lines exist (DR AP, CR Bank)
7. Check account balances updated

### Test Partial Payments
1. Create bill for $1,500
2. Payment 1: $1,000 → Journal entry created → Balance: $500
3. Payment 2: $500 → Second journal entry created → Balance: $0
4. Verify two separate journal entries exist
5. Verify total debits to AP = $1,500
6. Verify total credits to Bank = $1,500

### Test Without Payment Method
1. Record payment without `paymentMethodId`
2. Payment recorded successfully
3. NO journal entry created (expected behavior)
4. Response: `journalEntry = null`

## 📊 Multiple Payments for One Bill

Each payment creates a separate journal entry:

```sql
-- Bill BILL-2024-001 with $1,500 total

-- Payment 1: $1,000
Entry: BILL-PAY-BILL-2024-001-1
DR AP $1,000, CR Bank $1,000

-- Payment 2: $500  
Entry: BILL-PAY-BILL-2024-001-2
DR AP $500, CR Bank $500

-- Total:
DR AP $1,500 (liability reduced)
CR Bank $1,500 (cash paid out)
```

## 🎓 Key Concepts

### Accounts Payable (Liability)
- Tracks money you owe to suppliers
- Increases with purchases (CREDIT)
- Decreases with payments (DEBIT)

### Bank/Cash Account (Asset)
- Tracks money you have
- Increases with deposits (DEBIT)
- Decreases with payments (CREDIT)

### Double-Entry Rule
Every payment has equal debits and credits:
```
DR Accounts Payable = CR Bank Account ✅
```

## 📚 Related Features

- **Purchase Order Receipt**: Creates DR Inventory, DR Tax, CR AP
- **Bill Payment**: Creates DR AP, CR Bank (this feature)
- **Future - Sales**: Will create DR Bank, CR Revenue, CR Tax

## ⚙️ Configuration Script

Generate account mappings automatically:
```bash
npx tsx scripts/generate-account-mappings.ts [tenantId]
```

This will:
- Map Accounts Payable for bills
- Map all payment methods to appropriate accounts
- Create default configurations

## 🛠️ Files Modified

| File | Changes |
|------|---------|
| `app/api/tenant/bills/[id]/payments/route.ts` | Added journal entry creation after payment |
| `lib/journal-entry-helpers.ts` | Contains `createBillPaymentEntry()` function |

## 📈 Benefits

- ✅ Automatic double-entry bookkeeping
- ✅ Real-time account balance updates
- ✅ Audit trail of all payments
- ✅ Proper tracking of liabilities
- ✅ Financial reports accuracy
- ✅ No manual journal entries needed

---

**Last Updated**: December 2024
**Version**: Phase 2 - Bill Payment Journal Entries
**Status**: Production Ready ✅
