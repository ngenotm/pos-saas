# Schema Sync Error: Gift Card Status ENUM

## Problem

Error: `invalid input value for enum "GiftCardStatus": "INACTIVE"`

## Root Cause

The `GiftCardStatus` ENUM and related POS tables (gift_cards, coupons, loyalty_tiers, etc.) were recently added to the schema. Older tenant databases don't have these ENUMs, and PostgreSQL doesn't allow modifying ENUM values easily.

## Impact

- **New tenants**: Will get all new tables and features automatically ✅
- **Existing tenants**: Cannot add new POS features without ENUM migration ❌

## Immediate Solutions

### Option 1: Skip Existing Tenants (Recommended for now)

The new POS features are optional enhancements. Existing tenants can continue operating without:
- Gift cards
- Coupons
- Loyalty tiers
- Cash drawer sessions
- Kitchen tickets
- etc.

**Action**: Update documentation to note that these features are only available for new tenants or after manual migration.

### Option 2: Create Separate Migration for POS Features

Create a new migration script specifically for adding POS features to tenants that want them:

```bash
# New script: migrate-pos-features.ts
# Only run this on tenants that specifically request POS features
# Handles ENUM creation and table creation in correct order
```

### Option 3: Manual Per-Tenant Migration

For tenants that need these features now:

1. Connect to tenant database
2. Manually create ALL required ENUMs first:
   ```sql
   CREATE TYPE "GiftCardStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'EXPIRED', 'DEPLETED', 'CANCELLED');
   CREATE TYPE "CouponType" AS ENUM ('PERCENTAGE', 'FIXED_AMOUNT', 'FREE_SHIPPING', 'FREE_PRODUCT', 'BUY_X_GET_Y');
   -- ... etc for all new ENUMs
   ```
3. Then create the tables
4. Run the sync script again

## Long-term Solution

### Update tenant-database-manager.ts

The `lib/tenant-database-manager.ts` file (used for NEW tenant creation) should be updated to include all these new tables and ENUMs. This ensures:

✅ New tenants get all features automatically
✅ Consistent schema across all new tenants
✅ No need to run sync scripts for new tenants

### Create Feature-Specific Migrations

Instead of one large sync script, create smaller migrations for specific features:

- `migrate-gift-cards.ts` - Add gift card support
- `migrate-loyalty-program.ts` - Add loyalty tiers and transactions  
- `migrate-advanced-pos.ts` - Add cash drawer, kitchen tickets, etc.

Tenants can opt-in to features they need.

## Recommendation

1. **For Now**: 
   - Document that new POS features are only available for new tenants
   - Existing tenants continue with current features
   - No action needed

2. **Next Sprint**:
   - Update `tenant-database-manager.ts` with all new tables
   - Create opt-in migration scripts for specific features
   - Test migrations on staging tenants first

3. **Future**:
   - Implement feature flags in tenant settings
   - Allow tenants to enable features via admin panel
   - Run migrations automatically when features are enabled

## Current Workaround

If you need to run the sync script now and some tenants fail:

1. The script will continue processing other tenants ✅
2. Check the summary report for which tenants succeeded/failed
3. For failed tenants:
   - They continue working with current schema
   - New features just won't be available to them
   - Can be migrated later when needed

The sync script already has error handling that prevents one tenant's failure from stopping the entire process.

## Files Created

- `scripts/sync-tenant-database-schema.ts` - Main sync script (use carefully)
- `sync-tenant-database-schema.ps1` - PowerShell wrapper
- `sync-tenant-database-schema.bat` - Batch wrapper
- `TENANT_DATABASE_SCHEMA_SYNC.md` - Full documentation
- `SCHEMA_SYNC_ERROR_GIFTCARD.md` - This file

## Next Steps

**Immediate**: Just note the error and continue. Existing tenants work fine.

**Before next deployment**: Update `tenant-database-manager.ts` so NEW tenants get all features.

**For existing tenants wanting new features**: Create opt-in migration scripts.
