# Journal Entry Auto-Creation for Purchase Order Receipt

## Overview

Implemented automatic journal entry creation when purchase orders are fully received. This ensures proper accounting records are maintained in the general ledger whenever goods are received from suppliers.

## Implementation Date

**December 2024** - Phase 2 of Accounting Integration

## Accounting Logic

When goods are received and a purchase order status changes to `RECEIVED`, the system automatically creates a journal entry with the following structure:

```
Date: [Receipt Date]
Description: Goods received from PO [PO-NUMBER]
Reference: PO-[PO-NUMBER]

DR  Inventory Asset Account     $X,XXX.XX  (Subtotal - cost of goods)
DR  Input Tax Account           $XXX.XX    (Tax amount)
    CR  Accounts Payable Account     $X,XXX.XX  (Total amount due to supplier)
```

### Account Selection

Accounts are automatically selected from the **Account Mapping Configuration** for Purchase Orders:
- **Inventory Asset Account**: Where inventory value is recorded (typically 1300 - Inventory)
- **Input Tax Account**: Where input tax/VAT is recorded (typically 1000 - Input Tax)
- **Accounts Payable Account**: Where supplier debt is recorded (typically 2000 - Accounts Payable)

### When Journal Entries Are Created

✅ **Created when:**
- Purchase order status changes to `RECEIVED` (all items fully received)
- Account mappings are configured for the tenant
- Employee record exists for the user

❌ **Not created when:**
- Status is `PARTIALLY_RECEIVED` (some items still pending)
- Account mappings not configured (warning logged)
- Journal entry already exists for this PO (prevents duplicates)

## Files Created/Modified

### 1. New Helper File: `lib/journal-entry-helpers.ts`

**Purpose**: Centralized functions for journal entry creation across all business transactions

**Key Functions:**

#### `getAccountMappings(tenantDb, tenantId)`
- Loads account mapping configuration for the tenant
- Returns structured mapping object or null if not configured

#### `createGoodsReceiptEntry(tenantDb, tenantId, poId, employeeId, mappings?)`
- Main function for PO receipt journal entry creation
- Parameters:
  - `tenantDb`: Tenant Prisma client
  - `tenantId`: Current tenant ID
  - `poId`: Purchase order ID
  - `employeeId`: Employee ID for created/approved by
  - `mappings`: Optional pre-loaded mappings (loaded automatically if not provided)
- Returns: `{ success: boolean, entryId?: string, error?: string }`

**Process Flow:**
1. Load account mappings (if not provided)
2. Validate mappings exist for PO accounts
3. Load purchase order with items and taxes
4. Verify PO status is `RECEIVED`
5. Check for duplicate journal entries
6. Calculate amounts (subtotal, tax, total)
7. Generate unique entry number (JE-00001, JE-00002, etc.)
8. Create journal entry with 3 lines (DR Inventory, DR Tax, CR AP)
9. Update account balances based on account types
10. Log success or return error

**Error Handling:**
- Returns `{ success: false, error: string }` instead of throwing
- Graceful degradation if mappings not configured
- Prevents duplicate entries
- Validates PO status before creating entry

#### `createBillPaymentEntry()` *(Placeholder for future)*
- Function stub for bill payment journal entries
- Will be implemented in future phase

#### `updateAccountBalances(tenantDb, lines)`
- Private helper function
- Updates account balances based on journal entry lines
- Handles different account types (ASSET/EXPENSE vs LIABILITY/EQUITY/REVENUE)
- Uses proper debit/credit rules for each account type

### 2. Modified: `app/api/tenant/purchase-orders/[id]/receive/route.ts`

**Changes Made:**

#### Import Statement (Line 5)
```typescript
import { createGoodsReceiptEntry } from "@/lib/journal-entry-helpers"
```

#### Journal Entry Creation (After Line 199)
Added logic after inventory updates complete successfully:

```typescript
// Create journal entry for goods receipt if PO is now fully received
let journalEntryInfo = null
if (newStatus === 'RECEIVED') {
  try {
    // Get employee ID from session
    const employee = await tenantDb.employee.findFirst({
      where: { userId: session.user.id }
    })

    if (employee) {
      const journalResult = await createGoodsReceiptEntry(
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
        console.log(`✅ Created journal entry for PO ${updatedPO.poNumber}`)
      } else {
        console.warn(`⚠️ Journal entry creation skipped: ${journalResult.error}`)
        journalEntryInfo = {
          success: false,
          message: journalResult.error || 'Account mappings not configured'
        }
      }
    }
  } catch (error) {
    // Log error but don't fail the entire receipt operation
    console.error('Error creating journal entry:', error)
    journalEntryInfo = {
      success: false,
      message: error instanceof Error ? error.message : 'Unknown error'
    }
  }
}
```

#### Response Modified (Line 254)
```typescript
return NextResponse.json({
  purchaseOrder: updatedPO,
  message: `Items received successfully. Status: ${newStatus}`,
  journalEntry: journalEntryInfo  // NEW: Include journal entry info
}, { status: 200 })
```

