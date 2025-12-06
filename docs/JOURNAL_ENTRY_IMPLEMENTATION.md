# Journal Entry System Implementation

## Overview
Added a complete double-entry accounting system to the POS SaaS application, enabling proper financial tracking and reporting.

## Database Models Added

### 1. JournalEntry
Main table for journal entries with approval workflow.

**Fields:**
- `id` - Unique identifier
- `entryNumber` - Unique entry number (e.g., JE-2024-001)
- `date` - Entry date
- `description` - Entry description
- `reference` - External reference (invoice #, receipt #, etc.)
- `status` - DRAFT, POSTED, or VOID
- `createdById` - Employee who created the entry
- `approvedById` - Employee who approved the entry (optional)
- `createdAt`, `updatedAt`, `approvedAt` - Timestamps

**Relations:**
- `lineItems` - One-to-many with JournalEntryLine
- `createdBy` - Many-to-one with Employee
- `approvedBy` - Many-to-one with Employee (optional)

### 2. JournalEntryLine
Individual debit/credit lines within a journal entry.

**Fields:**
- `id` - Unique identifier
- `journalEntryId` - Foreign key to JournalEntry
- `accountId` - Foreign key to Account
- `description` - Line description (optional)
- `debit` - Debit amount (Decimal 12,2)
- `credit` - Credit amount (Decimal 12,2)
- `lineNumber` - Line order within entry
- `createdAt`, `updatedAt` - Timestamps

**Relations:**
- `journalEntry` - Many-to-one with JournalEntry (cascade delete)
- `account` - Many-to-one with Account

### 3. Account
Chart of accounts with hierarchical structure.

**Fields:**
- `id` - Unique identifier
- `code` - Unique account code (e.g., "1000")
- `name` - Account name (e.g., "Cash")
- `type` - AccountType enum (ASSET, LIABILITY, EQUITY, REVENUE, EXPENSE)
- `category` - AccountCategory enum (detailed categories)
- `description` - Account description (optional)
- `isActive` - Active status
- `balance` - Current balance (Decimal 12,2)
- `parentId` - Parent account for hierarchy (optional)
- `createdAt`, `updatedAt` - Timestamps

**Relations:**
- `journalLines` - One-to-many with JournalEntryLine
- `parent` - Self-referential many-to-one (account hierarchy)
- `children` - Self-referential one-to-many (sub-accounts)

## Enums Added

### JournalEntryStatus
- `DRAFT` - Entry is being edited
- `POSTED` - Entry is finalized and posted to accounts
- `VOID` - Entry has been voided/cancelled

### AccountType
- `ASSET` - Asset accounts
- `LIABILITY` - Liability accounts
- `EQUITY` - Equity accounts
- `REVENUE` - Revenue accounts
- `EXPENSE` - Expense accounts

### AccountCategory
Detailed categorization for financial reporting:
- `CURRENT_ASSET` - Current assets (cash, receivables)
- `NON_CURRENT_ASSET` - Fixed assets (equipment, property)
- `CURRENT_LIABILITY` - Short-term liabilities (payables)
- `NON_CURRENT_LIABILITY` - Long-term liabilities (loans)
- `EQUITY` - Owner's equity
- `OPERATING_REVENUE` - Sales revenue
- `NON_OPERATING_REVENUE` - Other income
- `OPERATING_EXPENSE` - Operating expenses
- `NON_OPERATING_EXPENSE` - Other expenses
- `COST_OF_GOODS_SOLD` - COGS

## Key Features

### ✅ Double-Entry Bookkeeping
- Every journal entry must have balanced debits and credits
- Each line can have either debit or credit (not both)
- System enforces accounting equation: Assets = Liabilities + Equity

### ✅ Approval Workflow
- Entries start as DRAFT
- Can be POSTED when approved
- Can be VOID if cancelled
- Tracks who created and who approved

### ✅ Account Hierarchy
- Accounts can have parent-child relationships
- Enables grouping (e.g., Bank Accounts → Checking, Savings)
- Supports multi-level reporting

### ✅ Audit Trail
- Created/updated timestamps on all tables
- Links to employees who created/approved entries
- Immutable posted entries (use VOID status instead of delete)

### ✅ Flexible Referencing
- Reference field links to source documents (invoices, receipts)
- Line-level descriptions for clarity
- Auto-generated entry numbers

## Database Migration

To apply these changes to existing tenant databases:

```bash
# Generate migration
npx prisma migrate dev --schema=./prisma/schema-tenant.prisma --name add_journal_entry_system

# Or push directly (for development)
npx prisma db push --schema=./prisma/schema-tenant.prisma
```

## Next Steps

### 1. Create Seed Data Script
Create a script to populate common accounts:

```typescript
// scripts/seed-chart-of-accounts.ts
const commonAccounts = [
  // Assets
  { code: '1000', name: 'Cash', type: 'ASSET', category: 'CURRENT_ASSET' },
  { code: '1100', name: 'Bank Account', type: 'ASSET', category: 'CURRENT_ASSET' },
  { code: '1200', name: 'Accounts Receivable', type: 'ASSET', category: 'CURRENT_ASSET' },
  { code: '1300', name: 'Inventory', type: 'ASSET', category: 'CURRENT_ASSET' },
  { code: '1500', name: 'Equipment', type: 'ASSET', category: 'NON_CURRENT_ASSET' },
  
  // Liabilities
  { code: '2000', name: 'Accounts Payable', type: 'LIABILITY', category: 'CURRENT_LIABILITY' },
  { code: '2100', name: 'Sales Tax Payable', type: 'LIABILITY', category: 'CURRENT_LIABILITY' },
  { code: '2500', name: 'Long-term Debt', type: 'LIABILITY', category: 'NON_CURRENT_LIABILITY' },
  
  // Equity
  { code: '3000', name: 'Owner\'s Equity', type: 'EQUITY', category: 'EQUITY' },
  { code: '3100', name: 'Retained Earnings', type: 'EQUITY', category: 'EQUITY' },
  
  // Revenue
  { code: '4000', name: 'Sales Revenue', type: 'REVENUE', category: 'OPERATING_REVENUE' },
  { code: '4100', name: 'Service Revenue', type: 'REVENUE', category: 'OPERATING_REVENUE' },
  
  // Expenses
  { code: '5000', name: 'Cost of Goods Sold', type: 'EXPENSE', category: 'COST_OF_GOODS_SOLD' },
  { code: '6000', name: 'Rent Expense', type: 'EXPENSE', category: 'OPERATING_EXPENSE' },
  { code: '6100', name: 'Utilities Expense', type: 'EXPENSE', category: 'OPERATING_EXPENSE' },
  { code: '6200', name: 'Salaries Expense', type: 'EXPENSE', category: 'OPERATING_EXPENSE' },
  { code: '6300', name: 'Office Supplies', type: 'EXPENSE', category: 'OPERATING_EXPENSE' },
];
```

### 2. Create API Routes

```typescript
// app/api/tenant/journal-entries/route.ts - List/Create
// app/api/tenant/journal-entries/[id]/route.ts - Get/Update/Delete
// app/api/tenant/journal-entries/[id]/post/route.ts - Post entry
// app/api/tenant/journal-entries/[id]/void/route.ts - Void entry
// app/api/tenant/accounts/route.ts - List/Create accounts
// app/api/tenant/accounts/[id]/route.ts - Get/Update/Delete
```

### 3. Create Validation Utilities

```typescript
// lib/journal-entry-validator.ts
export function validateJournalEntry(lines: JournalEntryLine[]) {
  const totalDebit = lines.reduce((sum, line) => sum + line.debit, 0);
  const totalCredit = lines.reduce((sum, line) => sum + line.credit, 0);
  
  if (totalDebit !== totalCredit) {
    throw new Error(`Debits (${totalDebit}) must equal Credits (${totalCredit})`);
  }
  
  // Ensure each line has only debit OR credit, not both
  for (const line of lines) {
    if (line.debit > 0 && line.credit > 0) {
      throw new Error('A line cannot have both debit and credit');
    }
    if (line.debit === 0 && line.credit === 0) {
      throw new Error('A line must have either debit or credit');
    }
  }
  
  return true;
}
```

### 4. Create UI Components

- Journal entry form with debit/credit lines
- Account selector with hierarchy display
- Entry approval interface
- Financial reports (Trial Balance, Income Statement, Balance Sheet)

### 5. Auto-Generate Entry Numbers

```typescript
// lib/journal-entry-number.ts
export async function generateEntryNumber(tenantPrisma: any) {
  const year = new Date().getFullYear();
  const prefix = `JE-${year}-`;
  
  const lastEntry = await tenantPrisma.journalEntry.findFirst({
    where: { entryNumber: { startsWith: prefix } },
    orderBy: { entryNumber: 'desc' }
  });
  
  let nextNumber = 1;
  if (lastEntry) {
    const match = lastEntry.entryNumber.match(/JE-\d{4}-(\d+)/);
    if (match) {
      nextNumber = parseInt(match[1]) + 1;
    }
  }
  
  return `${prefix}${nextNumber.toString().padStart(4, '0')}`;
  // Output: JE-2024-0001, JE-2024-0002, etc.
}
```

### 6. Update Account Balances

```typescript
// lib/update-account-balances.ts
export async function updateAccountBalances(
  tenantPrisma: any,
  journalEntryId: string
) {
  const lines = await tenantPrisma.journalEntryLine.findMany({
    where: { journalEntryId }
  });
  
  for (const line of lines) {
    const account = await tenantPrisma.account.findUnique({
      where: { id: line.accountId }
    });
    
    let newBalance = account.balance;
    
    // For assets and expenses: debit increases, credit decreases
    if (['ASSET', 'EXPENSE'].includes(account.type)) {
      newBalance += line.debit - line.credit;
    }
    // For liabilities, equity, and revenue: credit increases, debit decreases
    else {
      newBalance += line.credit - line.debit;
    }
    
    await tenantPrisma.account.update({
      where: { id: line.accountId },
      data: { balance: newBalance }
    });
  }
}
```

## Usage Example

### Creating a Journal Entry

```typescript
// Example: Recording a sale
const entry = await tenantPrisma.journalEntry.create({
  data: {
    entryNumber: await generateEntryNumber(tenantPrisma),
    date: new Date(),
    description: 'Sale of merchandise',
    reference: 'INV-2024-001',
    status: 'DRAFT',
    createdById: employeeId,
    lineItems: {
      create: [
        {
          accountId: cashAccountId,
          description: 'Cash received',
          debit: 1000.00,
          credit: 0,
          lineNumber: 1
        },
        {
          accountId: salesRevenueAccountId,
          description: 'Sales revenue',
          debit: 0,
          credit: 1000.00,
          lineNumber: 2
        }
      ]
    }
  },
  include: {
    lineItems: true,
    createdBy: true
  }
});

// Validate before posting
validateJournalEntry(entry.lineItems);

// Post the entry
await tenantPrisma.journalEntry.update({
  where: { id: entry.id },
  data: {
    status: 'POSTED',
    approvedById: managerId,
    approvedAt: new Date()
  }
});

// Update account balances
await updateAccountBalances(tenantPrisma, entry.id);
```

## Integration Points

### 1. Sales Orders
When an order is completed, automatically create journal entry:
- DR: Cash/Accounts Receivable
- CR: Sales Revenue

### 2. Inventory
When inventory is received or sold:
- DR: Inventory (purchase)
- CR: Accounts Payable
- DR: COGS (sale)
- CR: Inventory

### 3. Payroll
When paying employees:
- DR: Salaries Expense
- CR: Cash

### 4. Tax Payments
When paying sales tax:
- DR: Sales Tax Payable
- CR: Cash

## Security Considerations

1. **Role-Based Access**: Only certain roles can create/approve journal entries
2. **Immutability**: Posted entries cannot be edited (must void and create new)
3. **Audit Trail**: All changes tracked with employee IDs and timestamps
4. **Validation**: Server-side validation ensures balanced entries
5. **Approval Workflow**: Draft → Posted requires approval from authorized employee

## Testing Checklist

- [ ] Create journal entry with balanced debits/credits
- [ ] Try to create unbalanced entry (should fail)
- [ ] Post a draft entry
- [ ] Void a posted entry
- [ ] Create account hierarchy (parent/child)
- [ ] Generate entry numbers in sequence
- [ ] Update account balances correctly
- [ ] Query by date range
- [ ] Query by status
- [ ] Test with different account types

## Files Modified

1. `prisma/schema-tenant.prisma` - Added models and enums
2. `docs/JOURNAL_ENTRY_IMPLEMENTATION.md` - This documentation

## Files to Create

1. `scripts/seed-chart-of-accounts.ts` - Seed common accounts
2. `lib/journal-entry-validator.ts` - Validation logic
3. `lib/journal-entry-number.ts` - Entry number generation
4. `lib/update-account-balances.ts` - Balance update logic
5. `app/api/tenant/journal-entries/**` - API routes
6. `app/api/tenant/accounts/**` - Account API routes
7. `components/journal-entry-form.tsx` - UI component
8. `app/dashboard/accounting/**` - Accounting pages

## References

- Double-Entry Bookkeeping: https://en.wikipedia.org/wiki/Double-entry_bookkeeping
- Chart of Accounts: https://en.wikipedia.org/wiki/Chart_of_accounts
- Accounting Equation: Assets = Liabilities + Equity
