# Bill & Purchase Order Migration Script

## Overview

This migration script adds the new **Bill** and **Purchase Order** tables to all existing tenant databases. It's designed to be safe and idempotent (can run multiple times without issues).

## What It Does

The script will:

1. **Connect to main database** and fetch all active/trial tenants
2. **For each tenant database**, it will:
   - Create 3 new enum types (BillStatus, BillPaymentStatus, PurchaseOrderStatus)
   - Create 9 new tables:
     - `invoice_item_taxes` (for multi-tax support on invoices)
     - `suppliers` (vendor master data)
     - `bills` (supplier invoices)
     - `bill_items` (bill line items)
     - `bill_item_taxes` (multi-tax per bill item)
     - `bill_payments` (payments to suppliers)
     - `purchase_orders` (PO to suppliers)
     - `purchase_order_items` (PO line items)
     - `purchase_order_item_taxes` (multi-tax per PO item)
   - Create indexes for performance
   - Add foreign key constraints
   - Add unique constraints
3. **Report** success/failure for each tenant

## Safety Features

✅ **Idempotent**: Uses `CREATE TABLE IF NOT EXISTS` - safe to run multiple times
✅ **Enum Safety**: Uses `DO $$ BEGIN ... EXCEPTION WHEN duplicate_object` for enums
✅ **Constraint Safety**: Wrapped in exception handlers to avoid duplicate constraint errors
✅ **Transaction Safe**: Each tenant is migrated independently
✅ **Error Handling**: Continues with other tenants even if one fails
✅ **Detailed Logging**: Shows progress for each table creation

## Usage

### Option 1: Direct Command (Recommended)

```bash
npx tsx scripts/migrate-bill-purchase-order.ts
```

### Option 2: Using Batch File (Windows)

```bash
migrate-bill-purchase-order.bat
```

### Option 3: Using PowerShell Script (Windows)

```powershell
.\migrate-bill-purchase-order.ps1
```

## Prerequisites

- Node.js installed
- All environment variables configured (DATABASE_URL, etc.)
- Database connection established
- Main database accessible with tenant records

## Output Example

```
🚀 Starting Bill & Purchase Order Migration
============================================

📊 Found 3 active tenant(s)

📦 Migrating tenant: Acme Corp (acme)
  🔄 Creating enum types...
  ✅ Enum types created
  🔄 Creating invoice_item_taxes table...
  ✅ Invoice item tax table created
  🔄 Creating suppliers table...
  ✅ Suppliers table created
  🔄 Creating bills table...
  ✅ Bills table created
  🔄 Creating bill_items table...
  ✅ Bill items table created
  🔄 Creating bill_item_taxes table...
  ✅ Bill item taxes table created
  🔄 Creating bill_payments table...
  ✅ Bill payments table created
  🔄 Creating purchase_orders table...
  ✅ Purchase orders table created
  🔄 Creating purchase_order_items table...
  ✅ Purchase order items table created
  🔄 Creating purchase_order_item_taxes table...
  ✅ Purchase order item taxes table created
  ✅ Migration completed for Acme Corp

... (repeat for each tenant)

============================================
📊 Migration Summary
============================================
✅ Successful: 3/3
❌ Failed: 0/3

✅ Migration process completed!
```

## What Gets Created

### Enum Types

1. **BillStatus**
   - DRAFT, RECEIVED, PARTIALLY_PAID, PAID, OVERDUE, VOID, DISPUTED

2. **BillPaymentStatus**
   - UNPAID, PARTIALLY_PAID, PAID, OVERDUE

3. **PurchaseOrderStatus**
   - DRAFT, SUBMITTED, CONFIRMED, PARTIALLY_RECEIVED, RECEIVED, CANCELLED, CLOSED

### Tables

| Table | Purpose | Key Features |
|-------|---------|-------------|
| `invoice_item_taxes` | Multiple taxes per invoice item | Junction table for invoice multi-tax |
| `suppliers` | Vendor master data | Contact info, payment terms, credit limit |
| `bills` | Supplier invoices (what we owe) | Bill tracking, payment status, amounts |
| `bill_items` | Bill line items | Product, quantity, price, taxes |
| `bill_item_taxes` | Multi-tax per bill item | Supports multiple taxes per line |
| `bill_payments` | Payments to suppliers | Payment history, methods, dates |
| `purchase_orders` | Orders to suppliers | PO tracking, approval, receiving |
| `purchase_order_items` | PO line items | Order quantities, received tracking |
| `purchase_order_item_taxes` | Multi-tax per PO item | Tax calculation per line |

### Indexes Created

Performance indexes on:
- All foreign keys (supplierId, storeId, billId, etc.)
- Status fields (status, paymentStatus)
- Date fields (billDate, orderDate, paymentDate)

### Constraints

- **Foreign Keys**: All relations have proper FK constraints
- **Unique Constraints**: 
  - bills: (billNumber, storeId)
  - purchase_orders: (poNumber, storeId)
