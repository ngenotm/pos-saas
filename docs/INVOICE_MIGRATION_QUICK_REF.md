# Invoice Tables Migration - Quick Reference

## Migration Script Created

**File**: `scripts/migrate-invoice-tables.ts`

This TypeScript migration script will:
- ✅ Create `invoices` table
- ✅ Create `invoice_items` table  
- ✅ Create `invoice_payments` table
- ✅ Create `InvoiceStatus` enum
- ✅ Create `InvoicePaymentStatus` enum
- ✅ Add all foreign key constraints
- ✅ Add all indexes for performance
- ✅ Migrate ALL tenant databases automatically

---

## How to Run

### Option 1: Using NPM Script (Recommended)

Add this to your `package.json` scripts:
```json
"migrate:invoices": "npx tsx scripts/migrate-invoice-tables.ts"
```

Then run:
```bash
npm run migrate:invoices
```

### Option 2: Direct Execution

```bash
npx tsx scripts/migrate-invoice-tables.ts
```

### Option 3: Using ts-node

```bash
npx ts-node scripts/migrate-invoice-tables.ts
```

---

## What the Script Does

### 1. Creates Enums
```sql
CREATE TYPE "InvoiceStatus" AS ENUM (
  'DRAFT', 'SENT', 'VIEWED', 'PARTIALLY_PAID',
  'PAID', 'OVERDUE', 'VOID', 'REFUNDED'
);

CREATE TYPE "InvoicePaymentStatus" AS ENUM (
  'UNPAID', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'REFUNDED'
);
```

### 2. Creates Tables

#### Invoices Table
- Invoice number (unique, auto-generated)
- Customer and order references
- Billing and shipping addresses
- Financial calculations (subtotal, tax, discount, total)
- Payment tracking (amount paid, amount due)
- Status management
- Notes and terms
- Timestamps (created, sent, paid, voided)

#### Invoice Items Table
- Line items for each invoice
- Product references with variants
- Quantity, pricing, tax, discount per item
- Line totals

#### Invoice Payments Table
- Payment records per invoice
- Payment method tracking
- Transaction details
- Payment dates and amounts

### 3. Adds Foreign Keys
- `invoices` → `customers`
- `invoices` → `orders`
- `invoice_items` → `invoices`
- `invoice_items` → `products`
- `invoice_items` → `product_variant_combinations`
- `invoice_payments` → `invoices`
- `invoice_payments` → `payment_methods`

### 4. Creates Indexes
Performance indexes on:
- Customer ID, Order ID
- Invoice status, payment status
- Invoice date, due date
- Product references
- Payment dates

---

## Migration Process

The script will:
1. Connect to main database
2. Fetch all tenant databases
3. For each tenant:
   - Begin transaction
   - Create enums (if not exists)
   - Create tables (if not exists)
   - Add constraints (if not exists)
   - Add indexes (if not exists)
   - Commit transaction
4. Display summary of results

---

## Output Example

```
🚀 Starting invoice system migration...

📦 This will create:
   - invoices table
   - invoice_items table
   - invoice_payments table
   - InvoiceStatus enum
   - InvoicePaymentStatus enum
   - All necessary indexes and constraints

📊 Found 3 tenant(s) to migrate

🔄 Migrating Tenant ABC...
   📝 Creating InvoiceStatus enum...
   📝 Creating InvoicePaymentStatus enum...
   📝 Creating invoices table...
   📝 Creating invoice_items table...
   📝 Creating invoice_payments table...
   📝 Adding unique constraints...
   📝 Adding foreign key constraints...
   📝 Creating indexes...
   ✅ Tenant ABC migration completed successfully

========================================
📊 Invoice System Migration Summary:
========================================
   ✅ Successful: 3
   ❌ Failed: 0
   📊 Total: 3
========================================

✨ Invoice system tables created successfully!
📝 Next steps:
   1. Generate Prisma Client: npx prisma generate --schema=.\prisma\schema-tenant.prisma
   2. Test invoice creation at /dashboard/invoices
   3. Verify all features are working
```

