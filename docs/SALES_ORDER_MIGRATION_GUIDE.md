# Sales Order System - Migration Guide

## Overview
This guide walks through migrating the tenant databases to add the Sales Order system models.

## Schema Changes Summary

### New Models Added
1. **SalesOrder** - 5 new tables total
2. **SalesOrderItem**
3. **SalesOrderItemTax**
4. **Delivery**
5. **DeliveryItem**

### Modified Models
1. **Store** - Added `salesOrders` and `deliveries` relations
2. **Tax** - Added `salesOrderItemTaxes` relation
3. **Customer** - Added `salesOrders` relation
4. **Product** - Added `salesOrderItems` relation
5. **ProductVariantCombination** - Added `salesOrderItems` relation
6. **Invoice** - Added `salesOrders` relation

### New Enums
1. **SalesOrderStatus** - 8 states
2. **DeliveryStatus** - 6 states

## Migration Steps

### Step 1: Backup Databases
```bash
# Backup main database
pg_dump -U postgres -d pos_saas_main > backup_main_$(date +%Y%m%d).sql

# Backup tenant databases (example)
pg_dump -U postgres -d tenant_store-1_xxxxx > backup_tenant_1_$(date +%Y%m%d).sql
```

### Step 2: Generate Migration

```bash
# Generate Prisma migration
npx prisma migrate dev --name add_sales_order_system --schema prisma/schema-tenant.prisma
```

This creates a new migration file in `prisma/migrations/tenant/`.

### Step 3: Review Migration File

Check the generated migration SQL in:
```
prisma/migrations/tenant/[timestamp]_add_sales_order_system/migration.sql
```

