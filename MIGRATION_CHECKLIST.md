# Bill & Purchase Order Migration Checklist

## Pre-Migration Checklist

- [ ] Review `scripts/MIGRATE_BILL_PO_README.md`
- [ ] Ensure all environment variables are set
- [ ] Verify database connectivity
- [ ] Backup tenant databases (recommended for production)
- [ ] Test on development/staging environment first
- [ ] Review the migration script: `scripts/migrate-bill-purchase-order.ts`

## Running the Migration

### Choose Your Method:

#### Option 1: Direct Command ⭐ (Recommended)
```bash
npx tsx scripts/migrate-bill-purchase-order.ts
```

#### Option 2: Batch File (Windows)
```bash
migrate-bill-purchase-order.bat
```

#### Option 3: PowerShell (Windows)
```powershell
.\migrate-bill-purchase-order.ps1
```

## Post-Migration Verification

### 1. Check Migration Output
- [ ] All tenants shown in the list
- [ ] Success count matches tenant count
- [ ] No failed migrations (or acceptable failures documented)

### 2. Verify Tables Exist
```sql
-- Run in a tenant database
SELECT tablename FROM pg_tables 
WHERE schemaname = 'public' 
AND tablename IN (
  'suppliers', 'bills', 'bill_items', 'bill_item_taxes', 'bill_payments',
  'purchase_orders', 'purchase_order_items', 'purchase_order_item_taxes',
  'invoice_item_taxes'
);
```

Expected result: 9 tables

### 3. Verify Enum Types
```sql
-- Run in a tenant database
SELECT typname FROM pg_type 
WHERE typname IN ('BillStatus', 'BillPaymentStatus', 'PurchaseOrderStatus');
```

Expected result: 3 types

### 4. Verify Indexes
```sql
-- Run in a tenant database
SELECT indexname FROM pg_indexes 
WHERE tablename LIKE 'bill%' 
   OR tablename LIKE 'purchase_order%' 
   OR tablename LIKE 'supplier%';
```

Expected result: ~40 indexes

### 5. Verify Foreign Keys
```sql
-- Run in a tenant database
SELECT 
  tc.table_name, 
  kcu.column_name,
  ccu.table_name AS foreign_table_name
FROM information_schema.table_constraints AS tc 
JOIN information_schema.key_column_usage AS kcu
  ON tc.constraint_name = kcu.constraint_name
JOIN information_schema.constraint_column_usage AS ccu
  ON ccu.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY' 
  AND tc.table_name IN (
    'bills', 'bill_items', 'bill_item_taxes', 'bill_payments',
    'purchase_orders', 'purchase_order_items', 'purchase_order_item_taxes'
  )
ORDER BY tc.table_name;
```

### 6. Test Prisma Client
```typescript
// Test in your application
import { getTenantClient } from '@/lib/tenant-database-manager'

const client = getTenantClient(databaseUrl, tenantId)

// Should not throw type errors
const suppliers = await client.supplier.findMany()
const bills = await client.bill.findMany()
const pos = await client.purchaseOrder.findMany()
```

## Development Checklist

### Backend API Development
- [ ] Create `/api/tenant/suppliers` CRUD endpoints
- [ ] Create `/api/tenant/bills` CRUD endpoints
- [ ] Create `/api/tenant/bills/[id]/payments` endpoint
- [ ] Create `/api/tenant/purchase-orders` CRUD endpoints
- [ ] Create `/api/tenant/purchase-orders/[id]/receive` endpoint
- [ ] Create `/api/tenant/purchase-orders/[id]/convert-to-bill` endpoint
- [ ] Implement bill number generation
- [ ] Implement PO number generation
- [ ] Add validation middleware
- [ ] Add authentication/authorization

### Frontend UI Development
- [ ] Create `components/tenant/suppliers/supplier-form.tsx`
- [ ] Create `components/tenant/suppliers/supplier-list.tsx`
- [ ] Create `components/tenant/bills/bill-form.tsx`
- [ ] Create `components/tenant/bills/bill-list.tsx`
- [ ] Create `components/tenant/bills/bill-detail.tsx`
- [ ] Create `components/tenant/bills/payment-dialog.tsx`
- [ ] Create `components/tenant/purchase-orders/purchase-order-form.tsx`
- [ ] Create `components/tenant/purchase-orders/purchase-order-list.tsx`
- [ ] Create `components/tenant/purchase-orders/purchase-order-detail.tsx`
- [ ] Create `components/tenant/purchase-orders/receive-dialog.tsx`

