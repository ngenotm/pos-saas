# Tenant Database Manager - Sales Order Update

**Date:** December 7, 2025  
**File Updated:** `lib/tenant-database-manager.ts`  
**Related Schema:** `prisma/schema-tenant.prisma`

## Overview

Updated the tenant-database-manager.ts to include the complete sales order system that matches the schema-tenant.prisma file. This ensures that new tenant databases will have all the necessary tables for sales order management.

## Changes Made

### 1. Added SalesOrderStatus Enum

Added the `SalesOrderStatus` enum type with 8 status values:

```sql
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
```

**Location:** After `PurchaseOrderStatus` enum definition (around line 1466)

### 2. Created sales_orders Table

Added complete sales order header table with:

**Fields:**
- `id` - Primary key
- `soNumber` - Sales order number (e.g., "SO-2024-0001")
- `customerId` - Link to customer
- `storeId` - Link to store
- `orderDate` - Order date
- `deliveryDate` - Actual delivery date
- `expectedDeliveryDate` - Expected delivery date
- `reference` - Customer's PO or reference number
- `subtotal`, `taxAmount`, `total` - Financial amounts
- `status` - Order status (uses SalesOrderStatus enum)
- `invoiceId` - Link to invoice when created
- `notes` - Additional notes
- `createdBy`, `approvedBy`, `approvedAt` - Audit fields
- `createdAt`, `updatedAt` - Timestamps

**Foreign Keys:**
- `customerId` → `customers(id)` ON DELETE CASCADE
- `storeId` → `stores(id)` ON DELETE CASCADE
- `invoiceId` → `invoices(id)` ON DELETE SET NULL

**Indexes:**
- `customerId`
- `storeId`
- `orderDate`
- `status`
- `invoiceId`

**Unique Constraint:**
- `(soNumber, storeId)` - Ensures unique SO numbers per store

### 3. Created sales_order_items Table

Added sales order line items table with:

**Fields:**
- `id` - Primary key
- `salesOrderId` - Link to sales order
- `productId` - Link to product (optional)
- `variantCombinationId` - Link to variant (optional)
- `description` - Item description
- `quantity` - Ordered quantity (DECIMAL 10,3)
- `unitPrice` - Price per unit (DECIMAL 10,2)
- `deliveredQty` - Quantity delivered (DECIMAL 10,3, default 0)
- `subtotal`, `taxAmount`, `total` - Amounts
- `createdAt`, `updatedAt` - Timestamps

**Foreign Keys:**
- `salesOrderId` → `sales_orders(id)` ON DELETE CASCADE
- `productId` → `products(id)` ON DELETE SET NULL
- `variantCombinationId` → `product_variant_combinations(id)` ON DELETE SET NULL

**Indexes:**
- `salesOrderId`
- `productId`
- `variantCombinationId`

**Key Feature:** The `deliveredQty` field allows tracking partial deliveries.

### 4. Created sales_order_item_taxes Table

Added tax details junction table with:

**Fields:**
- `id` - Primary key
- `soItemId` - Link to sales order item
- `taxId` - Link to tax definition
- `taxName` - Tax name (snapshot)
- `taxRate` - Tax rate (DECIMAL 5,2)
- `taxType` - INCLUDE or EXCLUDE
- `taxAmount` - Calculated tax amount
- `createdAt` - Timestamp

**Foreign Keys:**
- `soItemId` → `sales_order_items(id)` ON DELETE CASCADE
- `taxId` → `taxes(id)` ON DELETE CASCADE

**Indexes:**
- `soItemId`
- `taxId`

### 5. Updated inventory_transactions Table

Added support for linking inventory transactions to sales order items:

**New Column:**
- `salesOrderItemId` TEXT - Links to sales_order_items

**Migration Logic:**
```sql
-- Add column if it doesn't exist
ALTER TABLE inventory_transactions ADD COLUMN "salesOrderItemId" TEXT;

-- Add foreign key constraint
ALTER TABLE inventory_transactions 
  ADD CONSTRAINT "inventory_transactions_salesOrderItemId_fkey" 
  FOREIGN KEY ("salesOrderItemId") 
  REFERENCES sales_order_items(id) 
  ON DELETE SET NULL;

-- Create index
CREATE INDEX "inventory_transactions_salesOrderItemId_idx" 
  ON inventory_transactions("salesOrderItemId");
```

**Location:** In the POST-TABLE-CREATION MIGRATIONS section (around line 1900)

## Database Migration Strategy

The update uses a safe migration strategy:

1. **Enum Creation:** Uses `DO $$ BEGIN ... EXCEPTION WHEN duplicate_object THEN null; END $$;` to avoid errors on existing databases

2. **Table Creation:** Uses `CREATE TABLE IF NOT EXISTS` to only create tables in new databases

3. **Column Addition:** Uses conditional column addition:
   ```sql
   DO $$ BEGIN
     IF NOT EXISTS (SELECT 1 FROM information_schema.columns ...) THEN
       ALTER TABLE ... ADD COLUMN ...;
     END IF;
   END $$;
   ```

