# 🔧 Bill Payment Journal Entry Troubleshooting Guide

## Problem: Journal Entries Not Being Created for Bill Payments

If journal entries are not being created when you record bill payments, follow this step-by-step troubleshooting guide.

---

## 🔍 Step 1: Run Diagnostic Script

Run the diagnostic script to automatically check all prerequisites:

```bash
npx tsx scripts/diagnose-bill-payment-journal-entry.ts [your-tenant-id]
```

Or use the batch file:
```bash
diagnose-bill-payment-journal-entry.bat [your-tenant-id]
```

The script will check:
- ✅ Account mappings configuration
- ✅ Payment method mappings
- ✅ Employee records
- ✅ Chart of accounts
- ✅ Recent bills and payments
- ✅ Existing journal entries

**Follow the action items provided by the diagnostic script.**

---

## 🔍 Step 2: Check Console Logs

When you record a bill payment, check the terminal/console for detailed logs:

### Expected Success Log Sequence:
```
📝 Attempting to create journal entry for bill payment...
Payment method ID: cm123abc
Tenant ID: tenant456
Bill ID: bill789
Amount: 1000
Employee found: Yes (ID: emp123)
Calling createBillPaymentEntry...
🔍 createBillPaymentEntry started
Parameters: {...}
📂 Loading account mappings...
Account mappings loaded: Yes
✅ Account mappings configured:
  - AP Account: acc2000
  - Payment methods count: 3
✅ Payment method mapping found:
  - Method: Bank Transfer
  - Account: acc1100
📄 Loading bill...
✅ Bill found: BILL-2024-001
🔢 Generating entry number...
✅ Entry number: JE-00123
💾 Creating journal entry...
✅ Journal entry created: je-id-123
💰 Updating account balances...
✅ Account balances updated
✅ Created journal entry JE-00123 for bill payment BILL-2024-001
Journal result: { success: true, entryId: 'je-id-123' }
✅ Created journal entry for bill payment BILL-2024-001
```

### Common Error Logs:

#### Error 1: No Payment Method Provided
```
ℹ️ No payment method ID provided, skipping journal entry creation
```
**Solution:** Include `paymentMethodId` in the payment request.

#### Error 2: No Employee Record
```
Employee found: No
⚠️ No employee record found for user [user-id]. Skipping journal entry.
```
**Solution:** Create an employee record for the user.

#### Error 3: Account Mappings Not Configured
```
⚠️ Account mappings not configured for tenant [tenant-id]. Skipping journal entry creation.
Bill mappings: undefined
```
**Solution:** Configure account mappings at `/dashboard/accounting/account-mapping`.

#### Error 4: Payment Method Not Mapped
```
⚠️ Payment method [method-id] not mapped to an account
Available payment method mappings: [...]
```
**Solution:** Map the payment method to a bank/cash account in the Payments tab.

---

## 🔍 Step 3: Verify Prerequisites

### 3.1 Account Mappings - Bills Tab

**Check:**
```sql
SELECT * FROM account_mappings WHERE tenant_id = '[your-tenant-id]';
```

**Required Configuration:**
- Navigate to: `/dashboard/accounting/account-mapping`
- Tab: **Bills**
- Field: **Accounts Payable Account**
- Value: Must be set to a valid LIABILITY account (e.g., 2000 - Accounts Payable)

**How to Fix:**
1. Go to `/dashboard/accounting/account-mapping`
2. Click **Bills** tab
3. Select "Accounts Payable" account from dropdown
4. Click **Save**

### 3.2 Account Mappings - Payments Tab

**Check:**
```sql
SELECT payment_mappings FROM account_mappings 
WHERE tenant_id = '[your-tenant-id]';
```

**Required Configuration:**
- Navigate to: `/dashboard/accounting/account-mapping`
- Tab: **Payments**
- Map each payment method to bank/cash account:
  - Bank Transfer → Account 1100 (Bank Account)
  - Cash → Account 1000 (Cash on Hand)
  - Credit Card → Account 1110 (Credit Card Account)
  - etc.

**How to Fix:**
1. Go to `/dashboard/accounting/account-mapping`
2. Click **Payments** tab
3. For each payment method, select the corresponding bank/cash account
4. Click **Save**

**Example JSON structure:**
```json
{
  "methodMappings": [
    {
      "paymentMethodId": "cm123abc",
      "paymentMethodName": "Bank Transfer",
      "accountId": "acc1100"
    },
    {
      "paymentMethodId": "cm456def",
      "paymentMethodName": "Cash",
      "accountId": "acc1000"
    }
  ]
}
```

