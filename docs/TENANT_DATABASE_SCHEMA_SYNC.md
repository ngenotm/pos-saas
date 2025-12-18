# Tenant Database Schema Sync

## Overview

This script synchronizes all tenant databases with the latest `schema-tenant.prisma` by adding missing ENUM types and tables. It ensures that existing tenant databases match the current schema definition without requiring a full recreation.

## What Gets Added

### New ENUM Types

1. **Project Management Enums**
   - `ProjectStatus`: PLANNING, ACTIVE, ON_HOLD, COMPLETED, CANCELLED, ARCHIVED
   - `ProjectPriority`: LOW, MEDIUM, HIGH, URGENT
   - `ProjectMemberRole`: OWNER, MANAGER, MEMBER, VIEWER
   - `TaskStatus`: TODO, IN_PROGRESS, IN_REVIEW, BLOCKED, DONE, CANCELLED
   - `TaskPriority`: LOW, MEDIUM, HIGH, URGENT
   - `TimesheetStatus`: DRAFT, SUBMITTED, APPROVED, REJECTED, INVOICED

2. **POS Enhancement Enums**
   - `OrderType`: WALK_IN, TAKEAWAY, DELIVERY, DINE_IN, RESERVATION, WHOLESALE
   - `RefundReason`: CUSTOMER_REQUEST, DEFECTIVE_PRODUCT, WRONG_ITEM, etc.
   - `CashDrawerActionType`: OPEN_SHIFT, CLOSE_SHIFT, CASH_IN, CASH_OUT, etc.
   - `GiftCardStatus`: ACTIVE, INACTIVE, EXPIRED, DEPLETED, CANCELLED
   - `CouponType`: PERCENTAGE, FIXED_AMOUNT, FREE_SHIPPING, FREE_PRODUCT, BUY_X_GET_Y
   - `LoyaltyTransactionType`: EARN, REDEEM, EXPIRE, ADJUST, BONUS
   - `ReceiptType`: SALE, REFUND, QUOTE, INVOICE, PACKING_SLIP
   - `DeliveryStatus`: PENDING, ASSIGNED, PICKED_UP, IN_TRANSIT, DELIVERED, FAILED, CANCELLED
   - `KitchenTicketStatus`: NEW, PREPARING, READY, SERVED, CANCELLED
   - `SyncStatus`: PENDING, SYNCED, FAILED, CONFLICT

### New Tables

1. **Appointment System**
   - `appointment_service_items` - Service items in appointments
   - `appointment_history` - Track appointment status changes
   - `appointment_settings` - Store-specific appointment configuration

2. **Cash Management**
   - `cash_drawer_sessions` - Track cash drawer open/close cycles
   - `cash_drawer_actions` - Track all cash movements

3. **Receipt Management**
   - `receipt_templates` - Customizable receipt templates per store

4. **Refund System**
   - `refunds` - Proper refund tracking
   - `refund_items` - Items being refunded
   - `refund_payments` - Refund payment methods

5. **Gift Cards & Loyalty**
   - `gift_cards` - Gift card management
   - `gift_card_transactions` - Gift card transaction history
   - `coupons` - Coupon/voucher management
   - `coupon_usages` - Track coupon usage
   - `loyalty_tiers` - Customer loyalty tiers
   - `loyalty_transactions` - Loyalty points transactions

6. **Kitchen Management**
   - `kitchen_tickets` - For F&B operations (kitchen display system)

7. **Payment Gateway**
   - `payment_gateway_configs` - Payment gateway configurations

8. **Advanced Inventory**
   - `inventory_batches` - Batch/lot tracking with expiry dates
   - `serial_numbers` - Serial number tracking for high-value items

9. **Synchronization**
   - `pos_sync_queue` - Offline POS synchronization queue

10. **Audit**
    - `audit_logs` - Comprehensive audit trail for all operations

### Schema Updates to Existing Tables

- **customers**: Added `loyaltyTierId` field for loyalty tier assignment

## Usage

### Method 1: PowerShell Script (Recommended for Windows)

```powershell
.\sync-tenant-database-schema.ps1
```

### Method 2: Batch Script

```cmd
sync-tenant-database-schema.bat
```

### Method 3: Direct Execution

```bash
npx tsx scripts/sync-tenant-database-schema.ts
```

## Features

### Safety Features
- ✅ **Idempotent**: Safe to run multiple times - won't fail if items already exist
- ✅ **Non-destructive**: Only adds missing items, never modifies or deletes existing data
- ✅ **Error handling**: Continues processing other tenants if one fails
- ✅ **Transaction safety**: Each tenant is processed separately
- ✅ **Detailed logging**: Shows progress for each tenant

### Process Flow

1. **Connect to Main Database**: Retrieves list of all tenants
2. **For Each Tenant**:
   - Connect to tenant database
   - Create missing ENUM types (using `DO $$ BEGIN ... EXCEPTION WHEN duplicate_object`)
   - Create missing tables (using `CREATE TABLE IF NOT EXISTS`)
   - Create missing indexes (using `CREATE INDEX IF NOT EXISTS`)
   - Add missing columns to existing tables
   - Report success/failure
3. **Summary Report**: Shows counts of successful and failed syncs

## Prerequisites

- Node.js and npm installed
- Access to main database (for tenant list)
- Access to all tenant databases
- Environment variables configured (`.env` file)

