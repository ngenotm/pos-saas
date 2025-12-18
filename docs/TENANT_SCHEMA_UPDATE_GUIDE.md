# Tenant Schema Update Guide

## Overview
This guide explains how to update tenant database schemas when changes are made to `schema-tenant.prisma`.

## What Gets Updated

### New ENUM Types Added:
- `SalesOrderStatus` - Sales order lifecycle status
- `SalesOrderFulfillmentStatus` - Order fulfillment tracking
- `DeliveryStatus` - Delivery order status
- `ResourceType` - Appointment resource types (STAFF, ROOM, EQUIPMENT, VEHICLE, OTHER)
- `AppointmentStatus` - Appointment lifecycle status
- `AppointmentPaymentStatus` - Appointment payment tracking
- `InvoiceStatus`, `InvoicePaymentStatus` - Invoice tracking
- `BillStatus`, `BillPaymentStatus` - Bill tracking
- `PurchaseOrderStatus` - Purchase order tracking
- `JournalEntryStatus` - Accounting entry status
- `ProjectStatus`, `TaskStatus`, `TaskPriority` - Project management
- `TimesheetStatus` - Timesheet approval workflow
- `GiftCardStatus` - Gift card tracking
- `KitchenTicketStatus` - Restaurant kitchen ticket status
- `SyncStatus` - Synchronization status
- `RefundMethod` - Refund method types

### New Tables Created:

#### Sales Order System:
1. **sales_orders** - Main sales order table
   - Order tracking with status and fulfillment
   - Links to stores, customers, employees
   - Financial tracking (subtotal, tax, discount, total, balance)

2. **sales_order_items** - Line items for sales orders
   - Product/variant references
   - Quantity and pricing
   - Fulfillment tracking

3. **delivery_orders** - Delivery tracking
   - Links to sales orders (one-to-one)
   - Delivery address and scheduling
   - Driver assignment
   - Delivery status tracking

#### Appointment System:
4. **appointment_services** - Bookable services
   - Service definitions (name, duration, price)
   - Booking rules (advance booking, max capacity)
   - Category and display order

5. **appointment_resources** - Schedulable resources
   - Staff, rooms, equipment, vehicles
   - Availability configuration
   - Links to employees for STAFF type

6. **appointment_service_resources** - Service-resource mapping
   - Which resources can provide which services
   - Many-to-many junction table

7. **appointment_resource_time_off** - Resource unavailability
   - Block time periods for resources
   - Recurring unavailability support
   - Reason tracking

8. **appointments** - Main appointment records
   - Booking details and scheduling
   - Customer information
   - Status and payment tracking
   - Financial information

9. **appointment_service_items** - Multiple services per appointment
   - Service-resource assignment
   - Quantity and pricing per service
   - Duration tracking

10. **appointment_history** - Audit trail
    - Track all appointment changes
    - Old/new value comparison
    - Change reason and actor tracking

### Modified Tables:

#### orders table:
- Added `isRefund` (BOOLEAN) - Mark refund orders
- Added `originalOrderId` (TEXT) - Link refunds to original orders
- Added index on `originalOrderId`

#### employees table:
- Added `roleId` (TEXT) - Link to roles table
- Added index on `roleId`

## Prerequisites

Before running the update:

1. **Backup all databases**
   ```bash
   pg_dump -U saas -h localhost pos_saas_main > main_backup.sql
   pg_dump -U saas -h localhost tenant_* > tenant_backup.sql
   ```

2. **Generate latest Prisma client**
   ```bash
   npx prisma generate --schema=./prisma/schema-tenant.prisma
   ```

3. **Verify database connectivity**
   - Ensure PostgreSQL is running
   - Check `.env` file has correct database URLs
   - Test connection with `psql` or similar

## Running the Update

### Method 1: Using PowerShell Script (Recommended)

```powershell
.\update-current-tenant-schema.ps1
```

This will:
- Show a warning message
- Ask for confirmation
- Update all tenant databases
- Show progress for each tenant
- Display success/failure status

### Method 2: Using npm/npx directly

```bash
npx tsx scripts/update-tenant-schema.ts
```

### Method 3: Using Node.js

```bash
# Compile TypeScript first
npx tsc scripts/update-tenant-schema.ts --outDir dist

# Run the compiled JavaScript
node dist/scripts/update-tenant-schema.js
```

## What Happens During Update

The script will:

1. **Connect to main database** to get list of tenants
2. **For each tenant:**
   - Connect to tenant database
   - Create new ENUM types (if not exists)
   - Create new tables (if not exists)
   - Add new columns to existing tables
   - Create indexes
   - Show progress messages
3. **Report results** for each tenant
4. **Disconnect** from all databases

## Output Example

