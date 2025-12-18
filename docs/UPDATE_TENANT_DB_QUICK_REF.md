# Quick Reference: Update Current Tenant Databases

## 🚀 Quick Start

### Easiest Way
```batch
# Double-click this file:
update-current-tenant-db.bat
```

### Command Line
```bash
npx tsx scripts/update-current-tenant-db.ts
```

### PowerShell
```powershell
.\scripts\update-current-tenant-db.ps1
```

## ✨ What Gets Updated

- ✅ `variantCombinationId` column → `purchase_order_items` table
- ✅ Foreign key → `product_variant_combinations` table
- ✅ Index for query performance
- ✅ All other pending migrations

## 🎯 When to Use

- ✅ After deploying schema changes
- ✅ Before using variant tracking in POs
- ✅ Setting up existing tenant environment
- ❌ NOT needed for new tenants (auto-included)

## 📊 Expected Output

```
Found 27 tenant(s)

✅ Successfully updated: Store 23
✅ Successfully updated: Store 24
[... more ...]

Update Summary:
  Total tenants: 27
  ✅ Successful: 27
  ❌ Failed: 0

🎉 All tenant databases updated successfully!
```

## ✅ Verify Update

```sql
-- Check column exists
SELECT column_name 
FROM information_schema.columns
WHERE table_name = 'purchase_order_items'
  AND column_name = 'variantCombinationId';

-- Should return: variantCombinationId
```

## 🔧 Troubleshooting

### Issue: tsx not found
```bash
npm install -g tsx
```

### Issue: Connection failed
- Check database server is running
- Verify credentials in main database
- Test connection manually

### Issue: Permission denied
```sql
GRANT ALTER ON TABLE purchase_order_items TO [db_user];
```

## 📚 Full Documentation

See: `docs/UPDATE_CURRENT_TENANT_DB_GUIDE.md`

## 🔄 Related Scripts

| Script | Purpose |
|--------|---------|
| `update-current-tenant-db.ts` | Update with variantCombinationId |
| `migrate-tenant-databases.ts` | Full tenant migration |
| `migrate-tenant-db.ts` | Purchase order migrations |

**Note:** All scripts apply ALL pending migrations - you can use any of them!

## 🎉 After Update

1. ✅ Test purchase order with variants
2. ✅ Verify inventory tracking
3. ✅ Check convert-to-bill functionality
4. ✅ Review any custom queries

---

**Quick Tip:** This is safe to run multiple times. It checks if changes already exist before applying them.