### Accounting Integration
- [ ] Implement `createBillReceivedEntry()` in accounting module
- [ ] Implement `createBillPaymentEntry()` in accounting module
- [ ] Test journal entry creation
- [ ] Verify Accounts Payable tracking
- [ ] Verify tax receivable tracking
- [ ] Test bill cancellation entries

### Business Logic
- [ ] Bill number auto-generation (BILL-YYYY-NNNN)
- [ ] PO number auto-generation (PO-YYYY-NNNN)
- [ ] Overdue bill detection
- [ ] Supplier credit limit checking
- [ ] PO approval workflow
- [ ] PO to Bill conversion logic
- [ ] Email notifications
- [ ] Payment reminder system

### Reporting
- [ ] Bills by status report
- [ ] Aged payables report (30/60/90 days)
- [ ] Supplier balance summary
- [ ] Purchase history by supplier
- [ ] Tax payable/receivable report
- [ ] Cash flow forecast

### Testing
- [ ] Unit tests for bill creation
- [ ] Unit tests for multi-tax calculations
- [ ] Unit tests for payment recording
- [ ] Integration tests for bill workflow
- [ ] Integration tests for PO workflow
- [ ] E2E tests for supplier management
- [ ] E2E tests for bill management
- [ ] E2E tests for PO management

## Troubleshooting Checklist

### Migration Failed for a Tenant
- [ ] Check error message in output
- [ ] Verify tenant database URL is correct
- [ ] Check database server is accessible
- [ ] Verify parent tables exist (stores, products, taxes)
- [ ] Try connecting to database manually
- [ ] Re-run migration (safe to retry)

### Tables Already Exist
- [ ] Normal if re-running migration
- [ ] Script uses `IF NOT EXISTS` - safe to continue
- [ ] No action needed

### Enum Type Already Exists
- [ ] Normal if re-running migration
- [ ] Script handles with exception handlers
- [ ] No action needed

### Foreign Key Constraint Error
- [ ] Check parent tables exist (stores, products, taxes, payment_methods)
- [ ] Verify tenant database has base schema
- [ ] May need to run base migrations first

## Documentation Reference

Quick access to documentation:

- [ ] Read: `scripts/MIGRATE_BILL_PO_README.md` - Migration guide
- [ ] Read: `docs/BILL_PURCHASE_ORDER_IMPLEMENTATION.md` - Full implementation
- [ ] Read: `docs/BILL_PURCHASE_ORDER_QUICK_REF.md` - Quick reference
- [ ] Read: `docs/BILL_PURCHASE_ORDER_SUMMARY.md` - Summary
- [ ] Read: `docs/BILL_PURCHASE_ORDER_ERD.md` - Entity relationships
- [ ] Read: `docs/MIGRATION_SCRIPT_CREATED.md` - Migration script details

## Rollback Plan (If Needed)

If something goes wrong and you need to rollback:

```sql
-- Connect to tenant database
-- Drop tables in reverse order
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

## Success Criteria

Migration is successful when:
- ✅ All tenant databases have new tables
- ✅ No failed migrations (or failures are documented and resolved)
- ✅ Tables have correct structure (columns, types)
- ✅ Indexes are created
- ✅ Foreign keys are in place
- ✅ Unique constraints are working
- ✅ Prisma client recognizes new models
- ✅ No type errors in TypeScript/Prisma code

## Next Steps After Success

1. ✅ Mark migration as complete
2. ✅ Document any issues encountered
3. ✅ Begin API development
4. ✅ Begin UI development
5. ✅ Plan accounting integration
6. ✅ Schedule testing phase

---

**Status**: Ready to migrate
**Risk Level**: Low (idempotent, safe to retry)
**Estimated Time**: 1-5 minutes
**Last Updated**: December 7, 2025