Expected SQL includes:
```sql
-- Create SalesOrderStatus enum
CREATE TYPE "SalesOrderStatus" AS ENUM (
  'DRAFT',
  'CONFIRMED',
  'PROCESSING',
  'PARTIALLY_DELIVERED',
  'DELIVERED',
  'INVOICED',
  'CANCELLED',
  'CLOSED'
);

-- Create DeliveryStatus enum
CREATE TYPE "DeliveryStatus" AS ENUM (
  'PENDING',
  'IN_TRANSIT',
  'DELIVERED',
  'FAILED',
  'CANCELLED',
  'RETURNED'
);

-- Create sales_orders table
CREATE TABLE "sales_orders" (
  "id" TEXT NOT NULL,
  "soNumber" TEXT NOT NULL,
  "customerId" TEXT NOT NULL,
  "storeId" TEXT NOT NULL,
  "orderDate" TIMESTAMP(3) NOT NULL,
  "deliveryDate" TIMESTAMP(3),
  "expectedDeliveryDate" TIMESTAMP(3),
  "reference" TEXT,
  "subtotal" DECIMAL(10,2) NOT NULL,
  "taxAmount" DECIMAL(10,2) NOT NULL,
  "total" DECIMAL(10,2) NOT NULL,
  "status" "SalesOrderStatus" NOT NULL DEFAULT 'DRAFT',
  "invoiceId" TEXT,
  "notes" TEXT,
  "createdBy" TEXT,
  "approvedBy" TEXT,
  "approvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "sales_orders_pkey" PRIMARY KEY ("id")
);

-- Create sales_order_items table
CREATE TABLE "sales_order_items" (
  "id" TEXT NOT NULL,
  "salesOrderId" TEXT NOT NULL,
  "productId" TEXT,
  "variantCombinationId" TEXT,
  "description" TEXT NOT NULL,
  "quantity" DECIMAL(10,3) NOT NULL,
  "unitPrice" DECIMAL(10,2) NOT NULL,
  "deliveredQty" DECIMAL(10,3) NOT NULL DEFAULT 0,
  "subtotal" DECIMAL(10,2) NOT NULL,
  "taxAmount" DECIMAL(10,2) NOT NULL,
  "total" DECIMAL(10,2) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "sales_order_items_pkey" PRIMARY KEY ("id")
);

-- Create sales_order_item_taxes table
CREATE TABLE "sales_order_item_taxes" (
  "id" TEXT NOT NULL,
  "soItemId" TEXT NOT NULL,
  "taxId" TEXT NOT NULL,
  "taxName" TEXT NOT NULL,
  "taxRate" DECIMAL(5,2) NOT NULL,
  "taxType" "TaxType" NOT NULL,
  "taxAmount" DECIMAL(10,2) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "sales_order_item_taxes_pkey" PRIMARY KEY ("id")
);

-- Create deliveries table
CREATE TABLE "deliveries" (
  "id" TEXT NOT NULL,
  "deliveryNumber" TEXT NOT NULL,
  "salesOrderId" TEXT NOT NULL,
  "storeId" TEXT NOT NULL,
  "deliveryDate" TIMESTAMP(3) NOT NULL,
  "plannedDate" TIMESTAMP(3),
  "trackingNumber" TEXT,
  "carrier" TEXT,
  "status" "DeliveryStatus" NOT NULL DEFAULT 'PENDING',
  "notes" TEXT,
  "deliveredBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "deliveries_pkey" PRIMARY KEY ("id")
);

-- Create delivery_items table
CREATE TABLE "delivery_items" (
  "id" TEXT NOT NULL,
  "deliveryId" TEXT NOT NULL,
  "salesOrderItemId" TEXT NOT NULL,
  "quantity" DECIMAL(10,3) NOT NULL,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "delivery_items_pkey" PRIMARY KEY ("id")
);

-- Create indexes
CREATE UNIQUE INDEX "sales_orders_soNumber_storeId_key" ON "sales_orders"("soNumber", "storeId");
CREATE INDEX "sales_orders_customerId_idx" ON "sales_orders"("customerId");
CREATE INDEX "sales_orders_storeId_idx" ON "sales_orders"("storeId");
CREATE INDEX "sales_orders_orderDate_idx" ON "sales_orders"("orderDate");
CREATE INDEX "sales_orders_status_idx" ON "sales_orders"("status");
CREATE INDEX "sales_orders_invoiceId_idx" ON "sales_orders"("invoiceId");

CREATE INDEX "sales_order_items_salesOrderId_idx" ON "sales_order_items"("salesOrderId");
CREATE INDEX "sales_order_items_productId_idx" ON "sales_order_items"("productId");
CREATE INDEX "sales_order_items_variantCombinationId_idx" ON "sales_order_items"("variantCombinationId");

CREATE INDEX "sales_order_item_taxes_soItemId_idx" ON "sales_order_item_taxes"("soItemId");
CREATE INDEX "sales_order_item_taxes_taxId_idx" ON "sales_order_item_taxes"("taxId");

CREATE UNIQUE INDEX "deliveries_deliveryNumber_storeId_key" ON "deliveries"("deliveryNumber", "storeId");
CREATE INDEX "deliveries_salesOrderId_idx" ON "deliveries"("salesOrderId");
CREATE INDEX "deliveries_storeId_idx" ON "deliveries"("storeId");
CREATE INDEX "deliveries_deliveryDate_idx" ON "deliveries"("deliveryDate");
CREATE INDEX "deliveries_status_idx" ON "deliveries"("status");

CREATE INDEX "delivery_items_deliveryId_idx" ON "delivery_items"("deliveryId");
CREATE INDEX "delivery_items_salesOrderItemId_idx" ON "delivery_items"("salesOrderItemId");

-- Add foreign keys
ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_customerId_fkey" 
  FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_storeId_fkey" 
  FOREIGN KEY ("storeId") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_invoiceId_fkey" 
  FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "sales_order_items" ADD CONSTRAINT "sales_order_items_salesOrderId_fkey" 
  FOREIGN KEY ("salesOrderId") REFERENCES "sales_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "sales_order_items" ADD CONSTRAINT "sales_order_items_productId_fkey" 
  FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "sales_order_items" ADD CONSTRAINT "sales_order_items_variantCombinationId_fkey" 
  FOREIGN KEY ("variantCombinationId") REFERENCES "product_variant_combinations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "sales_order_item_taxes" ADD CONSTRAINT "sales_order_item_taxes_soItemId_fkey" 
  FOREIGN KEY ("soItemId") REFERENCES "sales_order_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "sales_order_item_taxes" ADD CONSTRAINT "sales_order_item_taxes_taxId_fkey" 
  FOREIGN KEY ("taxId") REFERENCES "taxes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "deliveries" ADD CONSTRAINT "deliveries_salesOrderId_fkey" 
  FOREIGN KEY ("salesOrderId") REFERENCES "sales_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "deliveries" ADD CONSTRAINT "deliveries_storeId_fkey" 
  FOREIGN KEY ("storeId") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "delivery_items" ADD CONSTRAINT "delivery_items_deliveryId_fkey" 
  FOREIGN KEY ("deliveryId") REFERENCES "deliveries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "delivery_items" ADD CONSTRAINT "delivery_items_salesOrderItemId_fkey" 
  FOREIGN KEY ("salesOrderItemId") REFERENCES "sales_order_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;
```

