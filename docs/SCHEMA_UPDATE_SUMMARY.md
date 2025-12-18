# Tenant Schema Update - Summary

## Files Created

### 1. `scripts/update-tenant-schema.ts`
**TypeScript migration script that updates all tenant databases**

**What it does:**
- Connects to the main database to get all tenants
- For each tenant database:
  - Creates 20+ new ENUM types
  - Creates 10 new tables for Sales Orders & Appointments
  - Adds new columns to existing tables
  - Creates indexes for performance
- Provides detailed progress logging
- Handles errors gracefully

**Tables Created:**
- `sales_orders` - Sales order management
- `sales_order_items` - SO line items
- `delivery_orders` - Delivery tracking
- `appointment_services` - Bookable services
- `appointment_resources` - Staff/rooms/equipment
- `appointment_service_resources` - Service-resource mapping
- `appointment_resource_time_off` - Resource unavailability
- `appointments` - Main appointment records
- `appointment_service_items` - Multiple services per appointment
- `appointment_history` - Audit trail

**ENUM Types Added:**
- `SalesOrderStatus`, `SalesOrderFulfillmentStatus`
- `DeliveryStatus`
- `ResourceType`
- `AppointmentStatus`, `AppointmentPaymentStatus`
- `InvoiceStatus`, `InvoicePaymentStatus`
- `BillStatus`, `BillPaymentStatus`
- `PurchaseOrderStatus`
- `JournalEntryStatus`
- `ProjectStatus`, `TaskStatus`, `TaskPriority`
- `TimesheetStatus`
- `GiftCardStatus`
- `KitchenTicketStatus`, `SyncStatus`, `RefundMethod`

**New Columns:**
- `orders.isRefund` - Mark refund orders
- `orders.originalOrderId` - Link to original order
- `employees.roleId` - Link to roles

### 2. `update-current-tenant-schema.ps1`
**PowerShell wrapper script for easy execution**

**Features:**
- User-friendly colored output
- Warning messages before execution
- Confirmation prompt
- Runs the TypeScript script via `tsx`
- Success/failure reporting

**Usage:**
```powershell
.\update-current-tenant-schema.ps1
```

### 3. `TENANT_SCHEMA_UPDATE_GUIDE.md`
**Comprehensive documentation**

**Sections:**
- Overview of what gets updated
- Prerequisites and preparation
- Step-by-step execution guide
- Error handling and troubleshooting
- Verification steps
- Rollback procedures
- Support information

## How to Use

### Before Running:

1. **Backup your databases!**
   ```bash
   pg_dump -U saas pos_saas_main > main_backup.sql
   ```

2. **Ensure PostgreSQL is running**
   ```powershell
   Get-Service postgresql*
   ```

3. **Check your `.env` file**
   - Verify `MAIN_DATABASE_URL` is correct
   - Verify tenant URLs are accessible

### Running the Update:

**Option 1: PowerShell Script (Recommended)**
```powershell
.\update-current-tenant-schema.ps1
```

**Option 2: Direct TypeScript**
```bash
npx tsx scripts/update-tenant-schema.ts
```

### After Running:

1. **Generate Prisma client:**
   ```bash
   npx prisma generate --schema=./prisma/schema-tenant.prisma
   ```

2. **Restart your app:**
   ```bash
   npm run dev
   ```

3. **Test the new features:**
   - Create a sales order
   - Book an appointment
   - Check delivery orders

## Safety Features

✅ **Idempotent** - Safe to run multiple times
✅ **Non-destructive** - Never deletes existing data
✅ **IF NOT EXISTS** - Skips if already created
✅ **Error handling** - Continues on non-critical errors
✅ **Detailed logging** - See exactly what's happening

## What's Updated

### Sales Order System
Complete order management with:
- Order creation and tracking
- Fulfillment management
- Delivery scheduling and tracking
- Financial tracking (subtotal, tax, discount, balance)

### Appointment System
Full booking system with:
- Service definitions (haircuts, massages, consultations, etc.)
- Resource scheduling (staff, rooms, equipment)
- Availability management
- Customer booking workflow
- Payment tracking
- Status lifecycle (booking → scheduled → in progress → completed)
- Audit trail

### Enhanced Features
- Refund order tracking
- Employee role assignments
- Project management enums
- Gift card system
- Kitchen ticket management
- Multi-status tracking for invoices, bills, and POs

## Integration with Existing System

The new tables integrate seamlessly:
- Sales orders link to `stores`, `customers`, `employees`
- Appointments link to `stores`, `customers`, `employees`
- Products can be added to sales orders
- Services link to appointment bookings
- All use existing `Payment` model

## Migration Strategy

The script uses a **additive migration** approach:
- ✅ Adds new tables
- ✅ Adds new columns
- ✅ Adds new ENUM types
- ❌ Does NOT modify existing data
- ❌ Does NOT drop anything

This means:
- **Zero downtime** - App continues to work
- **No data loss** - All existing data preserved
- **Gradual adoption** - New features optional

## Troubleshooting

### "ECONNREFUSED" Error
- PostgreSQL is not running
- Check service: `Get-Service postgresql*`
- Start service if needed

### "Permission Denied" Error
- Database user lacks permissions
- Grant permissions: `GRANT ALL ON DATABASE tenant_db TO saas;`

### "Type Already Exists" Error
- Safe to ignore - uses IF NOT EXISTS
- ENUM type already created

### "Table Already Exists" Error
- Safe to ignore - uses IF NOT EXISTS
- Table won't be recreated

## Next Steps

After successful update:

1. ✅ Update API routes for sales orders
2. ✅ Update API routes for appointments
3. ✅ Update UI components
4. ✅ Test end-to-end workflows
5. ✅ Update documentation

## Support

For issues:
1. Check error messages carefully
2. Review `TENANT_SCHEMA_UPDATE_GUIDE.md`
3. Verify database connectivity
4. Check PostgreSQL logs
5. Contact development team

---

## Quick Reference

### Run Update:
```powershell
.\update-current-tenant-schema.ps1
```

### Verify:
```sql
\dt sales_orders
\dt appointment_*
\dT+ SalesOrderStatus
```

### Rollback:
```bash
psql -U saas tenant_db < tenant_backup.sql
```

---

**Status:** ✅ Ready to Use
**Version:** 1.0.0
**Date:** December 12, 2025
