# Journal Entry System - Quick Reference

## 📋 Overview
A complete double-entry accounting system has been added to your POS SaaS application, enabling proper financial tracking and reporting.

## ✅ What Was Implemented

### 1. Database Schema (`prisma/schema-tenant.prisma`)
- ✅ **JournalEntry** model - Main entries with approval workflow
- ✅ **JournalEntryLine** model - Individual debit/credit lines
- ✅ **Account** model - Chart of accounts with hierarchy
- ✅ **JournalEntryStatus** enum (DRAFT, POSTED, VOID)
- ✅ **AccountType** enum (ASSET, LIABILITY, EQUITY, REVENUE, EXPENSE)
- ✅ **AccountCategory** enum (detailed categories for reporting)
- ✅ Employee relations for created/approved entries

### 2. Utility Libraries

#### `lib/journal-entry-validator.ts`
- ✅ `validateJournalEntry()` - Ensures debits = credits
- ✅ `validateAccount()` - Checks account exists and is active
- ✅ `validateJournalEntryAccounts()` - Validates all accounts in entry
- ✅ `validateEntryDate()` - Prevents future dates
- ✅ `validateCanModifyEntry()` - Checks if entry can be edited
- ✅ `validateCanPostEntry()` - Checks if entry can be posted
- ✅ `validateCanVoidEntry()` - Checks if entry can be voided
- ✅ `validateCreateJournalEntry()` - Complete validation

#### `lib/journal-entry-number.ts`
- ✅ `generateJournalEntryNumber()` - Auto-generates sequential numbers (JE-2024-0001)
- ✅ `validateEntryNumberFormat()` - Validates format
- ✅ `parseEntryNumber()` - Extracts components
- ✅ `isEntryNumberUnique()` - Checks uniqueness

#### `lib/update-account-balances.ts`
- ✅ `updateAccountBalances()` - Updates balances when posting/voiding
- ✅ `calculateBalanceChange()` - Calculates balance change by account type
- ✅ `recalculateAccountBalance()` - Recalculates from scratch
- ✅ `recalculateAllAccountBalances()` - Fixes all balances
- ✅ `getAccountActivity()` - Gets debits/credits for date range
- ✅ `validateAccountingEquation()` - Checks Assets = Liabilities + Equity

### 3. Scripts

#### `scripts/add-journal-entry-tables.ts`
- ✅ Migrates ALL tenant databases at once
- ✅ Creates journal entry tables, enums, and indexes
- ✅ Skips tenants already migrated
- ✅ Provides migration summary

#### `scripts/seed-chart-of-accounts.ts`
- ✅ Seeds 50+ standard accounts
- ✅ Creates account hierarchy (parent/child relationships)
- ✅ Organized by account type (Assets, Liabilities, Equity, Revenue, Expenses)
- ✅ Prevents duplicate seeding

### 4. Documentation
- ✅ `docs/JOURNAL_ENTRY_IMPLEMENTATION.md` - Complete implementation guide
- ✅ `docs/JOURNAL_ENTRY_QUICK_REF.md` - This quick reference

## 🚀 Getting Started

### Step 1: Apply Database Changes

```bash
# Option A: Update ALL existing tenant databases at once (RECOMMENDED)
npx tsx scripts/add-journal-entry-tables.ts

# Option B: Generate Prisma client and push to a single database manually
npx prisma generate --schema=./prisma/schema-tenant.prisma
npx prisma db push --schema=./prisma/schema-tenant.prisma

# Option C: Create a migration for version control
npx prisma migrate dev --schema=./prisma/schema-tenant.prisma --name add_journal_entry_system
```

### Step 2: Seed Chart of Accounts

```bash
# For a specific tenant database
TENANT_DATABASE_URL="postgresql://user:pass@host:5432/tenant_db_name" npx tsx scripts/seed-chart-of-accounts.ts
```

### Step 3: Verify Installation

```sql
-- Check if tables exist
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
  AND table_name IN ('journal_entries', 'journal_entry_lines', 'accounts');

-- Check account count
SELECT type, COUNT(*) 
FROM accounts 
GROUP BY type;
```

## 📖 Usage Examples

### Creating a Journal Entry

```typescript
import { generateJournalEntryNumber } from '@/lib/journal-entry-number'
import { validateCreateJournalEntry } from '@/lib/journal-entry-validator'
import { updateAccountBalances } from '@/lib/update-account-balances'

// 1. Prepare entry data
const entryData = {
  date: new Date(),
  description: 'Sale of merchandise',
  reference: 'INV-2024-001',
  lines: [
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

// 2. Validate
await validateCreateJournalEntry(entryData, tenantPrisma)

// 3. Generate entry number
const entryNumber = await generateJournalEntryNumber(tenantPrisma)

// 4. Create entry
const entry = await tenantPrisma.journalEntry.create({
  data: {
    entryNumber,
    date: entryData.date,
    description: entryData.description,
    reference: entryData.reference,
    status: 'DRAFT',
    createdById: employeeId,
    lineItems: {
      create: entryData.lines
    }
  },
  include: {
    lineItems: true,
    createdBy: true
  }
})
```

### Posting an Entry

```typescript
// 1. Validate can post
validateCanPostEntry(entry.status)

// 2. Update status
await tenantPrisma.journalEntry.update({
  where: { id: entry.id },
  data: {
    status: 'POSTED',
    approvedById: managerId,
    approvedAt: new Date()
  }
})

// 3. Update account balances
await updateAccountBalances(tenantPrisma, entry.id, 'post')
```

### Voiding an Entry

```typescript
// 1. Validate can void
validateCanVoidEntry(entry.status)

// 2. Update status
await tenantPrisma.journalEntry.update({
  where: { id: entry.id },
  data: {
    status: 'VOID'
  }
})

// 3. Reverse balances
await updateAccountBalances(tenantPrisma, entry.id, 'void')
```

