# Migration Script Created: Bill & Purchase Order Tables

## ✅ Files Created

### 1. Migration Script
**File**: `scripts/migrate-bill-purchase-order.ts`

**Purpose**: Adds Bill and Purchase Order tables to all existing tenant databases

**Features**:
- ✅ Connects to main database to fetch all active/trial tenants
- ✅ Migrates each tenant database independently
- ✅ Creates 3 enum types (BillStatus, BillPaymentStatus, PurchaseOrderStatus)
- ✅ Creates 9 new tables (suppliers, bills, bill_items, etc.)
- ✅ Creates all indexes and constraints
- ✅ Idempotent (safe to run multiple times)
- ✅ Comprehensive error handling
- ✅ Detailed progress logging
- ✅ Success/failure summary report

**Tables Created**:
1. `invoice_item_taxes` - Multi-tax support for invoices
2. `suppliers` - Vendor/supplier master data
3. `bills` - Supplier invoices (Accounts Payable)
4. `bill_items` - Bill line items
5. `bill_item_taxes` - Multiple taxes per bill item
6. `bill_payments` - Payments made to suppliers
7. `purchase_orders` - Purchase orders to suppliers
8. `purchase_order_items` - PO line items
9. `purchase_order_item_taxes` - Multiple taxes per PO item

### 2. Batch File (Windows)
**File**: `migrate-bill-purchase-order.bat`

**Purpose**: Easy execution on Windows with pause prompts

**Usage**: 
```bash
migrate-bill-purchase-order.bat
```

### 3. PowerShell Script (Windows)
**File**: `migrate-bill-purchase-order.ps1`

**Purpose**: PowerShell version with better prompts

**Usage**:
```powershell
.\migrate-bill-purchase-order.ps1
```

### 4. Migration Documentation
**File**: `scripts/MIGRATE_BILL_PO_README.md`

**Contains**:
- ✅ Complete usage instructions
- ✅ Safety features explanation
- ✅ Output examples
- ✅ Verification steps
- ✅ Troubleshooting guide
- ✅ Rollback instructions (if needed)
- ✅ What gets created (detailed tables)

## 📊 What the Migration Does

### Enum Types Created
```sql
-- Bill Status
CREATE TYPE "BillStatus" AS ENUM (
  'DRAFT', 'RECEIVED', 'PARTIALLY_PAID', 'PAID', 
  'OVERDUE', 'VOID', 'DISPUTED'
);

-- Bill Payment Status
CREATE TYPE "BillPaymentStatus" AS ENUM (
  'UNPAID', 'PARTIALLY_PAID', 'PAID', 'OVERDUE'
);

-- Purchase Order Status
CREATE TYPE "PurchaseOrderStatus" AS ENUM (
  'DRAFT', 'SUBMITTED', 'CONFIRMED', 'PARTIALLY_RECEIVED',
  'RECEIVED', 'CANCELLED', 'CLOSED'
);
```

### Tables Structure

#### Suppliers
```sql
CREATE TABLE suppliers (
  id, name, email, phone, address, city, state, zipCode, country,
  taxId, registrationNo, paymentTerms, creditLimit, isActive,
  notes, createdAt, updatedAt
)
```

#### Bills
```sql
CREATE TABLE bills (
  id, billNumber, supplierId, storeId, billDate, dueDate, reference,
  subtotal, taxAmount, total, paidAmount, balanceDue,
  status, paymentStatus, notes, createdBy, createdAt, updatedAt
)
UNIQUE (billNumber, storeId)
```

#### Bill Items
```sql
CREATE TABLE bill_items (
  id, billId, productId, description, quantity, unitPrice,
  subtotal, taxAmount, total, createdAt, updatedAt
)
```

#### Bill Item Taxes
```sql
CREATE TABLE bill_item_taxes (
  id, billItemId, taxId, taxName, taxRate, taxType, taxAmount, createdAt
)
```

#### Bill Payments
```sql
CREATE TABLE bill_payments (
  id, billId, paymentMethodId, amount, paymentDate,
  transactionId, reference, notes, status, createdBy, createdAt, updatedAt
)
```