## Expected Output

```
🚀 Starting Tenant Database Schema Sync...

============================================================

📊 Found 3 tenant(s) to sync

📦 Syncing schema for tenant: Acme Corp (acme-corp)
  🔄 Creating missing ENUM types...
  ✅ ENUM types created successfully
  🔄 Creating missing tables...
  ✅ All missing tables created successfully
  ✅ Schema sync completed for Acme Corp

📦 Syncing schema for tenant: TechStart (techstart)
  🔄 Creating missing ENUM types...
  ✅ ENUM types created successfully
  🔄 Creating missing tables...
  ✅ All missing tables created successfully
  ✅ Schema sync completed for TechStart

============================================================

📋 SYNC SUMMARY
============================================================
✅ Successful: 3
❌ Failed: 0

============================================================

🎉 Sync process completed!

✅ Script finished successfully
```

## Troubleshooting

### Expected Behaviors (Not Errors)

#### 1. ENUM Addition Errors (Old Tenants)

If you see errors like:
```
invalid input value for enum "GiftCardStatus": "INACTIVE"
```

**This is expected and not a bug.** These tenants were created before new features (like gift cards, loyalty, etc.) were added. They will continue to work normally - they just won't have the new features until manually migrated.

#### 2. Skipped Tables (Dependency Protection)

The script intelligently skips tables that depend on features not present in the tenant:

**Appointment System Extension Tables** (requires base appointment system):
- `appointment_service_items`
- `appointment_history`
- `appointment_settings`

These tables will only be created if the tenant already has:
- `appointments` table
- `appointment_services` table
- `appointment_resources` table

You'll see messages like:
```
⏭️  Skipping appointment tables (base system not present)
```

**This is normal** - it means the tenant doesn't have the appointment feature yet, so we can't add extensions to it.

### Actual Issues

#### Issue: Connection timeout
**Solution**: Check database URLs in main database tenant records

#### Issue: Permission denied
**Solution**: Ensure database user has CREATE TYPE and CREATE TABLE privileges

### Advanced: Manual ENUM Migration

If you need to migrate old tenants with incompatible ENUMs:

**Problem**: The ENUM type already exists in the tenant database with different values than the current schema
**Example**: `invalid input value for enum "GiftCardStatus": "INACTIVE"`

**Why this happens**: 
- The tenant database was created with an older version of the schema
- The ENUM was created with different values or in different order
- PostgreSQL ENUMs are immutable - you cannot easily add/remove values

**Solutions**:

1. **Skip this tenant** (recommended):
   - The script will continue with other tenants
   - Note which tenants failed in the summary

2. **Manual ENUM update** (advanced):
   ```sql
   -- Connect to the problematic tenant database
   -- Add missing ENUM value (if it's just missing a value)
   ALTER TYPE "GiftCardStatus" ADD VALUE 'INACTIVE';
   
   -- If ENUM has wrong values, you'll need to:
   -- 1. Create a new ENUM with correct values
   -- 2. Alter tables to use new ENUM
   -- 3. Drop old ENUM
   -- This is complex and risky!
   ```

3. **Recreate tenant database** (nuclear option):
   - Export tenant data
   - Drop and recreate database
   - Import data back
   - Only for critical fixes

4. **Wait for official migration** (recommended):
   - The tables that fail are new features (gift cards, coupons, etc.)
   - Old tenants can continue without them
   - A future migration script can handle ENUM updates properly

### Issue: ENUM already exists but with different values
**Solution**: This script only creates new ENUMs. To modify existing ENUMs, manual migration is needed

### Issue: Foreign key constraint error
**Solution**: Script creates tables in dependency order. If error persists, check that referenced tables exist

## Important Notes

### What This Script Does NOT Do

❌ Does not modify existing columns or tables
❌ Does not delete any data or structures
❌ Does not modify existing ENUM values
❌ Does not run data migrations
❌ Does not affect `tenant-database-manager.ts` (used for NEW tenant creation only)

### Updating tenant-database-manager.ts

The `tenant-database-manager.ts` file is used for **creating NEW tenant databases** from scratch. It should be manually updated to include these new schema elements for future tenant creation. This sync script is for **existing tenants** only.

## When to Run This Script

Run this script when:
- ✅ You've added new tables to `schema-tenant.prisma`
- ✅ You've added new ENUM types to `schema-tenant.prisma`
- ✅ You need to sync existing tenant databases with schema changes
- ✅ After pulling schema changes from git
- ✅ Before deploying to production (run in staging first)

## Related Files

- `prisma/schema-tenant.prisma` - Source of truth for tenant schema
- `scripts/sync-tenant-database-schema.ts` - Main sync script
- `sync-tenant-database-schema.ps1` - PowerShell wrapper
- `sync-tenant-database-schema.bat` - Batch wrapper
- `lib/tenant-database-manager.ts` - For NEW tenant creation (not affected by this script)

## Next Steps After Running

1. ✅ Verify sync was successful for all tenants
2. ✅ Test new features in one tenant before rolling out
3. ✅ Update application code to use new tables/features
4. ✅ Update `tenant-database-manager.ts` for future tenant creation
5. ✅ Deploy to production

## Version History

- **v1.0** (2024-12-12): Initial version
  - Added 10 new ENUM types
  - Added 20+ new tables
  - Added support for POS enhancements, gift cards, loyalty, refunds, etc.