### Querying Accounts

```typescript
// Get all active accounts
const accounts = await tenantPrisma.account.findMany({
  where: { isActive: true },
  orderBy: { code: 'asc' }
})

// Get account hierarchy
const parentAccounts = await tenantPrisma.account.findMany({
  where: { parentId: null, isActive: true },
  include: {
    children: {
      where: { isActive: true },
      orderBy: { code: 'asc' }
    }
  },
  orderBy: { code: 'asc' }
})

// Get account activity
import { getAccountActivity } from '@/lib/update-account-balances'

const activity = await getAccountActivity(
  tenantPrisma,
  accountId,
  new Date('2024-01-01'),
  new Date('2024-12-31')
)
```

## 🎯 Next Steps

### 1. Create API Routes

```
app/api/tenant/
├── journal-entries/
│   ├── route.ts              # GET (list), POST (create)
│   └── [id]/
│       ├── route.ts          # GET, PATCH, DELETE
│       ├── post/route.ts     # POST entry
│       └── void/route.ts     # POST void
└── accounts/
    ├── route.ts              # GET (list), POST (create)
    └── [id]/
        └── route.ts          # GET, PATCH, DELETE
```

### 2. Create UI Components

```
components/
├── journal-entry-form.tsx
├── journal-entry-list.tsx
├── account-selector.tsx
└── financial-reports/
    ├── trial-balance.tsx
    ├── income-statement.tsx
    └── balance-sheet.tsx
```

### 3. Add Dashboard Pages

```
app/dashboard/
└── accounting/
    ├── journal-entries/
    │   ├── page.tsx          # List all entries
    │   ├── new/page.tsx      # Create new entry
    │   └── [id]/page.tsx     # View/edit entry
    ├── accounts/
    │   ├── page.tsx          # Chart of accounts
    │   └── [id]/page.tsx     # Account detail
    └── reports/
        ├── trial-balance/page.tsx
        ├── income-statement/page.tsx
        └── balance-sheet/page.tsx
```

## 🔒 Security Considerations

1. **Role-Based Access**: Add journal entry permissions to RBAC system
2. **Immutability**: Posted entries cannot be edited (must void and create new)
3. **Audit Trail**: All changes tracked with employee IDs and timestamps
4. **Validation**: Server-side validation ensures balanced entries
5. **Approval Workflow**: Require approval for posting entries

## 📊 Common Account Codes

| Code | Account Name | Type | Usage |
|------|--------------|------|-------|
| 1010 | Cash on Hand | Asset | Cash in registers |
| 1020 | Bank Account | Asset | Business checking |
| 1200 | Accounts Receivable | Asset | Customer invoices |
| 1300 | Inventory | Asset | Products for sale |
| 2000 | Accounts Payable | Liability | Supplier invoices |
| 2100 | Sales Tax Payable | Liability | Collected sales tax |
| 3000 | Owner's Equity | Equity | Owner investment |
| 4000 | Sales Revenue | Revenue | Product sales |
| 5000 | Cost of Goods Sold | Expense | Product costs |
| 6000 | Salaries | Expense | Employee wages |

## 🐛 Troubleshooting

### Issue: Entry won't post
**Check:**
- Is status DRAFT?
- Do debits equal credits?
- Are all accounts active?
- Does employee have permission?

### Issue: Balances incorrect
**Solution:**
```typescript
import { recalculateAccountBalance } from '@/lib/update-account-balances'
await recalculateAccountBalance(tenantPrisma, accountId)
```

### Issue: Accounting equation doesn't balance
**Check:**
```typescript
import { validateAccountingEquation } from '@/lib/update-account-balances'
const result = await validateAccountingEquation(tenantPrisma)
console.log(result)
```

## 📚 Resources

- [Double-Entry Bookkeeping](https://en.wikipedia.org/wiki/Double-entry_bookkeeping)
- [Chart of Accounts](https://en.wikipedia.org/wiki/Chart_of_accounts)
- [Accounting Equation](https://en.wikipedia.org/wiki/Accounting_equation)
- `docs/JOURNAL_ENTRY_IMPLEMENTATION.md` - Detailed documentation

## ✉️ Files Created/Modified

### Created:
- ✅ `lib/journal-entry-validator.ts` - Validation utilities
- ✅ `lib/journal-entry-number.ts` - Entry number generator
- ✅ `lib/update-account-balances.ts` - Balance management
- ✅ `scripts/add-journal-entry-tables.ts` - Migrate all tenant databases
- ✅ `scripts/seed-chart-of-accounts.ts` - Seed script
- ✅ `docs/JOURNAL_ENTRY_IMPLEMENTATION.md` - Full documentation
- ✅ `docs/JOURNAL_ENTRY_QUICK_REF.md` - This file

### Modified:
- ✅ `prisma/schema-tenant.prisma` - Added JournalEntry, JournalEntryLine, Account models
- ✅ Employee model - Added journal entry relations

## 🎉 Summary

You now have a complete double-entry accounting system with:
- ✅ 3 new database models (JournalEntry, JournalEntryLine, Account)
- ✅ 3 new enums (JournalEntryStatus, AccountType, AccountCategory)
- ✅ 3 utility libraries (validator, number generator, balance updater)
- ✅ 2 migration scripts (migrate tables, seed accounts)
- ✅ Full documentation and quick reference

**Ready to use!** Just run the migration script to update all tenant databases:

```bash
# Step 1: Migrate all tenant databases (adds tables)
npx tsx scripts/add-journal-entry-tables.ts

# Step 2: Seed chart of accounts for each tenant
TENANT_DATABASE_URL="postgresql://..." npx tsx scripts/seed-chart-of-accounts.ts
```

🚀
