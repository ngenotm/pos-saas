# Invoice Tables Migration - Quick Reference

## 🚀 Quick Start

### Run Migration
```bash
# Windows (easiest)
migrate-invoices.bat

# PowerShell
.\migrate-invoices.ps1

# Direct
npx tsx scripts/migrate-invoice-tables-to-existing.ts
```

## ✅ What Gets Created

### Tables
- ✅ `invoices` - Main invoice table (60+ fields)
- ✅ `invoice_items` - Line items
- ✅ `invoice_payments` - Payment records

### Enum Types
- ✅ `InvoiceStatus` - 8 statuses
- ✅ `InvoicePaymentStatus` - 5 payment statuses

### RBAC
- ✅ Invoices module (sortOrder: 12)
- ✅ Permissions for 4 roles

## 📊 Quick Verification

```sql
-- Check tables exist
SELECT count(*) FROM information_schema.tables 
WHERE table_name IN ('invoices', 'invoice_items', 'invoice_payments');
-- Should return: 3

-- Check module registered
SELECT name, "displayName" FROM modules WHERE name = 'invoices';
-- Should return: 1 row

-- Check permissions
SELECT count(*) FROM role_modules rm
JOIN modules m ON rm."moduleId" = m.id
WHERE m.name = 'invoices';
-- Should return: 4 (Administrator, Store Manager, Cashier, Sales Associate)
```

## 🔧 Troubleshooting

| Issue | Solution |
|-------|----------|
| "Table already exists" | Normal - script is idempotent |
| "Module already exists" | Normal - will be skipped |
| Foreign key errors | Check prerequisite tables exist |
| Permission denied | Check database user privileges |

## 📋 Permissions Matrix

| Role | Read | Write | Delete | Admin |
|------|------|-------|--------|-------|
| Administrator | ✅ | ✅ | ✅ | ✅ |
| Store Manager | ✅ | ✅ | ✅ | ❌ |
| Cashier | ✅ | ✅ | ❌ | ❌ |
| Sales Associate | ✅ | ✅ | ❌ | ❌ |

## 🔄 Next Steps After Migration

1. Restart dev server: `npm run dev`
2. Navigate to: `/dashboard/invoices`
3. Create test invoice
4. Verify permissions work

## 📚 Full Documentation

See `docs/INVOICE_MIGRATION_GUIDE.md` for complete documentation.

## ⚠️ Important Notes

- **Idempotent**: Safe to run multiple times
- **Transaction-based**: All-or-nothing per tenant
- **Non-destructive**: Only adds new tables
- **Rollback safe**: Uses transactions

## 🎯 Success Indicators

After migration, you should see:
```
============================================================
📈 MIGRATION SUMMARY
============================================================
✅ Successful: X
❌ Failed: 0
📊 Total: X
============================================================

🎉 All migrations completed successfully!
```

## 📞 Need Help?

1. Check error logs in terminal output
2. Review `docs/INVOICE_MIGRATION_GUIDE.md`
3. Verify database connectivity
4. Check Prisma schema matches database
