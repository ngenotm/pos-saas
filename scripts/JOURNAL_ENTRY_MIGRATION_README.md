# Journal Entry Migration Scripts

## Overview
Scripts to add the journal entry accounting system to your tenant databases.

## Scripts

### 1. `add-journal-entry-tables.ts` - Migrate All Tenant Databases

Automatically updates ALL existing tenant databases with the new journal entry tables.

**What it does:**
- ✅ Creates 3 new ENUM types (JournalEntryStatus, AccountType, AccountCategory)
- ✅ Creates `accounts` table with indexes
- ✅ Creates `journal_entries` table with indexes
- ✅ Creates `journal_entry_lines` table with indexes
- ✅ Skips tenants already migrated (idempotent)
- ✅ Provides detailed progress and summary

**Usage:**
```bash
npx tsx scripts/add-journal-entry-tables.ts
```

**Output:**
```
🚀 Starting Tenant Database Migration
   Adding Journal Entry System Tables
============================================================
📋 Fetching all tenants...
✅ Found 5 tenant(s)

🔄 Migrating tenant: Acme Corp (abc123)
  📝 Creating ENUM types...
  ✅ ENUM types created
  📝 Creating accounts table...
  ✅ accounts table created
  📝 Creating journal_entries table...
  ✅ journal_entries table created
  📝 Creating journal_entry_lines table...
  ✅ journal_entry_lines table created
  ✅ Successfully migrated tenant: Acme Corp

...

============================================================
📊 Migration Summary:
   Total tenants: 5
   ✅ Successfully migrated: 5
   ⏭️  Skipped (already migrated): 0
   ❌ Failed: 0
============================================================
```

### 2. `seed-chart-of-accounts.ts` - Seed Standard Accounts

Seeds a tenant database with 50+ standard accounts organized by type.