### 3.3 Employee Record

**Check:**
```sql
SELECT * FROM employees WHERE user_id = '[your-user-id]';
```

**Required:**
- User must have an employee record in the tenant database
- The `userId` field must match the logged-in user's ID

**How to Fix:**
If no employee record exists, you may need to:
1. Check if auto-creation is enabled during signup
2. Manually create employee record (if needed)
3. Ensure the signup process creates employee records

### 3.4 Payment Method in Request

**Check API Request:**
```json
POST /api/tenant/bills/[bill-id]/payments

{
  "amount": 1000,
  "paymentMethodId": "cm123abc",  // ✅ MUST BE PROVIDED
  "tenantId": "tenant456"
}
```

**Common Mistake:**
```json
{
  "amount": 1000,
  "paymentMethodId": null,  // ❌ This will skip journal entry creation
  "tenantId": "tenant456"
}
```

**How to Fix:**
- Always include `paymentMethodId` in the payment request
- Use a valid payment method ID from the `payment_methods` table

### 3.5 Chart of Accounts

**Check Required Accounts:**
```sql
-- Accounts Payable (LIABILITY)
SELECT * FROM accounts 
WHERE type = 'LIABILITY' 
  AND category = 'CURRENT_LIABILITY'
ORDER BY code;

-- Bank/Cash Accounts (ASSET)
SELECT * FROM accounts 
WHERE type = 'ASSET' 
  AND category = 'CURRENT_ASSET'
ORDER BY code;
```

**Required Accounts:**
- At least 1 LIABILITY account for Accounts Payable (typically 2000)
- At least 1 ASSET account for Bank/Cash (typically 1000-1199)

**How to Fix:**
If accounts are missing:
1. Go to `/dashboard/accounting/chart-of-accounts`
2. Create required accounts:
   - Code: 2000, Name: Accounts Payable, Type: LIABILITY, Category: CURRENT_LIABILITY
   - Code: 1100, Name: Bank Account, Type: ASSET, Category: CURRENT_ASSET
   - Code: 1000, Name: Cash on Hand, Type: ASSET, Category: CURRENT_ASSET

---

## 🔍 Step 4: Test Payment

After fixing issues, test by recording a payment:

### 4.1 Via API (Postman/cURL):
```bash
POST http://localhost:3000/api/tenant/bills/[bill-id]/payments
Content-Type: application/json

{
  "tenantId": "your-tenant-id",
  "amount": 1000.00,
  "paymentMethodId": "your-payment-method-id",
  "paymentDate": "2024-12-07",
  "reference": "Test Payment",
  "notes": "Testing journal entry creation"
}
```

### 4.2 Via UI:
1. Navigate to a bill details page
2. Click "Record Payment"
3. Enter payment amount
4. **Select a payment method** (required!)
5. Click "Save"

### 4.3 Check Results:

**Check API Response:**
```json
{
  "payment": { /* ... */ },
  "bill": { /* ... */ },
  "journalEntry": {
    "success": true,
    "entryId": "je-123",
    "message": "Journal entry created successfully"
  },
  "message": "Payment recorded successfully"
}
```

**Check Database:**
```sql
-- Check if journal entry was created
SELECT * FROM journal_entries 
WHERE reference LIKE 'BILL-PAY-%'
ORDER BY created_at DESC
LIMIT 5;

-- Check journal entry lines
SELECT 
  je.entry_number,
  je.reference,
  jel.line_number,
  a.code,
  a.name,
  jel.debit,
  jel.credit
FROM journal_entries je
JOIN journal_entry_lines jel ON je.id = jel.journal_entry_id
JOIN accounts a ON jel.account_id = a.id
WHERE je.reference = 'BILL-PAY-BILL-2024-001'
ORDER BY jel.line_number;
```

**Expected Result:**
```
Entry: JE-00123
Reference: BILL-PAY-BILL-2024-001
Line 1: 2000 - Accounts Payable | DR: 1000.00 | CR: 0.00
Line 2: 1100 - Bank Account      | DR: 0.00    | CR: 1000.00
```

---

## 🔍 Step 5: Common Issues & Solutions

### Issue 1: "Account mappings not configured"

**Symptoms:**
- Console log: `⚠️ Account mappings not configured`
- Response: `journalEntry.success = false`

