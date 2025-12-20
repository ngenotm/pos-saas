# Quick Reference: Cash Drawer Session Migration

## 🚀 Quick Start

### Run Migration (Choose One)

```bash
# Option 1: npm script (recommended)
npm run migrate:cash-drawer-session

# Option 2: PowerShell
.\add-cash-drawer-session-to-orders.ps1

# Option 3: Batch file
add-cash-drawer-session-to-orders.bat

# Option 4: Direct
npx tsx scripts/add-cash-drawer-session-to-orders.ts
```

## 📋 What Gets Changed

| Change | Description | Safe? |
|--------|-------------|-------|
| Add Column | `orders.cashDrawerSessionId TEXT NULL` | ✅ Yes - Nullable |
| Add Index | `orders_cashDrawerSessionId_idx` | ✅ Yes - IF NOT EXISTS |
| Add FK | `orders → cash_drawer_sessions` | ✅ Yes - Conditional |

## ✅ Pre-Flight Checklist

- [ ] Database backup created
- [ ] `cash_drawer_sessions` table exists
- [ ] Node.js and npm installed
- [ ] Database connection working
- [ ] No pending migrations

## 🔍 Quick Verification

```sql
-- Check all changes in one query
SELECT 
  (SELECT COUNT(*) FROM information_schema.columns 
   WHERE table_name = 'orders' AND column_name = 'cashDrawerSessionId') as column_exists,
  (SELECT COUNT(*) FROM pg_indexes 
   WHERE tablename = 'orders' AND indexname = 'orders_cashDrawerSessionId_idx') as index_exists,
  (SELECT COUNT(*) FROM pg_constraint 
   WHERE conname = 'orders_cashDrawerSessionId_fkey') as fk_exists;
```

Expected: `column_exists: 1, index_exists: 1, fk_exists: 1`

## ⚡ Quick Rollback

```sql
-- Run these in order
ALTER TABLE orders DROP CONSTRAINT IF EXISTS "orders_cashDrawerSessionId_fkey";
DROP INDEX IF EXISTS "orders_cashDrawerSessionId_idx";
ALTER TABLE orders DROP COLUMN IF EXISTS "cashDrawerSessionId";
```

## 🐛 Common Issues

| Error | Quick Fix |
|-------|-----------|
| `cash_drawer_sessions does not exist` | Run full schema sync first |
| `column already exists` | Already migrated - skip |
| `permission denied` | Grant ALTER privileges |
| `connection timeout` | Check database connectivity |

## 📊 Expected Results

```
✅ Successful: X
❌ Failed: 0
📦 Total: X tenants
```

## 📞 Need Help?

See full documentation: `MIGRATION_CASH_DRAWER_SESSION.md`

---
**Quick Tip**: This migration is idempotent - safe to run multiple times!