```
🚀 Starting tenant schema update...

📊 Found 3 tenant(s) to update

🔄 Updating schema for tenant: Tenant A
   Database: /tenant_a_db
   📋 Creating/updating ENUM types...
   📊 Creating new tables...
   🔧 Adding new columns to existing tables...
   ✅ Schema update completed for Tenant A

🔄 Updating schema for tenant: Tenant B
   Database: /tenant_b_db
   📋 Creating/updating ENUM types...
   📊 Creating new tables...
   🔧 Adding new columns to existing tables...
   ✅ Schema update completed for Tenant B

✨ All tenant schemas updated successfully!
```

## Error Handling

If an error occurs:
- The script will show the error message
- The specific tenant that failed will be identified
- Other tenants will still be processed
- The script will exit with code 1

Common errors:
- **Connection refused**: PostgreSQL not running
- **Permission denied**: Check database user permissions
- **Syntax error**: ENUM type already exists with different values
- **Table already exists**: Can be safely ignored (IF NOT EXISTS used)

## Verification

After running the update, verify:

1. **Check tables exist:**
   ```sql
   \dt sales_orders
   \dt appointment_*
   \dt delivery_orders
   ```

2. **Check ENUM types:**
   ```sql
   \dT+ SalesOrderStatus
   \dT+ AppointmentStatus
   \dT+ DeliveryStatus
   ```

3. **Check new columns:**
   ```sql
   \d orders
   \d employees
   ```

4. **Test a query:**
   ```sql
   SELECT * FROM sales_orders LIMIT 1;
   SELECT * FROM appointment_services LIMIT 1;
   ```

## Rollback

If you need to rollback:

1. **Restore from backup:**
   ```bash
   psql -U saas -h localhost pos_saas_main < main_backup.sql
   psql -U saas -h localhost tenant_database < tenant_backup.sql
   ```

2. **Or manually drop new tables:**
   ```sql
   DROP TABLE IF EXISTS appointment_history CASCADE;
   DROP TABLE IF EXISTS appointment_service_items CASCADE;
   DROP TABLE IF EXISTS appointments CASCADE;
   DROP TABLE IF EXISTS appointment_resource_time_off CASCADE;
   DROP TABLE IF EXISTS appointment_service_resources CASCADE;
   DROP TABLE IF EXISTS appointment_resources CASCADE;
   DROP TABLE IF EXISTS appointment_services CASCADE;
   DROP TABLE IF EXISTS delivery_orders CASCADE;
   DROP TABLE IF EXISTS sales_order_items CASCADE;
   DROP TABLE IF EXISTS sales_orders CASCADE;
   
   -- Remove new columns
   ALTER TABLE orders DROP COLUMN IF EXISTS "isRefund";
   ALTER TABLE orders DROP COLUMN IF EXISTS "originalOrderId";
   ALTER TABLE employees DROP COLUMN IF EXISTS "roleId";
   
   -- Drop new ENUM types
   DROP TYPE IF EXISTS "SalesOrderStatus" CASCADE;
   DROP TYPE IF EXISTS "SalesOrderFulfillmentStatus" CASCADE;
   DROP TYPE IF EXISTS "DeliveryStatus" CASCADE;
   DROP TYPE IF EXISTS "ResourceType" CASCADE;
   DROP TYPE IF EXISTS "AppointmentStatus" CASCADE;
   DROP TYPE IF EXISTS "AppointmentPaymentStatus" CASCADE;
   ```

## Next Steps

After successful schema update:

1. **Update Prisma client in your code:**
   ```bash
   npx prisma generate --schema=./prisma/schema-tenant.prisma
   ```

2. **Restart your application:**
   ```bash
   npm run dev
   ```

3. **Test the new features:**
   - Try creating a sales order
   - Try booking an appointment
   - Test the new API endpoints

## Troubleshooting

### "Connection refused" error
- Check if PostgreSQL is running: `Get-Service postgresql*`
- Start PostgreSQL service if needed
- Verify connection string in `.env`

### "Permission denied" error
- Check database user has CREATE TABLE permissions
- Grant permissions: `GRANT ALL ON DATABASE tenant_db TO saas;`

### "Type already exists" error
- This is safe to ignore (script uses IF NOT EXISTS)
- Or manually check: `\dT+` in psql

### "Table already exists" error
- This is safe to ignore (script uses IF NOT EXISTS)
- The table won't be recreated

## Support

If you encounter issues:
1. Check the error message carefully
2. Verify database connectivity
3. Check PostgreSQL logs
4. Review the backup before attempting fixes
5. Contact the development team

## Notes

- The script is **idempotent** - safe to run multiple times
- Existing data is **never deleted**
- All operations use `IF NOT EXISTS` to prevent errors
- Indexes are created with `IF NOT EXISTS`
- The script handles multiple tenants automatically

---

**Last Updated:** December 12, 2025
**Version:** 1.0.0