### Step 4: Apply to All Tenant Databases

Use the existing migration script:

```bash
# Using PowerShell on Windows
.\migrate-tenant-databases.bat

# Or using Node directly
npx tsx scripts/migrate-tenant-databases.ts
```

The script will:
1. Connect to main database
2. Get all tenants
3. For each tenant:
   - Connect to tenant database
   - Apply migration
   - Log results

### Step 5: Verify Migration

```sql
-- Check if tables exist
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
  AND table_name IN (
    'sales_orders',
    'sales_order_items',
    'sales_order_item_taxes',
    'deliveries',
    'delivery_items'
  );

-- Check if enums exist
SELECT typname 
FROM pg_type 
WHERE typname IN ('SalesOrderStatus', 'DeliveryStatus');

-- Check indexes
SELECT indexname 
FROM pg_indexes 
WHERE tablename IN (
  'sales_orders',
  'sales_order_items',
  'sales_order_item_taxes',
  'deliveries',
  'delivery_items'
);
```

### Step 6: Regenerate Prisma Client

```bash
# Generate updated Prisma client with new models
npx prisma generate --schema prisma/schema-tenant.prisma
```

### Step 7: Test the Schema

```typescript
import { TenantDatabaseManager } from '@/lib/tenant-database-manager'

async function testSalesOrderSchema(tenantId: string, databaseUrl: string) {
  const client = TenantDatabaseManager.getTenantClient(databaseUrl, tenantId)
  
  try {
    // Test creating a sales order
    const salesOrder = await client.salesOrder.create({
      data: {
        soNumber: "SO-TEST-0001",
        customerId: "test_customer_id",
        storeId: "test_store_id",
        orderDate: new Date(),
        status: "DRAFT",
        subtotal: 100,
        taxAmount: 10,
        total: 110,
      }
    })
    
    console.log("✅ Sales order created:", salesOrder.id)
    
    // Test creating a delivery
    const delivery = await client.delivery.create({
      data: {
        deliveryNumber: "DEL-TEST-0001",
        salesOrderId: salesOrder.id,
        storeId: "test_store_id",
        deliveryDate: new Date(),
        status: "PENDING",
      }
    })
    
    console.log("✅ Delivery created:", delivery.id)
    
    // Cleanup
    await client.delivery.delete({ where: { id: delivery.id } })
    await client.salesOrder.delete({ where: { id: salesOrder.id } })
    
    console.log("✅ Test successful - schema is working!")
    
  } catch (error) {
    console.error("❌ Test failed:", error)
  }
}
```

## Rollback Plan

If migration fails, rollback steps:

