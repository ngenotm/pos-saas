# Sales Order Migration Scripts - Summary

## Files Created

### 1. Migration Script
**File:** `scripts/migrate-sales-order-tables.ts`
- Main TypeScript migration script
- Connects to all tenant databases
- Creates sales order tables
- Reports success/failure per tenant

### 2. Windows Batch File
**File:** `migrate-sales-order-tables.bat`
- Double-click to run on Windows
- Shows confirmation prompt
- Displays migration results

### 3. PowerShell Script
**File:** `migrate-sales-order-tables.ps1`
- Run from PowerShell: `.\migrate-sales-order-tables.ps1`
- Color-coded output
- Interactive confirmation

### 4. Quick Reference
**File:** `docs/SALES_ORDER_MIGRATION_QUICKREF.md`
- Quick start guide
- Verification steps
- Troubleshooting tips

## What the Migration Does

The migration script adds the following to **all existing tenant databases**:

### ✅ Creates SalesOrderStatus Enum
```sql
'DRAFT', 'CONFIRMED', 'PROCESSING', 'PARTIALLY_DELIVERED', 
'DELIVERED', 'INVOICED', 'CANCELLED', 'CLOSED'
```

### ✅ Creates sales_orders Table
- soNumber (unique per store)
- customerId, storeId (foreign keys)
- orderDate, deliveryDate, expectedDeliveryDate
- subtotal, taxAmount, total
- status (SalesOrderStatus)
- invoiceId (link to invoice)
- Approval fields: createdBy, approvedBy, approvedAt
- notes, reference

**Indexes on:** customerId, storeId, orderDate, status, invoiceId
**Unique:** (soNumber, storeId)

### ✅ Creates sales_order_items Table
- salesOrderId (foreign key to sales_orders)
- productId, variantCombinationId (optional)
- description, quantity, unitPrice
- **deliveredQty** (tracks partial deliveries)
- subtotal, taxAmount, total

**Indexes on:** salesOrderId, productId, variantCombinationId

### ✅ Creates sales_order_item_taxes Table
- soItemId (foreign key to sales_order_items)
- taxId (foreign key to taxes)
- Tax snapshots: taxName, taxRate, taxType, taxAmount

**Indexes on:** soItemId, taxId

### ✅ Updates inventory_transactions Table
- Adds: `salesOrderItemId` column (TEXT, nullable)
- Creates: Foreign key to sales_order_items
- Creates: Index on salesOrderItemId

## How to Run

### Option 1: Windows Batch (Easiest)
```cmd
migrate-sales-order-tables.bat
```

### Option 2: PowerShell
```powershell
.\migrate-sales-order-tables.ps1
```

### Option 3: Direct TypeScript
```bash
npx tsx scripts/migrate-sales-order-tables.ts
```

## Safety Features

✅ **Idempotent** - Safe to run multiple times
✅ **Non-destructive** - Won't drop tables or delete data
✅ **Conditional** - Only creates what's missing
✅ **Resilient** - Continues if one tenant fails
✅ **Detailed reporting** - Shows per-tenant results

## Expected Output

```
🚀 Starting Sales Order Tables Migration for All Tenants...
============================================================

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

[... more tenants ...]

============================================================

📋 MIGRATION SUMMARY
============================================================
✅ Successful: 3
❌ Failed: 0

============================================================

🎉 Migration process completed!
```

## After Migration

### 1. Generate Prisma Client
```bash
npx prisma generate --schema prisma/schema-tenant.prisma
```

### 2. Verify Tables Created
Connect to a tenant database:
```sql
-- List tables (should include sales_orders, sales_order_items, sales_order_item_taxes)
\dt

-- Check enum
SELECT enum_range(NULL::SalesOrderStatus);

-- Check inventory_transactions has salesOrderItemId
\d inventory_transactions
```

### 3. Next Steps
- Create API endpoints for sales orders
- Build UI components (list, form, details)
- Implement business logic (SO number generation, delivery tracking)
- Test end-to-end workflow

## Related Documentation

- **System Design:** [SALES_ORDER_SIMPLIFIED.md](./SALES_ORDER_SIMPLIFIED.md)
- **Database Manager:** [TENANT_DB_MANAGER_SALES_ORDER_UPDATE.md](./TENANT_DB_MANAGER_SALES_ORDER_UPDATE.md)
- **Quick Ref:** [SALES_ORDER_MIGRATION_QUICKREF.md](./SALES_ORDER_MIGRATION_QUICKREF.md)
- **Schema:** [schema-tenant.prisma](../prisma/schema-tenant.prisma)

## Troubleshooting

### Migration fails for a tenant
- Check database connectivity
- Verify database URL is correct
- Ensure database user has CREATE permission
- Review error message in output

### "Type already exists" error
- This is normal and handled gracefully
- The script skips existing objects

### Tables not created
- Check if migration reported success for that tenant
- Verify database permissions
- Try running again (safe to re-run)

## Technical Details

### Migration Pattern
```typescript
// Enum creation with duplicate protection
await pool.query(`
  DO $$ BEGIN
    CREATE TYPE "SalesOrderStatus" AS ENUM (...);
  EXCEPTION
    WHEN duplicate_object THEN null;
  END $$;
`)

// Table creation
await pool.query(`
  CREATE TABLE IF NOT EXISTS sales_orders (...)
`)

// Column addition with check
await pool.query(`
  DO $$ BEGIN
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.columns 
      WHERE table_name = 'inventory_transactions' 
      AND column_name = 'salesOrderItemId'
    ) THEN
      ALTER TABLE inventory_transactions ADD COLUMN "salesOrderItemId" TEXT;
    END IF;
  END $$;
`)
```

## Support

If you encounter issues:
1. ✅ Review the migration output
2. ✅ Check the quick reference guide
3. ✅ Verify database connectivity
4. ✅ Test on a single tenant first
5. ✅ Check database user permissions

---

**Created:** December 7, 2025  
**Status:** Ready to use  
**Safe:** Yes - idempotent and non-destructive