**What it seeds:**
- Assets (Cash, Bank Accounts, Receivables, Inventory, Equipment)
- Liabilities (Payables, Tax Payable, Loans)
- Equity (Owner's Equity, Retained Earnings)
- Revenue (Sales, Service Revenue, Other Income)
- Expenses (COGS, Operating Expenses, Salaries, Rent, etc.)

**Account hierarchy:**
- Parent accounts (e.g., "Cash and Cash Equivalents")
- Child accounts (e.g., "Cash on Hand", "Bank Account - Checking")

**Usage:**
```bash
# For a specific tenant database
TENANT_DATABASE_URL="postgresql://user:pass@host:5432/tenant_db_name" npx tsx scripts/seed-chart-of-accounts.ts
```

**Output:**
```
🚀 Starting Chart of Accounts Seed Script
============================================================
🌱 Seeding Chart of Accounts...
📊 Total accounts to create: 52
📝 Creating parent accounts...
  ✅ Created: 1000 - Cash and Cash Equivalents
  ✅ Created: 1200 - Accounts Receivable
  ...
📝 Creating child accounts...
  ✅ Created: 1010 - Cash on Hand (parent: 1000)
  ✅ Created: 1020 - Bank Account - Checking (parent: 1000)
  ...

✅ Successfully seeded 52 accounts!

📊 Account Summary:
  Assets: 11
  Liabilities: 6
  Equity: 3
  Revenue: 5
  Expenses: 27
============================================================
```

## Migration Workflow

### Step-by-Step Guide

#### 1. Backup Your Databases (Recommended)
```bash
# Backup before migration
pg_dump -U user -d tenant_db_name > backup_before_migration.sql
```

#### 2. Run Table Migration
```bash
# Migrate all tenant databases at once
npx tsx scripts/add-journal-entry-tables.ts
```

This will:
- Find all tenants in your main database
- Create journal entry tables in each tenant database
- Skip already migrated databases
- Report success/failure for each tenant

#### 3. Seed Chart of Accounts (Per Tenant)
```bash
# Get tenant database URLs from your main database
# Then seed each one

TENANT_DATABASE_URL="postgresql://user:pass@host:5432/tenant_1" npx tsx scripts/seed-chart-of-accounts.ts
TENANT_DATABASE_URL="postgresql://user:pass@host:5432/tenant_2" npx tsx scripts/seed-chart-of-accounts.ts
# ... repeat for each tenant
```

#### 4. Verify Migration
```sql
-- Connect to a tenant database
\c tenant_db_name

-- Check tables exist
\dt journal_entries
\dt journal_entry_lines
\dt accounts

-- Check account count
SELECT type, COUNT(*) FROM accounts GROUP BY type;
```

Expected output:
```
     type      | count 
---------------+-------
 ASSET         |    11
 LIABILITY     |     6
 EQUITY        |     3
 REVENUE       |     5
 EXPENSE       |    27
```

## Troubleshooting

### Issue: "relation already exists"
**Cause:** Tables already exist in the database
**Solution:** This is normal! The script skips already migrated databases.

### Issue: "foreign key constraint violation"
**Cause:** Employees table doesn't exist
**Solution:** Run tenant database migrations first:
```bash
npx tsx scripts/migrate-tenant-databases.ts
```

### Issue: Permission denied
**Cause:** Database user doesn't have CREATE privileges
**Solution:** Grant necessary permissions:
```sql
GRANT CREATE ON DATABASE tenant_db_name TO your_user;
```

### Issue: Connection timeout
**Cause:** Too many simultaneous connections
**Solution:** The script processes tenants sequentially to avoid this.

## Rollback

If you need to rollback the changes:

```sql
-- Connect to tenant database
\c tenant_db_name

-- Drop tables (in reverse order due to foreign keys)
DROP TABLE IF EXISTS journal_entry_lines CASCADE;
DROP TABLE IF EXISTS journal_entries CASCADE;
DROP TABLE IF EXISTS accounts CASCADE;

-- Drop enums
DROP TYPE IF EXISTS "JournalEntryStatus" CASCADE;
DROP TYPE IF EXISTS "AccountType" CASCADE;
DROP TYPE IF EXISTS "AccountCategory" CASCADE;
```

## Testing

### Test on a Single Tenant First

1. Create a test tenant
2. Run migration on that tenant only
3. Verify tables created correctly
4. Seed accounts
5. Test creating a journal entry
6. If all works, proceed with other tenants

### SQL to Test Migration Success

```sql
-- Count tables
SELECT COUNT(*) FROM information_schema.tables 
WHERE table_schema = 'public' 
  AND table_name IN ('journal_entries', 'journal_entry_lines', 'accounts');
-- Should return: 3

-- Count indexes
SELECT tablename, COUNT(*) as index_count 
FROM pg_indexes 
WHERE tablename IN ('journal_entries', 'journal_entry_lines', 'accounts')
GROUP BY tablename;

-- Check enums exist
SELECT typname FROM pg_type 
WHERE typname IN ('JournalEntryStatus', 'AccountType', 'AccountCategory');
-- Should return: 3 rows
```

## Performance Considerations

- **Migration time**: ~2-5 seconds per tenant
- **Disk space**: ~50KB per tenant for empty tables
- **With 50 accounts**: ~100KB per tenant
- **Connection pooling**: Script uses one connection per tenant, sequential processing

## Security Notes

- ✅ Uses foreign keys to maintain referential integrity
- ✅ Indexes on frequently queried columns
- ✅ No data migration (only DDL)
- ✅ Idempotent (safe to run multiple times)
- ✅ Transactions not needed (DDL auto-commits in PostgreSQL)

## Next Steps After Migration

1. ✅ Create API routes for journal entries
2. ✅ Create API routes for accounts
3. ✅ Build UI components
4. ✅ Add RBAC permissions for accounting module
5. ✅ Create financial reports (Trial Balance, Income Statement, Balance Sheet)

## Related Documentation

- `docs/JOURNAL_ENTRY_IMPLEMENTATION.md` - Complete implementation guide
- `docs/JOURNAL_ENTRY_QUICK_REF.md` - Quick reference
- `lib/journal-entry-validator.ts` - Validation utilities
- `lib/journal-entry-number.ts` - Entry number generator
- `lib/update-account-balances.ts` - Balance management

## Support

If you encounter issues:
1. Check the error message in the script output
2. Verify database connectivity
3. Check database user permissions
4. Review the troubleshooting section above
5. Check tenant database logs

---

**Last Updated:** December 6, 2025