### Option 1: Restore from Backup
```bash
# Restore tenant database from backup
psql -U postgres -d tenant_store-1_xxxxx < backup_tenant_1_YYYYMMDD.sql
```

### Option 2: Drop New Tables
```sql
-- Drop tables in reverse order (respecting foreign keys)
DROP TABLE IF EXISTS "delivery_items" CASCADE;
DROP TABLE IF EXISTS "deliveries" CASCADE;
DROP TABLE IF EXISTS "sales_order_item_taxes" CASCADE;
DROP TABLE IF EXISTS "sales_order_items" CASCADE;
DROP TABLE IF EXISTS "sales_orders" CASCADE;

-- Drop enums
DROP TYPE IF EXISTS "DeliveryStatus";
DROP TYPE IF EXISTS "SalesOrderStatus";
```

## Common Issues

### Issue 1: Foreign Key Constraint Fails
**Symptom:** Error about missing referenced table/column
**Solution:** Ensure all referenced tables exist (customers, stores, products, etc.)

### Issue 2: Enum Already Exists
**Symptom:** `type "SalesOrderStatus" already exists`
**Solution:** 
```sql
-- Check existing enums
SELECT * FROM pg_type WHERE typname = 'SalesOrderStatus';
-- Drop if needed
DROP TYPE IF EXISTS "SalesOrderStatus" CASCADE;
```

### Issue 3: Migration Timeout
**Symptom:** Migration times out on large databases
**Solution:** Increase timeout in migration script or apply manually per tenant

### Issue 4: Unique Constraint Violation
**Symptom:** Error on soNumber or deliveryNumber unique constraint
**Solution:** Ensure no existing data conflicts with unique constraints

## Post-Migration Tasks

1. **Update Account Mappings**
   - Add sales-related account mappings
   - Configure AR, Revenue, Output Tax, COGS accounts

2. **Set Up Permissions**
   ```sql
   -- Add sales-orders module
   INSERT INTO modules (id, name, description, "isActive")
   VALUES ('sales-orders', 'Sales Orders', 'Manage customer sales orders', true);
   
   -- Add deliveries module
   INSERT INTO modules (id, name, description, "isActive")
   VALUES ('deliveries', 'Deliveries', 'Manage order deliveries', true);
   ```

3. **Initialize Number Sequences**
   - Set up SO number counter per store
   - Set up delivery number counter per store

4. **Test Data**
   - Create sample sales order
   - Create sample delivery
   - Test invoice creation from SO
   - Test payment processing

## Verification Checklist

- [ ] All 5 new tables created
- [ ] All indexes created
- [ ] All foreign keys created
- [ ] 2 new enums created
- [ ] Prisma client regenerated
- [ ] Test sales order creation works
- [ ] Test delivery creation works
- [ ] Test relationships (SO → Items, Delivery → Items)
- [ ] No existing data corrupted
- [ ] Application starts without errors
- [ ] TypeScript compilation successful

## Migration Status Tracking

Keep track of tenant migrations:

```typescript
// Create a migration log table (in main database)
CREATE TABLE migration_logs (
  id SERIAL PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  migration_name TEXT NOT NULL,
  status TEXT NOT NULL, -- 'success', 'failed', 'pending'
  error_message TEXT,
  started_at TIMESTAMP NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id)
);

// Log each migration
INSERT INTO migration_logs (tenant_id, migration_name, status)
VALUES ('tenant_id', 'add_sales_order_system', 'success');
```

## Summary

The migration adds a complete Sales Order system with 5 new tables, 2 enums, and necessary relationships. Follow the steps carefully, verify each tenant migration, and maintain backups.

**Estimated Time:** 2-5 minutes per tenant database  
**Downtime Required:** None (if using connection pooling)  
**Data Loss Risk:** None (only adding new tables)  
**Rollback Complexity:** Low (can drop tables if needed)

---

**Status:** Ready for Migration  
**Schema Version:** After add_sales_order_system  
**Last Updated:** 2025-12-07