- **Cascade Deletes**: Child records cascade with parent deletion
- **Set NULL**: Optional product references

## Verification

After running the migration, verify the tables exist:

### Using psql

```bash
# Connect to a tenant database
psql your_tenant_database_url

# List all tables
\dt

# Check specific tables
\d suppliers
\d bills
\d purchase_orders

# Check indexes
\di bills*
```

### Using SQL

```sql
-- Check if tables exist
SELECT tablename 
FROM pg_tables 
WHERE schemaname = 'public' 
AND tablename IN (
  'suppliers', 
  'bills', 
  'bill_items', 
  'bill_item_taxes',
  'bill_payments',
  'purchase_orders',
  'purchase_order_items',
  'purchase_order_item_taxes',
  'invoice_item_taxes'
);

-- Check enum types
SELECT typname 
FROM pg_type 
WHERE typname IN ('BillStatus', 'BillPaymentStatus', 'PurchaseOrderStatus');

-- Count records (should be 0 for new tables)
SELECT 
  'suppliers' as table_name, COUNT(*) FROM suppliers
UNION ALL
SELECT 'bills', COUNT(*) FROM bills
UNION ALL
SELECT 'purchase_orders', COUNT(*) FROM purchase_orders;
```

## Troubleshooting

### Error: "relation already exists"
**Solution**: This is normal if running the script multiple times. The script uses `IF NOT EXISTS` so it's safe.

### Error: "type already exists"
**Solution**: This is normal. The script handles this with exception handlers.

### Error: "database connection failed"
**Solution**: 
- Check tenant databaseUrl is correct
- Verify network connectivity
- Check database server is running
- Verify credentials in databaseUrl

### Error: "foreign key constraint fails"
**Solution**: 
- Ensure parent tables exist (stores, products, taxes, payment_methods)
- Check the tenant database was properly initialized
- May need to run base tenant migrations first

### Some tenants failed
**Solution**: 
- Check the error message for specific tenant
- Verify that tenant's database is accessible
- May need to manually fix that tenant's database
- Re-run the script (safe to do)

## Rollback (If Needed)

If you need to remove the new tables:

```sql
-- Connect to tenant database
-- Drop tables in reverse order (children first)
DROP TABLE IF EXISTS purchase_order_item_taxes;
DROP TABLE IF EXISTS purchase_order_items;
DROP TABLE IF EXISTS purchase_orders;
DROP TABLE IF EXISTS bill_payments;
DROP TABLE IF EXISTS bill_item_taxes;
DROP TABLE IF EXISTS bill_items;
DROP TABLE IF EXISTS bills;
DROP TABLE IF EXISTS suppliers;
DROP TABLE IF EXISTS invoice_item_taxes;

-- Drop enum types
DROP TYPE IF EXISTS "PurchaseOrderStatus";
DROP TYPE IF EXISTS "BillPaymentStatus";
DROP TYPE IF EXISTS "BillStatus";
```

## After Migration

Once migration is complete:

1. ✅ **Verify tables exist** in tenant databases
2. ✅ **Test Prisma client** - should have new model types
3. ✅ **Create API endpoints** for suppliers, bills, purchase orders
4. ✅ **Create UI components** for managing bills and POs
5. ✅ **Integrate accounting** - journal entries for bills and payments

## Next Steps

### Backend Development
- [ ] Create `/api/tenant/suppliers` endpoints
- [ ] Create `/api/tenant/bills` endpoints
- [ ] Create `/api/tenant/purchase-orders` endpoints
- [ ] Implement bill payment recording
- [ ] Implement PO receiving workflow
- [ ] Add bill number generation
- [ ] Add PO number generation

### Frontend Development
- [ ] Supplier management UI
- [ ] Bill form and list
- [ ] Purchase order form and list
- [ ] Payment recording dialog
- [ ] PO receiving dialog

### Accounting
- [ ] Integrate with journal entries
- [ ] Accounts Payable tracking
- [ ] Tax receivable tracking
- [ ] Aged payables report

## Related Documentation

- [BILL_PURCHASE_ORDER_IMPLEMENTATION.md](../docs/BILL_PURCHASE_ORDER_IMPLEMENTATION.md) - Full implementation guide
- [BILL_PURCHASE_ORDER_QUICK_REF.md](../docs/BILL_PURCHASE_ORDER_QUICK_REF.md) - Quick reference
- [BILL_PURCHASE_ORDER_SUMMARY.md](../docs/BILL_PURCHASE_ORDER_SUMMARY.md) - Implementation summary
- [BILL_PURCHASE_ORDER_ERD.md](../docs/BILL_PURCHASE_ORDER_ERD.md) - Entity relationships

## Support

For issues or questions:
1. Check the error message in the migration output
2. Review the troubleshooting section above
3. Check tenant database accessibility
4. Verify schema matches expected structure
5. Review related documentation

---

**Migration Status**: Ready to run
**Estimated Time**: 1-5 minutes (depends on number of tenants)
**Risk Level**: Low (idempotent, safe to retry)
