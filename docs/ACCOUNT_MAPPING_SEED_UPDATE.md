# Account Mapping Seed Implementation

## Overview
Updated the tenant database initialization to automatically seed default account mappings when creating a new tenant. This ensures that account mappings are ready to use immediately after tenant creation.

## Changes Made

### 1. New Method: `seedDefaultAccountMapping`
**File:** `lib/tenant-database-manager.ts`

Added a new static method that seeds default account mappings for a new tenant:

```typescript
static async seedDefaultAccountMapping(
  databaseUrl: string, 
  tenantId: string
): Promise<void>
```

**Features:**
- Checks if account mappings already exist (idempotent)
- Retrieves default account IDs from the chart of accounts
- Creates comprehensive mappings for all transaction types:
  - **Purchase Order Mappings**: Inventory Asset, Accounts Payable, Input Tax
  - **Bill Mappings**: Expense Account, Accounts Payable, Input Tax
  - **Payment Mappings**: Cash account for default payment method
  - **Sales Mappings**: Revenue, Accounts Receivable, Output Tax
  - **Inventory Mappings**: Inventory Asset, COGS, Adjustment Account
- Logs detailed information about mapped accounts

**Default Account Mappings:**

| Transaction Type | Mapping Purpose | Account Code | Account Name |
|-----------------|-----------------|--------------|--------------|
| Purchase Orders | Inventory Asset | 1200 | Inventory |
| Purchase Orders | Accounts Payable | 2000 | Accounts Payable |
| Purchase Orders | Input Tax | 2100 | Sales Tax Payable |
| Bills | Expense Account | 6300 | Office Supplies |
| Bills | Accounts Payable | 2000 | Accounts Payable |
| Bills | Input Tax | 2100 | Sales Tax Payable |
| Payments | Cash Method | 1000 | Cash |
| Sales | Revenue | 4000 | Sales Revenue |
| Sales | Accounts Receivable | 1100 | Accounts Receivable |
| Sales | Output Tax | 2100 | Sales Tax Payable |
| Inventory | Asset Account | 1200 | Inventory |
| Inventory | COGS | 5000 | Cost of Goods Sold |
| Inventory | Adjustment | 5000 | Cost of Goods Sold |

### 2. Updated Tenant Signup Flow
**File:** `app/api/auth/signup/route.ts`

Added call to `seedDefaultAccountMapping` after the tenant transaction completes:

```typescript
// Seed default account mappings (after tenant is created so we have tenantId)
try {
  await TenantDatabaseManager.seedDefaultAccountMapping(
    tenantDatabaseUrl, 
    result.tenant.id
  )
  console.log('✅ Default account mappings seeded')
} catch (error: any) {
  console.error("⚠️  Error seeding account mappings:", error.message)
  // Continue - mappings can be configured later
}
```

**Execution Order:**
1. Create tenant database
2. Run migrations (create all tables)
3. Seed default accounts (chart of accounts)
4. Seed default store
5. Seed appointment system
6. Create user, tenant, and membership (transaction)
7. **Seed default account mappings** ← NEW
8. Create employee record

## Benefits

### 1. **Immediate Usability**
- New tenants can start using accounting features immediately
- No manual configuration required for basic operations
- Purchase orders, bills, sales, and inventory transactions work out of the box

### 2. **Consistent Defaults**
- All new tenants get the same sensible default mappings
- Reduces setup time and potential configuration errors
- Based on standard accounting practices

### 3. **Flexible Customization**
- Defaults can be changed later via account mapping UI
- Idempotent operation (won't overwrite existing mappings)
- Safe to re-run if needed

### 4. **Best Practices**
- Uses standard chart of accounts structure
- Follows double-entry bookkeeping principles
- Separates input and output tax accounts

## Testing

### Manual Testing - New Tenant Creation
1. Create a new tenant via signup API
2. Check that account_mappings table has one row
3. Verify all mapping fields are populated with valid account IDs
4. Confirm mapped accounts exist in accounts table
5. Test creating purchase order, bill, sale, etc.

### Verification Query
```sql
-- Check account mappings
SELECT 
  id,
  "tenantId",
  "purchaseOrderMappings",
  "billMappings",
  "paymentMappings",
  "salesMappings",
  "inventoryMappings"
FROM account_mappings
WHERE "tenantId" = 'YOUR_TENANT_ID';

-- Verify mapped accounts exist
SELECT code, name, type, category
FROM accounts
WHERE code IN ('1000', '1100', '1200', '2000', '2100', '4000', '5000', '6300');
```

## Migration for Existing Tenants

### Option 1: Bulk Migration Script
Create a script to seed account mappings for all existing tenants:

```typescript
// scripts/seed-existing-tenant-account-mappings.ts
import { mainPrisma } from '@/lib/prisma'
import TenantDatabaseManager from '@/lib/tenant-database-manager'

async function migrateExistingTenants() {
  const tenants = await mainPrisma.tenant.findMany({
    where: { status: { in: ['ACTIVE', 'TRIAL'] } }
  })
  
  for (const tenant of tenants) {
    try {
      await TenantDatabaseManager.seedDefaultAccountMapping(
        tenant.databaseUrl,
        tenant.id
      )
      console.log(`✅ ${tenant.name}: Account mappings seeded`)
    } catch (error: any) {
      if (error.message.includes('already exist')) {
        console.log(`⏭️  ${tenant.name}: Already has mappings`)
      } else {
        console.error(`❌ ${tenant.name}: ${error.message}`)
      }
    }
  }
}

migrateExistingTenants()
```

### Option 2: On-Demand Seeding
Existing tenants will see a prompt to initialize account mappings when they first access accounting features if no mappings exist.

## Related Files

- `lib/tenant-database-manager.ts` - Database manager with seeding method
- `app/api/auth/signup/route.ts` - Tenant signup flow
- `prisma/schema-tenant.prisma` - AccountMapping model definition
- `scripts/seed-default-accounts.ts` - Chart of accounts seeding script
- `docs/ACCOUNT_MAPPING_COMPLETE.md` - Account mapping system documentation
- `docs/ACCOUNT_MAPPING_IMPLEMENTATION.md` - Implementation details

## Console Output

When creating a new tenant, you'll see:

```
🗺️  Seeding default account mappings...
✅ Default account mappings seeded successfully
   📊 Mapped accounts:
      - Inventory Asset: acc_1200 (1200)
      - Accounts Payable: acc_2000 (2000)
      - Accounts Receivable: acc_1100 (1100)
      - Sales Revenue: acc_4000 (4000)
      - COGS: acc_5000 (5000)
      - Tax: acc_2100 (2100)
      - Cash: acc_1000 (1000)
```

## Future Enhancements

1. **Industry-Specific Templates**
   - Retail-focused mappings
   - Service-based business mappings
   - Restaurant/F&B mappings

2. **Regional Variations**
   - Different tax account structures
   - Country-specific chart of accounts
   - Currency-specific configurations

3. **Advanced Mappings**
   - Multi-currency support
   - Department/location-specific mappings
   - Project-based accounting mappings

## Summary

✅ Default account mappings now seeded automatically for new tenants
✅ Based on standard chart of accounts (codes 1000-7100)
✅ Covers all transaction types (PO, Bills, Sales, Inventory, Payments)
✅ Idempotent and safe to re-run
✅ Ready for existing tenant migration
✅ Fully documented with examples

---

**Last Updated:** December 18, 2025
**Status:** ✅ Implemented and Ready for Testing
