# Invoice Tables Migration Guide

## Overview

This migration adds the complete invoice system to existing tenant databases. It includes:
- ✅ Invoice tables (invoices, invoice_items, invoice_payments)
- ✅ Enum types (InvoiceStatus, InvoicePaymentStatus)
- ✅ All indexes for optimal performance
- ✅ Foreign key constraints
- ✅ Invoices module registration
- ✅ Role-based permissions setup

## Prerequisites

Before running the migration, ensure:

1. **Database Access**: You have access to the main database and all tenant databases
2. **Environment Variables**: `.env` file contains valid `DATABASE_URL` for main database
3. **Prisma Client**: Run `npx prisma generate` to ensure Prisma client is up to date
4. **Backup**: (Recommended) Backup your databases before running migrations

## Files Created

### Migration Script
- **`scripts/migrate-invoice-tables-to-existing.ts`** - Main TypeScript migration script
  - Creates invoice enum types
  - Creates invoices table with all 60+ fields
  - Creates invoice_items table
  - Creates invoice_payments table
  - Adds all necessary indexes
  - Registers invoices module
  - Sets up role permissions

### Execution Wrappers
- **`migrate-invoices.bat`** - Windows batch file for easy execution
- **`migrate-invoices.ps1`** - PowerShell wrapper script

## How to Run

### Option 1: Using Batch File (Recommended for Windows)
```bash
# Double-click migrate-invoices.bat in Windows Explorer
# OR run from command prompt:
migrate-invoices.bat
```

### Option 2: Using PowerShell
```powershell
.\migrate-invoices.ps1
```

### Option 3: Direct TypeScript Execution
```bash
npx tsx scripts/migrate-invoice-tables-to-existing.ts
```

### Option 4: Using npm script (if added to package.json)
```bash
npm run migrate:invoices
```

## What Gets Created

### 1. Enum Types
```sql
-- InvoiceStatus
ENUM: DRAFT, SENT, VIEWED, PARTIALLY_PAID, PAID, OVERDUE, VOID, REFUNDED

-- InvoicePaymentStatus
ENUM: UNPAID, PARTIALLY_PAID, PAID, OVERDUE, REFUNDED
```

### 2. Invoices Table
Contains 60+ fields including:
- Invoice details (invoiceNumber, invoiceDate, dueDate)
- Billing addresses (billTo*, billFrom*)
- Financial data (subtotal, taxAmount, discountAmount, shippingAmount, tipAmount, total, amountPaid, amountDue)
- Status tracking (status, paymentStatus)
- Metadata (issuedBy, sentAt, paidAt, voidedAt, etc.)
- Foreign keys to: orders, customers, stores

**Indexes Created:**
- invoiceNumber (unique)
- orderId
- customerId
- storeId
- status
- paymentStatus
- invoiceDate
- dueDate

### 3. Invoice Items Table
Line items for each invoice:
- Product references (productId, variantCombinationId)
- Item details (description, sku, quantity, unitPrice)
- Financial data (taxAmount, discountAmount, total)
- Line number for ordering
- Foreign keys to: invoices, products, product_variant_combinations

**Indexes Created:**
- invoiceId
- productId
- variantCombinationId

### 4. Invoice Payments Table
Payment records for invoices:
- Payment details (amount, paymentMethod, paymentDate)
- Transaction tracking (transactionId, reference)
- Status and notes
- Foreign keys to: invoices, payment_methods

**Indexes Created:**
- invoiceId
- paymentMethodId
- paymentDate
- status

### 5. Invoices Module
Registers the invoices module in the RBAC system:
```typescript
{
  name: 'invoices',
  displayName: 'Invoices',
  description: 'Invoice and billing management',
  category: 'sales',
  sortOrder: 12
}
```

### 6. Role Permissions
Automatically grants permissions to:

| Role              | Read | Write | Delete | Admin |
|-------------------|------|-------|--------|-------|
| Administrator     | ✅   | ✅    | ✅     | ✅    |
| Store Manager     | ✅   | ✅    | ✅     | ❌    |
| Cashier           | ✅   | ✅    | ❌     | ❌    |
| Sales Associate   | ✅   | ✅    | ❌     | ❌    |

## Migration Process

The script follows these steps for each tenant:

1. **Connection**: Connects to tenant database using stored `databaseUrl`
2. **Transaction**: Starts a database transaction (ensures atomic operation)
3. **Enum Types**: Creates InvoiceStatus and InvoicePaymentStatus enums (if not exists)
4. **Tables**: Creates invoices, invoice_items, invoice_payments tables (if not exist)
5. **Constraints**: Adds foreign key constraints (checks for existence first)
6. **Indexes**: Creates all necessary indexes (if not exist)
7. **Module**: Registers invoices module in modules table
8. **Permissions**: Sets up role permissions for all default roles
9. **Commit**: Commits transaction if all successful
10. **Rollback**: Rolls back if any error occurs