#### Purchase Orders
```sql
CREATE TABLE purchase_orders (
  id, poNumber, supplierId, storeId, orderDate, expectedDate, receivedDate,
  reference, subtotal, taxAmount, total, status, notes,
  createdBy, approvedBy, approvedAt, createdAt, updatedAt
)
UNIQUE (poNumber, storeId)
```

#### Purchase Order Items
```sql
CREATE TABLE purchase_order_items (
  id, purchaseOrderId, productId, description, quantity, unitPrice,
  receivedQty, subtotal, taxAmount, total, createdAt, updatedAt
)
```

#### Purchase Order Item Taxes
```sql
CREATE TABLE purchase_order_item_taxes (
  id, poItemId, taxId, taxName, taxRate, taxType, taxAmount, createdAt
)
```

#### Invoice Item Taxes (New)
```sql
CREATE TABLE invoice_item_taxes (
  id, invoiceItemId, taxId, taxName, taxRate, taxType, taxAmount, createdAt
)
```

### Indexes Created (~40 total)

**Foreign Key Indexes**:
- `bills_supplierId_idx`
- `bills_storeId_idx`
- `bill_items_billId_idx`
- `bill_items_productId_idx`
- `bill_item_taxes_billItemId_idx`
- `bill_item_taxes_taxId_idx`
- `bill_payments_billId_idx`
- `bill_payments_paymentMethodId_idx`
- `purchase_orders_supplierId_idx`
- `purchase_orders_storeId_idx`
- `purchase_order_items_purchaseOrderId_idx`
- `purchase_order_items_productId_idx`
- `purchase_order_item_taxes_poItemId_idx`
- `purchase_order_item_taxes_taxId_idx`
- `invoice_item_taxes_invoiceItemId_idx`
- `invoice_item_taxes_taxId_idx`

**Status Indexes**:
- `bills_status_idx`
- `bills_paymentStatus_idx`
- `bill_payments_status_idx`
- `purchase_orders_status_idx`

**Date Indexes**:
- `bills_billDate_idx`
- `bill_payments_paymentDate_idx`
- `purchase_orders_orderDate_idx`

### Foreign Key Constraints

**Bills**:
- `supplierId` → suppliers(id) ON DELETE CASCADE
- `storeId` → stores(id) ON DELETE CASCADE

**Bill Items**:
- `billId` → bills(id) ON DELETE CASCADE
- `productId` → products(id) ON DELETE SET NULL

**Bill Item Taxes**:
- `billItemId` → bill_items(id) ON DELETE CASCADE
- `taxId` → taxes(id) ON DELETE CASCADE

**Bill Payments**:
- `billId` → bills(id) ON DELETE CASCADE
- `paymentMethodId` → payment_methods(id) ON DELETE SET NULL

**Purchase Orders**:
- `supplierId` → suppliers(id) ON DELETE CASCADE
- `storeId` → stores(id) ON DELETE CASCADE

**Purchase Order Items**:
- `purchaseOrderId` → purchase_orders(id) ON DELETE CASCADE
- `productId` → products(id) ON DELETE SET NULL

**Purchase Order Item Taxes**:
- `poItemId` → purchase_order_items(id) ON DELETE CASCADE
- `taxId` → taxes(id) ON DELETE CASCADE

**Invoice Item Taxes**:
- `invoiceItemId` → invoice_items(id) ON DELETE CASCADE
- `taxId` → taxes(id) ON DELETE CASCADE

## 🚀 How to Run

### Step 1: Review the Script
```bash
# Open and review the migration script
code scripts/migrate-bill-purchase-order.ts
```

### Step 2: Backup (Recommended)
Before running on production, backup your databases:
```bash
# Backup each tenant database
pg_dump your_tenant_db_url > tenant_backup.sql
```

### Step 3: Run the Migration

**Option A - Direct Command** (Recommended):
```bash
npx tsx scripts/migrate-bill-purchase-order.ts
```

**Option B - Batch File** (Windows):
```bash
migrate-bill-purchase-order.bat
```

**Option C - PowerShell** (Windows):
```powershell
.\migrate-bill-purchase-order.ps1
```

