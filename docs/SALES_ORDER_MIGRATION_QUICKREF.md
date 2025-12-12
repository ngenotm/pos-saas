# Sales Order Migration - Quick Reference

## Quick Start

Run one of these commands to add sales order tables to all existing tenant databases:

### Windows (Batch)
```cmd
migrate-sales-order-tables.bat
```

### PowerShell
```powershell
.\migrate-sales-order-tables.ps1
```

### Direct
```bash
npx tsx scripts/migrate-sales-order-tables.ts
```

## What Gets Added

### Tables Created
1. ✅ `sales_orders` - Main sales order document
2. ✅ `sales_order_items` - Line items with delivery tracking
3. ✅ `sales_order_item_taxes` - Tax details per item

### Enum Created
- ✅ `SalesOrderStatus` - 8 status values (DRAFT → CLOSED)

### Table Updated
- ✅ `inventory_transactions` - Added `salesOrderItemId` column with FK and index

## Safety Features

✅ Safe to run multiple times (idempotent)
✅ Won't drop existing tables
✅ Won't lose data
✅ Handles existing objects gracefully
✅ Continues if one tenant fails

## Expected Output

```
🚀 Starting Sales Order Tables Migration for All Tenants...
📊 Found 3 tenant(s) to migrate

📦 Migrating tenant: ACME Corp (acme-corp)
  🔄 Creating SalesOrderStatus enum...
  ✅ SalesOrderStatus enum created
  🔄 Creating sales_orders table...
  ✅ sales_orders table created
  🔄 Creating sales_order_items table...
  ✅ sales_order_items table created
  🔄 Creating sales_order_item_taxes table...
  ✅ sales_order_item_taxes table created
  🔄 Updating inventory_transactions table...
  ✅ inventory_transactions table updated

✅ Successfully migrated tenant: ACME Corp

📋 MIGRATION SUMMARY
✅ Successful: 3
❌ Failed: 0

🎉 Migration process completed!
```

## Verification

After migration, check one tenant database:

```sql
-- Check tables exist
\dt

-- Check enum
SELECT enum_range(NULL::SalesOrderStatus);

-- Check inventory_transactions has new column
\d inventory_transactions

-- Should see salesOrderItemId column
```

## Next Steps

1. Generate Prisma Client:
   ```bash
   npx prisma generate --schema prisma/schema-tenant.prisma
   ```

2. Create API endpoints for sales orders

3. Build UI components

4. Test the complete workflow

## Files Created

- `scripts/migrate-sales-order-tables.ts` - Main migration script
- `migrate-sales-order-tables.bat` - Windows batch file
- `migrate-sales-order-tables.ps1` - PowerShell script

## Related Docs

- [SALES_ORDER_SIMPLIFIED.md](./SALES_ORDER_SIMPLIFIED.md) - System design
- [TENANT_DB_MANAGER_SALES_ORDER_UPDATE.md](./TENANT_DB_MANAGER_SALES_ORDER_UPDATE.md) - Database manager updates

## Troubleshooting

### "relation 'customers' does not exist"
Tenant database not fully initialized. Skip this tenant.

### "type already exists"
Normal! Script handles this gracefully.

### Permission denied
Grant CREATE permission to database user:
```sql
GRANT CREATE ON SCHEMA public TO your_user;
```

## Support

If issues occur:
1. Check migration output for errors
2. Verify database connectivity
3. Test on single tenant first
4. Check database user permissions

---

**Created:** December 7, 2025  
**Script:** `scripts/migrate-sales-order-tables.ts`