---

## After Migration

### 1. Generate Prisma Client
```bash
npx prisma generate --schema=.\prisma\schema-tenant.prisma
```

### 2. Verify Tables Created

Connect to a tenant database and check:
```sql
-- Check tables exist
SELECT table_name 
FROM information_schema.tables 
WHERE table_name IN ('invoices', 'invoice_items', 'invoice_payments');

-- Check enums exist
SELECT typname 
FROM pg_type 
WHERE typname IN ('InvoiceStatus', 'InvoicePaymentStatus');

-- Check invoice count
SELECT COUNT(*) FROM invoices;
```

### 3. Test the System
1. Navigate to `/dashboard/invoices`
2. Click "Create Invoice"
3. Fill in the form
4. Save and verify it appears in the list
5. Open invoice detail
6. Record a payment
7. Verify payment updates the status

---

## Troubleshooting

### Error: Cannot find module 'tsx'
```bash
npm install -D tsx
```

### Error: Cannot connect to database
- Check `.env` or `.env.local` for correct `MAIN_DATABASE_URL`
- Verify PostgreSQL is running
- Check database credentials

### Error: Type already exists
This is normal - the script uses `DO $$ BEGIN ... EXCEPTION WHEN duplicate_object THEN null;` to handle existing enums gracefully.

### Error: Table already exists
This is normal - the script uses `CREATE TABLE IF NOT EXISTS` to handle existing tables.

### Error: Constraint already exists
This is normal - the script wraps constraints in `DO $$ BEGIN ... EXCEPTION` blocks.

### Migration Fails Midway
The script uses transactions (`BEGIN`/`COMMIT`/`ROLLBACK`), so failed migrations are rolled back automatically. You can safely re-run the script.

---

## Features

### ✅ Safe to Re-run
- Uses `IF NOT EXISTS` checks
- Handles duplicate objects gracefully
- Transaction-based (rollback on error)

### ✅ Multi-Tenant Support
- Automatically finds all tenant databases
- Migrates each tenant independently
- Shows progress for each tenant

### ✅ Error Handling
- Transaction rollback on failure
- Detailed error messages
- Continues with other tenants if one fails

### ✅ Performance Optimized
- Creates all necessary indexes
- Adds delay between tenants (500ms)
- Efficient constraint creation

---

## Rollback (If Needed)

If you need to remove the invoice tables:

```sql
-- Drop tables (cascades to foreign keys)
DROP TABLE IF EXISTS invoice_payments CASCADE;
DROP TABLE IF EXISTS invoice_items CASCADE;
DROP TABLE IF EXISTS invoices CASCADE;

-- Drop enums
DROP TYPE IF EXISTS "InvoiceStatus" CASCADE;
DROP TYPE IF EXISTS "InvoicePaymentStatus" CASCADE;
```

---

## Script Features

### Transaction Safety
```typescript
await pool.query('BEGIN')
try {
  // All migrations
  await pool.query('COMMIT')
} catch (error) {
  await pool.query('ROLLBACK')
}
```

### Idempotent Operations
```typescript
CREATE TABLE IF NOT EXISTS "invoices" (...)
CREATE INDEX IF NOT EXISTS "invoices_status_idx" ON "invoices"("status")

DO $$ BEGIN
  CREATE TYPE "InvoiceStatus" AS ENUM (...)
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
```

### Progress Tracking
- Shows which tenant is being migrated
- Shows each step within migration
- Displays success/failure for each tenant
- Final summary with counts

---

## Summary

**Migration Script**: `scripts/migrate-invoice-tables.ts`  
**Run Command**: `npx tsx scripts/migrate-invoice-tables.ts`  
**Duration**: ~1-5 minutes (depends on tenant count)  
**Safe to Re-run**: ✅ Yes  
**Reversible**: ✅ Yes (drop tables/enums)  

The script is production-ready and follows best practices for database migrations! 🚀