**Key Design Decisions:**

1. **Non-Blocking**: Journal entry creation errors don't block inventory updates
   - Inventory transactions complete successfully even if accounting fails
   - This prevents data loss but logs warnings for manual review

2. **Status-Based**: Only creates entries when PO is fully `RECEIVED`
   - Partial receipts don't generate journal entries
   - Matches real-world accounting practices (record liability when goods fully received)

3. **Idempotent**: Checks for existing journal entries
   - Prevents duplicate entries if API called multiple times
   - Uses `reference` field to track PO linkage

4. **Informative Response**: Returns journal entry status in API response
   - Frontend can display accounting status to users
   - Helps with troubleshooting if mappings not configured

## Database Relations

### Journal Entry Schema
```prisma
model JournalEntry {
  id           String              @id @default(cuid())
  entryNumber  String              @unique // JE-00001, JE-00002, etc.
  date         DateTime            @default(now())
  description  String
  reference    String?             // Links to PO: "PO-PO-2024-001"
  status       JournalEntryStatus  @default(DRAFT)
  lineItems    JournalEntryLine[]
  createdById  String
  approvedById String?
  createdAt    DateTime            @default(now())
  updatedAt    DateTime            @updatedAt
  approvedAt   DateTime?
}

model JournalEntryLine {
  id             String        @id @default(cuid())
  journalEntryId String
  accountId      String
  description    String?
  debit          Decimal       @default(0) @db.Decimal(12, 2)
  credit         Decimal       @default(0) @db.Decimal(12, 2)
  lineNumber     Int
  journalEntry   JournalEntry  @relation(...)
  account        Account       @relation(...)
}
```

## Testing Checklist

### Prerequisites
- [ ] Account mappings configured for the tenant
- [ ] Chart of accounts has required accounts (Inventory Asset, Input Tax, AP)
- [ ] Employee record exists for the logged-in user

### Test Scenarios

#### Test 1: Full Receipt with Mappings Configured
1. Create a purchase order with items
2. Set account mappings (Inventory: 1300, Input Tax: 1000, AP: 2000)
3. Receive all items in one go
4. **Expected Results:**
   - PO status = `RECEIVED`
   - Inventory transactions created ✅
   - Journal entry created with reference `PO-[PO-NUMBER]` ✅
   - 3 journal entry lines exist (DR Inventory, DR Tax, CR AP) ✅
   - Account balances updated:
     * Inventory Asset increased by subtotal
     * Input Tax increased by tax amount
     * Accounts Payable increased by total
   - Response includes `journalEntry.success = true`

#### Test 2: Partial Receipt (Should NOT Create Entry)
1. Create a purchase order with multiple items
2. Receive only some items (not all)
3. **Expected Results:**
   - PO status = `PARTIALLY_RECEIVED`
   - Inventory transactions created ✅
   - NO journal entry created ❌
   - Response `journalEntry = null`

#### Test 3: No Account Mappings Configured
1. Delete or don't configure account mappings
2. Create and fully receive a purchase order
3. **Expected Results:**
   - PO status = `RECEIVED`
   - Inventory transactions created ✅
   - NO journal entry created ❌
   - Console warning logged: "Account mappings not configured"
   - Response `journalEntry.success = false`
   - Response `journalEntry.message = "Account mappings not configured"`

#### Test 4: Duplicate Receipt (Idempotency)
1. Fully receive a purchase order (journal entry created)
2. Call the receive API again with same data
3. **Expected Results:**
   - NO duplicate journal entry created
   - Console warning: "Journal entry already exists for PO [NUMBER]"
   - Response `journalEntry.success = false`

#### Test 5: Multiple Receipts (Partial → Full)
1. Create purchase order with 10 items
2. First receipt: 5 items → status `PARTIALLY_RECEIVED` → NO journal entry
3. Second receipt: 5 items → status `RECEIVED` → Journal entry created ✅
4. **Expected Results:**
   - Only ONE journal entry exists after full receipt
   - Journal entry amounts reflect full PO totals

## Query Examples

### Check Journal Entry Created for PO
```sql
SELECT 
  je.entry_number,
  je.date,
  je.reference,
  je.description,
  je.status,
  SUM(CASE WHEN jel.debit > 0 THEN jel.debit ELSE 0 END) as total_debit,
  SUM(CASE WHEN jel.credit > 0 THEN jel.credit ELSE 0 END) as total_credit
FROM journal_entries je
JOIN journal_entry_lines jel ON je.id = jel.journal_entry_id
WHERE je.reference = 'PO-PO-2024-001'
GROUP BY je.id, je.entry_number, je.date, je.reference, je.description, je.status;
```

### Check Account Balances Updated
```sql
SELECT 
  a.code,
  a.name,
  a.type,
  a.balance,
  a.updated_at
FROM accounts a
WHERE a.id IN (
  -- Get accounts used in PO journal entry
  SELECT DISTINCT jel.account_id
  FROM journal_entry_lines jel
  JOIN journal_entries je ON jel.journal_entry_id = je.id
  WHERE je.reference = 'PO-PO-2024-001'
)
ORDER BY a.code;
```