### Step 4: Verify Results

The script will show:
```
🚀 Starting Bill & Purchase Order Migration
============================================

📊 Found 3 active tenant(s)

📦 Migrating tenant: Acme Corp (acme)
  🔄 Creating enum types...
  ✅ Enum types created
  🔄 Creating invoice_item_taxes table...
  ✅ Invoice item tax table created
  ... (continues for each table)
  ✅ Migration completed for Acme Corp

============================================
📊 Migration Summary
============================================
✅ Successful: 3/3
❌ Failed: 0/3

✅ Migration process completed!
```

### Step 5: Verify Tables Exist

**Using psql**:
```bash
psql your_tenant_db_url -c "\dt"
```

**Using SQL**:
```sql
SELECT tablename FROM pg_tables 
WHERE schemaname = 'public' 
AND tablename LIKE 'bill%' OR tablename LIKE 'purchase%' OR tablename LIKE 'supplier%';
```

## ✅ Safety Features

1. **Idempotent**: Uses `CREATE TABLE IF NOT EXISTS` - safe to run multiple times
2. **Enum Safety**: Exception handlers for duplicate enum types
3. **Constraint Safety**: Exception handlers for duplicate constraints
4. **Independent Migrations**: Each tenant migrated separately (failure in one doesn't affect others)
5. **Error Reporting**: Clear error messages for troubleshooting
6. **Transaction Safety**: Each table creation is atomic
7. **Detailed Logging**: Shows progress for each step

## 📋 Expected Output

### Success Case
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

### Partial Failure Case
```
============================================
📊 Migration Summary
============================================
✅ Successful: 2/3
❌ Failed: 1/3

❌ Failed tenants:
   - Tenant XYZ

✅ Migration process completed!
```

## 🔧 Troubleshooting

### No Tenants Found
**Error**: `⚠️ No active or trial tenants found`
**Solution**: Check that you have tenants in the main database with status 'ACTIVE' or 'TRIAL'

### Database Connection Failed
**Error**: `Error connecting to database`
**Solution**: 
- Verify `databaseUrl` is correct in tenant record
- Check database server is running
- Verify network connectivity

### Foreign Key Constraint Error
**Error**: `foreign key constraint fails`
**Solution**: 
- Ensure parent tables exist (stores, products, taxes, payment_methods)
- Run base tenant migrations first if this is a fresh database

### Type Already Exists
**Message**: This is normal and handled by the script
**Action**: No action needed - script continues

## 📚 Related Files

### Schema Files
- `prisma/schema-tenant.prisma` - Contains all model definitions

### Documentation
- `docs/BILL_PURCHASE_ORDER_IMPLEMENTATION.md` - Full implementation guide
- `docs/BILL_PURCHASE_ORDER_QUICK_REF.md` - Quick reference
- `docs/BILL_PURCHASE_ORDER_SUMMARY.md` - Implementation summary
- `docs/BILL_PURCHASE_ORDER_ERD.md` - Entity relationships

### Migration Files
- `lib/tenant-database-manager.ts` - Contains migration code for new tenants
- `scripts/migrate-bill-purchase-order.ts` - This migration script for existing tenants

## 🎯 After Migration

Once migration is complete:

1. ✅ Verify tables exist in all tenant databases
2. ✅ Test Prisma client has new model types
3. ✅ Start creating API endpoints
4. ✅ Start building UI components
5. ✅ Integrate with accounting system

## 🚦 Status

- **Script Status**: ✅ Ready to run
- **Safety Level**: ✅ High (idempotent, error handling)
- **Testing**: ⏳ Run on test environment first
- **Production**: ⏳ Ready after successful test

## 📞 Support

For issues:
1. Check the detailed error message
2. Review troubleshooting section
3. Check database connectivity
4. Verify parent tables exist
5. Review related documentation

---

**Created**: December 7, 2025
**Purpose**: Migrate existing tenant databases to support Bills and Purchase Orders
**Risk**: Low (idempotent, safe to retry)
**Estimated Time**: 1-5 minutes depending on number of tenants