4. **Constraint Addition:** Uses conditional constraint addition:
   ```sql
   DO $$ BEGIN
     IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints ...) THEN
       ALTER TABLE ... ADD CONSTRAINT ...;
     END IF;
   END $$;
   ```

5. **Index Creation:** Uses `CREATE INDEX IF NOT EXISTS` for safety

## System Architecture

### Sales Order Flow

```
1. Create Sales Order (DRAFT)
   ↓
2. Customer Confirms (CONFIRMED)
   ↓
3. Process Order (PROCESSING)
   ↓
4. Deliver Items (PARTIALLY_DELIVERED / DELIVERED)
   - Updates deliveredQty on sales_order_items
   - Creates inventory_transactions with salesOrderItemId
   ↓
5. Generate Invoice (INVOICED)
   - Links invoice via invoiceId field
   ↓
6. Close Order (CLOSED)
```

### Inventory Tracking

The `inventory_transactions` table now supports two types of transactions:

1. **Purchase Orders:** Links via `purchaseOrderItemId`
   - Type: `IN` (inventory coming in)
   - Increases stock

2. **Sales Orders:** Links via `salesOrderItemId`
   - Type: `OUT` (inventory going out)
   - Decreases stock

### Key Relationships

```
Customer (1) ←→ (N) SalesOrder
Store (1) ←→ (N) SalesOrder
SalesOrder (1) ←→ (N) SalesOrderItem
SalesOrder (1) ←→ (0..1) Invoice
SalesOrderItem (1) ←→ (N) SalesOrderItemTax
SalesOrderItem (1) ←→ (N) InventoryTransaction
Product (1) ←→ (N) SalesOrderItem
ProductVariantCombination (1) ←→ (N) SalesOrderItem
Tax (1) ←→ (N) SalesOrderItemTax
```

## Testing Checklist

When testing new tenant creation:

- [ ] SalesOrderStatus enum is created
- [ ] sales_orders table is created with all fields
- [ ] sales_order_items table is created with all fields
- [ ] sales_order_item_taxes table is created with all fields
- [ ] All foreign keys are properly set up
- [ ] All indexes are created
- [ ] inventory_transactions has salesOrderItemId column
- [ ] Unique constraint on (soNumber, storeId) works
- [ ] Can create a sales order with items
- [ ] Can link sales order to invoice
- [ ] Can track delivered quantities
- [ ] Can create inventory transactions linked to sales order items

## Migration for Existing Databases

For existing tenant databases, the migrations will:

1. ✅ Create the SalesOrderStatus enum if it doesn't exist
2. ✅ Create sales_orders table if it doesn't exist
3. ✅ Create sales_order_items table if it doesn't exist
4. ✅ Create sales_order_item_taxes table if it doesn't exist
5. ✅ Add salesOrderItemId column to inventory_transactions if missing
6. ✅ Add foreign key constraint if missing
7. ✅ Create index if missing

All operations are idempotent and safe to run multiple times.

## API Development Next Steps

To complete the sales order system, you'll need to create:

1. **API Routes:**
   - `POST /api/sales-orders` - Create new sales order
   - `GET /api/sales-orders` - List sales orders
   - `GET /api/sales-orders/[id]` - Get sales order details
   - `PUT /api/sales-orders/[id]` - Update sales order
   - `DELETE /api/sales-orders/[id]` - Delete sales order
   - `POST /api/sales-orders/[id]/deliver` - Record delivery
   - `POST /api/sales-orders/[id]/invoice` - Generate invoice

2. **Services:**
   - Sales order number generation (SO-YYYY-NNNN format)
   - Inventory transaction creation on delivery
   - Invoice generation from sales order
   - Status transition validation
   - Partial delivery tracking

3. **UI Components:**
   - Sales order form
   - Sales order list with filters
   - Sales order details view
   - Delivery tracking interface
   - Invoice generation button

## Related Documentation

- [SALES_ORDER_SIMPLIFIED.md](./SALES_ORDER_SIMPLIFIED.md) - Complete sales order system design
- [INVOICE_SYSTEM_QUICK_REF.md](./INVOICE_SYSTEM_QUICK_REF.md) - Invoice system reference
- [DEFAULT_STORE_QUICK_REF.md](./DEFAULT_STORE_QUICK_REF.md) - Store setup reference

## Notes

- The sales order system mirrors the purchase order system for consistency
- Delivery tracking is simplified to use `deliveredQty` on items instead of separate delivery tables
- Inventory transactions are linked at the item level (not order level) for precise tracking
- The system supports partial deliveries by comparing `quantity` vs `deliveredQty`
- Invoice creation is optional - sales orders can exist without invoices
- All amounts use DECIMAL types for financial precision

## Version History

- **v1.0** (Dec 7, 2025): Initial implementation of sales order tables in tenant-database-manager