### View Journal Entry Lines
```sql
SELECT 
  jel.line_number,
  a.code as account_code,
  a.name as account_name,
  jel.description,
  jel.debit,
  jel.credit
FROM journal_entry_lines jel
JOIN journal_entries je ON jel.journal_entry_id = je.id
JOIN accounts a ON jel.account_id = a.id
WHERE je.reference = 'PO-PO-2024-001'
ORDER BY jel.line_number;
```

## Future Enhancements

### Phase 3: Bill Creation Journal Entries
When a bill is created from a PO (or manually):
```
DR  Expense Account         $X,XXX
DR  Input Tax Account       $XXX
    CR  Accounts Payable         $X,XXX
```

### Phase 4: Payment Processing Journal Entries
When a bill is paid:
```
DR  Accounts Payable        $X,XXX
    CR  Bank/Cash Account        $X,XXX
```

### Phase 5: Sales & Revenue Recognition
When a sale is completed:
```
DR  Accounts Receivable     $X,XXX
DR  Bank/Cash Account       $X,XXX
    CR  Revenue Account          $X,XXX
    CR  Output Tax Account       $XXX
```

### Phase 6: Inventory Adjustments
When inventory is adjusted (loss, damage, etc.):
```
DR  Adjustment Account      $XXX
    CR  Inventory Asset          $XXX
```

## Troubleshooting

### Journal Entry Not Created

**Issue**: PO received but no journal entry exists

**Possible Causes:**
1. **Account mappings not configured**
   - Solution: Configure mappings at `/dashboard/accounting/account-mapping`
   - Verify: Check `account_mappings` table has entry for tenant

2. **PO status not RECEIVED**
   - Solution: Ensure all items are fully received
   - Verify: Check `purchase_orders.status = 'RECEIVED'`

3. **Employee record missing**
   - Solution: Ensure user has an employee record in the tenant database
   - Verify: Check `employees` table for `user_id = [session.user.id]`

4. **Duplicate entry already exists**
   - Solution: Check if journal entry with reference exists
   - Verify: Query `journal_entries WHERE reference = 'PO-[PO-NUMBER]'`

### Account Balance Incorrect

**Issue**: Account balance doesn't match expected value

**Possible Causes:**
1. **Wrong account type logic**
   - ASSET/EXPENSE accounts: Balance increases with DEBIT
   - LIABILITY/EQUITY/REVENUE accounts: Balance increases with CREDIT

2. **Multiple journal entries for same PO**
   - Should not happen (idempotency check in place)
   - Verify: Count entries with same reference

3. **Manual journal entries interfering**
   - Check for other journal entries affecting same accounts

## Monitoring & Logs

### Success Log
```
✅ Created journal entry JE-00123 for PO PO-2024-045
```

### Warning Logs
```
⚠️ Journal entry creation skipped for PO PO-2024-045: Account mappings not configured
⚠️ Journal entry already exists for PO PO-2024-045
⚠️ Purchase order PO-2024-045 is not in RECEIVED status. Skipping journal entry.
```

### Error Logs
```
Error creating journal entry: [error message]
```

## API Response Format

### Successful Receipt with Journal Entry
```json
{
  "purchaseOrder": { /* ... PO object ... */ },
  "message": "Items received successfully. Status: RECEIVED",
  "journalEntry": {
    "success": true,
    "entryId": "cm1abc123xyz",
    "message": "Journal entry created successfully"
  }
}
```

### Successful Receipt without Journal Entry (Mappings Not Configured)
```json
{
  "purchaseOrder": { /* ... PO object ... */ },
  "message": "Items received successfully. Status: RECEIVED",
  "journalEntry": {
    "success": false,
    "message": "Account mappings not configured"
  }
}
```

### Partial Receipt (No Journal Entry)
```json
{
  "purchaseOrder": { /* ... PO object ... */ },
  "message": "Items received successfully. Status: PARTIALLY_RECEIVED",
  "journalEntry": null
}
```

## Related Documentation

- **ACCOUNT_MAPPING_COMPLETE.md**: Complete guide to account mapping configuration
- **ACCOUNTING_PROCESS_PO_PAYMENT.md**: Full accounting workflow for PO → Bill → Payment
- **JOURNAL_ENTRY_IMPLEMENTATION.md**: Journal entry system architecture
- **JOURNAL_ENTRY_API_DOCUMENTATION.md**: API documentation for journal entry endpoints

## Summary

This implementation provides automatic journal entry creation for purchase order receipts, ensuring proper accounting records are maintained. The system is designed with graceful degradation - if account mappings are not configured or errors occur, the inventory updates still complete successfully, with appropriate warnings logged for manual review.

**Key Benefits:**
- ✅ Automatic accounting records for goods receipt
- ✅ Proper double-entry bookkeeping
- ✅ Account balance updates
- ✅ Audit trail with references to source documents
- ✅ Non-blocking error handling
- ✅ Idempotent operations (no duplicates)
- ✅ Graceful degradation if mappings not configured