**Solution:**
1. Run: `npx tsx scripts/generate-account-mappings.ts [tenant-id]`
2. Or manually configure at `/dashboard/accounting/account-mapping`

### Issue 2: "Payment method not mapped"

**Symptoms:**
- Console log: `⚠️ Payment method [id] not mapped to an account`
- Response: `journalEntry.success = false, message: "Payment method not mapped"`

**Solution:**
1. Go to `/dashboard/accounting/account-mapping` → **Payments** tab
2. Find the payment method
3. Select appropriate bank/cash account
4. Save

### Issue 3: "No employee record found"

**Symptoms:**
- Console log: `Employee found: No`
- Console log: `⚠️ No employee record found for user [id]`

**Solution:**
Check if employee record exists:
```sql
SELECT * FROM employees WHERE user_id = '[user-id]';
```

If not exists, check the signup process or create manually.

### Issue 4: Payment Method Not Provided

**Symptoms:**
- Console log: `ℹ️ No payment method ID provided`
- Response: `journalEntry = null`

**Solution:**
Update your API request or UI form to include `paymentMethodId`.

### Issue 5: TypeScript/Database Errors

**Symptoms:**
- Error in console: Database connection errors, Prisma errors, etc.

**Solution:**
1. Check database connectivity
2. Verify `DATABASE_URL` in `.env`
3. Run: `npx prisma generate --schema=./prisma/schema-tenant.prisma`
4. Restart dev server

---

## 🔍 Step 6: Quick Configuration Script

To automatically configure account mappings:

```bash
# Generate account mappings for a tenant
npx tsx scripts/generate-account-mappings.ts [tenant-id]

# This will:
# ✅ Analyze chart of accounts
# ✅ Map Accounts Payable for bills
# ✅ Map all payment methods to appropriate accounts
# ✅ Save configuration
```

---

## 📊 Verification Checklist

Use this checklist to ensure everything is configured:

- [ ] **Account Mappings Exist**
  - Query: `SELECT * FROM account_mappings WHERE tenant_id = '[id]'`
  
- [ ] **Bills Tab Configured**
  - Accounts Payable Account is set
  - Account exists in chart of accounts
  
- [ ] **Payments Tab Configured**
  - All payment methods are mapped
  - Mapped accounts exist in chart of accounts
  
- [ ] **Employee Record Exists**
  - Query: `SELECT * FROM employees WHERE user_id = '[id]'`
  
- [ ] **Payment Method Provided**
  - Request includes `paymentMethodId`
  - Payment method exists and is active
  
- [ ] **Chart of Accounts Complete**
  - LIABILITY account exists for Accounts Payable
  - ASSET accounts exist for Bank/Cash

---

## 🎯 Success Criteria

When everything is working correctly:

1. **Payment recorded successfully** ✅
2. **Bill status updated** (PAID or PARTIALLY_PAID) ✅
3. **Journal entry created** ✅
4. **Two journal entry lines** (DR AP, CR Bank) ✅
5. **Account balances updated** ✅
6. **API response includes `journalEntry.success = true`** ✅
7. **Console logs show success** ✅

---

## 🆘 Still Not Working?

If you've followed all steps and journal entries are still not being created:

1. **Enable Detailed Logging:**
   - Check the terminal where your Next.js app is running
   - Look for the detailed logs with emojis (📝, 🔍, ✅, ❌, etc.)

2. **Check Specific Error:**
   - Find the exact error message in console
   - Search for it in this guide

3. **Database Check:**
   ```sql
   -- Verify tenant database connection
   SELECT 1;
   
   -- Check if tables exist
   SELECT table_name FROM information_schema.tables 
   WHERE table_schema = 'public' 
   AND table_name IN ('account_mappings', 'journal_entries', 'journal_entry_lines');
   ```

4. **Run Diagnostic Script Again:**
   ```bash
   npx tsx scripts/diagnose-bill-payment-journal-entry.ts [tenant-id]
   ```
   - Review all checks
   - Follow action items

5. **Manual Test:**
   - Create a simple test bill
   - Configure one payment method
   - Record a payment with that method
   - Check console logs in real-time

---

## 📚 Related Documentation

- **JOURNAL_ENTRY_BILL_PAYMENT_QUICK_REF.md** - Quick reference guide
- **JOURNAL_ENTRY_BILL_PAYMENT_COMPLETE.md** - Complete implementation
- **ACCOUNT_MAPPING_COMPLETE.md** - Account mapping guide

---

**Last Updated**: December 2024  
**Version**: 1.0.0