**Safety Features:**
- ✅ Idempotent (can run multiple times safely)
- ✅ Transaction-based (all-or-nothing per tenant)
- ✅ Existence checks (won't create duplicates)
- ✅ Error handling (continues with other tenants if one fails)
- ✅ Progress logging (detailed output for each step)

## Output Example

```
🚀 Starting invoice tables migration for all tenants...

📊 Found 18 active tenants

📦 Migrating tenant: tenant1 (abc123)
  ✓ Creating enum types...
  ✓ Creating invoices table...
  ✓ Creating invoices indexes...
  ✓ Creating invoice_items table...
  ✓ Creating invoice_items indexes...
  ✓ Creating invoice_payments table...
  ✓ Creating invoice_payments indexes...
  ✓ Adding invoices module...
  ✓ Adding role permissions for invoices...
  ✓ Role permissions added successfully
✅ Migration completed successfully for tenant1

[... continues for each tenant ...]

============================================================
📈 MIGRATION SUMMARY
============================================================
✅ Successful: 18
❌ Failed: 0
📊 Total: 18
============================================================

🎉 All migrations completed successfully!

✨ Migration script finished
```

## Troubleshooting

### Issue: "Database already exists" errors
**Solution**: This is normal. The script uses `CREATE TABLE IF NOT EXISTS` to safely handle existing tables.

### Issue: Foreign key constraint errors
**Solution**: Ensure that:
- orders, customers, stores tables exist
- products, payment_methods tables exist
- All referenced tables have the required primary keys

### Issue: Permission denied
**Solution**: Ensure the database user has:
- CREATE privileges for tables and types
- ALTER privileges for adding constraints
- INSERT privileges for modules and role_modules tables

### Issue: Some tenants fail
**Solution**: 
- Check the error message for specific tenant
- Verify tenant's databaseUrl is correct
- Check tenant database connectivity
- Migration will continue with other tenants

### Issue: Module already exists
**Output**: `ℹ Invoices module already exists, skipping...`
**Action**: This is normal. The module won't be duplicated.

## Verification

After migration, verify the installation:

### 1. Check Tables Created
```sql
-- Connect to a tenant database
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN ('invoices', 'invoice_items', 'invoice_payments');
```

Should return 3 tables.

### 2. Check Module Registered
```sql
SELECT * FROM modules WHERE name = 'invoices';
```

Should return 1 row with sortOrder = 12.

### 3. Check Permissions
```sql
SELECT r.name as role, rm."canRead", rm."canWrite", rm."canDelete", rm."canAdmin"
FROM role_modules rm
JOIN roles r ON rm."roleId" = r.id
JOIN modules m ON rm."moduleId" = m.id
WHERE m.name = 'invoices';
```

Should return permissions for Administrator, Store Manager, Cashier, and Sales Associate.

### 4. Check Enum Types
```sql
SELECT typname 
FROM pg_type 
WHERE typname IN ('InvoiceStatus', 'InvoicePaymentStatus');
```

Should return 2 types.

## Rollback

If you need to rollback the migration:

```sql
-- For each tenant database, run:
BEGIN;

-- Drop tables (in order due to foreign keys)
DROP TABLE IF EXISTS invoice_payments CASCADE;
DROP TABLE IF EXISTS invoice_items CASCADE;
DROP TABLE IF EXISTS invoices CASCADE;

-- Drop enum types
DROP TYPE IF EXISTS "InvoicePaymentStatus";
DROP TYPE IF EXISTS "InvoiceStatus";

-- Remove module (optional)
DELETE FROM role_modules WHERE "moduleId" IN (
  SELECT id FROM modules WHERE name = 'invoices'
);
DELETE FROM modules WHERE name = 'invoices';

COMMIT;
```

**Warning**: This will delete all invoice data. Only use if you haven't created any invoices yet.

## Next Steps

After successful migration:

1. ✅ **Restart Dev Server**: `npm run dev`
2. ✅ **Test Invoice Creation**: Navigate to `/dashboard/invoices` and create a test invoice
3. ✅ **Verify Permissions**: Log in as different roles to test access control
4. ✅ **Check Invoice List**: Ensure the invoice list page loads correctly
5. ✅ **Test Payment Recording**: Try recording a payment on an invoice

## Support

If you encounter issues:
1. Check the error logs above
2. Verify database connectivity
3. Check Prisma schema matches database
4. Review the troubleshooting section
5. Check that all prerequisite tables exist

## Related Files

- **Schema**: `prisma/schema-tenant.prisma` - Invoice models definition
- **API Routes**: `app/api/tenant/invoices/**` - Invoice API endpoints
- **UI Components**: `app/dashboard/invoices/**` - Invoice pages
- **Form Component**: `components/tenant/invoices/invoice-form.tsx` - Invoice form
- **Permission System**: `lib/role-permissions.ts` - Module registration

## Technical Details

- **Migration Type**: Additive (only adds new tables/data)
- **Database**: PostgreSQL
- **ORM**: Prisma
- **Transaction Support**: Yes (per tenant)
- **Idempotent**: Yes
- **Rollback Safe**: Yes (uses transactions)
- **Performance**: ~500ms delay between tenants to avoid overwhelming DB

## Changelog

### Version 1.0 (Initial Release)
- Added invoice tables migration script
- Implemented RBAC integration
- Created execution wrapper scripts
- Added comprehensive documentation
