# Database Migration Guide - Invoice System

## Quick Start

### Option 1: Run Migration Script (Recommended)

**PowerShell (Recommended)**:
```powershell
.\migrate-invoice-system.ps1
```

**Batch File**:
```cmd
migrate-invoice-system.bat
```

### Option 2: Manual Command

**Development (Quick, No Migration Files)**:
```bash
npx prisma db push --schema=.\prisma\schema-tenant.prisma
```

**Production (Creates Migration History)**:
```bash
npx prisma migrate dev --schema=.\prisma\schema-tenant.prisma --name add_invoice_system
```

---

## What Will Be Created

### Tables

#### 1. `invoices`
Main invoice table with fields:
- Invoice number (unique, auto-generated)
- Customer information (billing & shipping)
- Financial details (subtotal, tax, discount, total)
- Payment tracking (amount paid, amount due)
- Status fields (invoice status, payment status)
- Timestamps (created, sent, paid, voided)

#### 2. `invoice_items`
Invoice line items with:
- Product reference
- Quantity and pricing
- Tax calculations
- Discount amounts
- Line totals

#### 3. `invoice_payments`
Payment records with:
- Payment amount and date
- Payment method
- Transaction details
- Reference numbers

### Enums

#### `InvoiceStatus`
- DRAFT
- SENT
- VIEWED
- PARTIALLY_PAID
- PAID
- OVERDUE
- VOID
- REFUNDED

#### `InvoicePaymentStatus`
- UNPAID
- PARTIALLY_PAID
- PAID
- OVERDUE
- REFUNDED

---

## After Migration

### 1. Verify Tables Created

Check your database to confirm the tables exist:
```sql
SELECT table_name 
FROM information_schema.tables 
WHERE table_name IN ('invoices', 'invoice_items', 'invoice_payments');
```

### 2. Generate Prisma Client

If not already done:
```bash
npx prisma generate --schema=.\prisma\schema-tenant.prisma
```

### 3. Test the System

1. Navigate to `/dashboard/invoices`
2. Click "Create Invoice"
3. Fill in the form and save
4. Verify invoice appears in the list
5. Click to view invoice detail
6. Test recording a payment

---

## Troubleshooting

### Error: Database Connection Failed

**Solution**: Check your database connection string in `.env` file:
```env
DATABASE_URL="postgresql://user:password@localhost:5432/tenant_db"
```

### Error: Table Already Exists

**Solution**: The tables might already exist. You can either:
1. Drop the existing tables and re-run migration
2. Use `prisma migrate resolve` to mark as applied

### Error: Enum Already Exists

**Solution**: PostgreSQL enums persist even after dropping tables. You can:
1. Drop enums manually:
```sql
DROP TYPE IF EXISTS "InvoiceStatus" CASCADE;
DROP TYPE IF EXISTS "InvoicePaymentStatus" CASCADE;
```
2. Then re-run migration

---

## Migration Scripts

### migrate-invoice-system.ps1
PowerShell script with:
- Interactive confirmation prompt
- Progress messages
- Success/failure handling
- Automatic Prisma Client generation

### migrate-invoice-system.bat
Batch file version with same features for Windows Command Prompt.

---

## Database Schema Changes

### New Relations

**Invoice Relations**:
- `customer` → Customer (optional)
- `order` → Order (optional, unique)
- `items` → InvoiceItem[] (one-to-many)
- `payments` → InvoicePayment[] (one-to-many)

**InvoiceItem Relations**:
- `invoice` → Invoice
- `product` → Product (optional)
- `variantCombination` → ProductVariantCombination (optional)

**InvoicePayment Relations**:
- `invoice` → Invoice
- `paymentMethod` → PaymentMethod (optional)

### Updated Models

**Customer Model**:
- Added `invoices` relation

**Order Model**:
- Added `invoice` relation (one-to-one)

**Product Model**:
- Added `invoiceItems` relation

**PaymentMethod Model**:
- Added `invoicePayments` relation

---

## Rollback (If Needed)

If you need to rollback the migration:

### Drop Tables
```sql
DROP TABLE IF EXISTS invoice_payments CASCADE;
DROP TABLE IF EXISTS invoice_items CASCADE;
DROP TABLE IF EXISTS invoices CASCADE;
```

### Drop Enums
```sql
DROP TYPE IF EXISTS "InvoiceStatus" CASCADE;
DROP TYPE IF EXISTS "InvoicePaymentStatus" CASCADE;
```

### Remove from Prisma Schema
Comment out or remove the Invoice models from `schema-tenant.prisma`, then:
```bash
npx prisma db push --schema=.\prisma\schema-tenant.prisma
```

---

## Best Practices

### Before Migration
1. ✅ Backup your database
2. ✅ Test in development environment first
3. ✅ Review schema changes
4. ✅ Check database connection

### After Migration
1. ✅ Verify tables created successfully
2. ✅ Test CRUD operations
3. ✅ Check foreign key constraints
4. ✅ Validate enum values

### Production Deployment
1. Use `prisma migrate deploy` for production
2. Always backup before migrating
3. Test rollback procedure
4. Monitor application after deployment

---

## Support

If you encounter issues:
1. Check Prisma documentation: https://www.prisma.io/docs
2. Review error messages carefully
3. Verify database connection settings
4. Check PostgreSQL server is running
5. Ensure you have proper database permissions

---

## Summary

The migration will add complete invoice and billing functionality to your tenant database. After successful migration, you'll be able to:

✅ Create and manage invoices  
✅ Track payments  
✅ Record payment history  
✅ Manage invoice statuses  
✅ Link invoices to orders and customers  

**Total Tables Added**: 3  
**Total Enums Added**: 2  
**Estimated Migration Time**: < 1 minute  

Ready to proceed? Run the migration script! 🚀
