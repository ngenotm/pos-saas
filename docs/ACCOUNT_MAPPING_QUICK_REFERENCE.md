# Default Account Mappings - Quick Reference

## 📊 Account Mappings Structure

```typescript
{
  purchaseOrderMappings: {
    inventoryAssetAccountId: string    // 1200 - Inventory
    accountsPayableAccountId: string   // 2000 - Accounts Payable
    inputTaxAccountId: string          // 2100 - Sales Tax Payable
  },
  
  billMappings: {
    expenseAccountId: string           // 6300 - Office Supplies
    accountsPayableAccountId: string   // 2000 - Accounts Payable
    inputTaxAccountId: string          // 2100 - Sales Tax Payable
  },
  
  paymentMappings: {
    methodMappings: [{
      methodId: string                 // 'default_cash'
      methodName: string               // 'Cash'
      accountId: string                // 1000 - Cash
    }]
  },
  
  salesMappings: {
    revenueAccountId: string           // 4000 - Sales Revenue
    accountsReceivableAccountId: string // 1100 - Accounts Receivable
    outputTaxAccountId: string         // 2100 - Sales Tax Payable
  },
  
  inventoryMappings: {
    inventoryAssetAccountId: string    // 1200 - Inventory
    cogsAccountId: string              // 5000 - Cost of Goods Sold
    adjustmentAccountId: string        // 5000 - Cost of Goods Sold
  }
}
```

## 🗺️ Default Accounts Used

| Code | Account Name | Type | Category | Usage |
|------|-------------|------|----------|--------|
| **1000** | Cash | ASSET | CURRENT_ASSET | Payment methods, cash transactions |
| **1100** | Accounts Receivable | ASSET | CURRENT_ASSET | Sales on credit, customer payments |
| **1200** | Inventory | ASSET | CURRENT_ASSET | Product stock, purchase orders |
| **2000** | Accounts Payable | LIABILITY | CURRENT_LIABILITY | Bills, purchase orders payable |
| **2100** | Sales Tax Payable | LIABILITY | CURRENT_LIABILITY | Input/output tax, VAT |
| **4000** | Sales Revenue | REVENUE | OPERATING_REVENUE | Sales transactions |
| **5000** | Cost of Goods Sold | EXPENSE | COST_OF_GOODS_SOLD | Inventory sold, adjustments |
| **6300** | Office Supplies | EXPENSE | OPERATING_EXPENSE | Bills, general expenses |

## 🔄 Transaction Flow Examples

### Purchase Order Flow
```
Purchase Order Created:
  DR: Inventory (1200)              $1000
  CR: Accounts Payable (2000)               $900
  CR: Input Tax Payable (2100)              $100

Payment Made:
  DR: Accounts Payable (2000)       $1000
  CR: Cash (1000)                           $1000
```

### Sales Flow
```
Sale Made:
  DR: Accounts Receivable (1100)    $1100
  CR: Sales Revenue (4000)                  $1000
  CR: Output Tax Payable (2100)             $100

  DR: COGS (5000)                   $600
  CR: Inventory (1200)                      $600

Payment Received:
  DR: Cash (1000)                   $1100
  CR: Accounts Receivable (1100)            $1100
```

### Bill Flow
```
Bill Created:
  DR: Office Supplies (6300)        $500
  DR: Input Tax Payable (2100)      $50
  CR: Accounts Payable (2000)               $550

Payment Made:
  DR: Accounts Payable (2000)       $550
  CR: Cash (1000)                           $550
```

### Inventory Adjustment Flow
```
Inventory Write-off (loss):
  DR: COGS (5000)                   $100
  CR: Inventory (1200)                      $100

Inventory Found (gain):
  DR: Inventory (1200)              $50
  CR: COGS (5000)                           $50
```

## 🛠️ How to Use

### For New Tenants
- ✅ Automatically seeded during signup
- ✅ Ready to use immediately
- ✅ Can be customized in admin UI

### For Existing Tenants
```bash
# Run migration script
npx tsx scripts/seed-existing-tenant-account-mappings.ts
```

### Check Mappings
```sql
-- View account mappings
SELECT 
  "tenantId",
  "purchaseOrderMappings"->>'inventoryAssetAccountId' as po_inventory,
  "salesMappings"->>'revenueAccountId' as sales_revenue,
  "paymentMappings"->>'methodMappings' as payment_methods
FROM account_mappings
WHERE "tenantId" = 'YOUR_TENANT_ID';
```

### Update Mappings via API
```typescript
// POST /api/tenant/account-mappings
{
  purchaseOrderMappings: {
    inventoryAssetAccountId: "acc_1200",
    accountsPayableAccountId: "acc_2000",
    inputTaxAccountId: "acc_2100"
  },
  // ... other mappings
}
```

## 📋 Validation Rules

### All Mappings
- ✅ Account IDs must exist in accounts table
- ✅ Accounts must be active (isActive = true)
- ✅ Account types must match expected categories

### Specific Rules
| Mapping | Required Account Type | Category |
|---------|----------------------|----------|
| inventoryAssetAccountId | ASSET | CURRENT_ASSET |
| accountsPayableAccountId | LIABILITY | CURRENT_LIABILITY |
| accountsReceivableAccountId | ASSET | CURRENT_ASSET |
| revenueAccountId | REVENUE | OPERATING_REVENUE |
| cogsAccountId | EXPENSE | COST_OF_GOODS_SOLD |
| expenseAccountId | EXPENSE | OPERATING_EXPENSE |
| inputTaxAccountId | LIABILITY | CURRENT_LIABILITY |
| outputTaxAccountId | LIABILITY | CURRENT_LIABILITY |

## 🔍 Troubleshooting

### Mappings Not Found
```typescript
// Check if mappings exist
const mapping = await tenantDb.accountMapping.findUnique({
  where: { tenantId }
})

if (!mapping) {
  // Run seeding manually
  await TenantDatabaseManager.seedDefaultAccountMapping(
    databaseUrl, 
    tenantId
  )
}
```

### Account Not Found
```sql
-- Verify accounts exist
SELECT id, code, name, type, category 
FROM accounts 
WHERE code IN ('1000', '1100', '1200', '2000', '2100', '4000', '5000', '6300');
```

### Invalid Account Type
```sql
-- Check account details
SELECT 
  a.code,
  a.name,
  a.type,
  a.category,
  CASE 
    WHEN a.code = '1200' AND a.type != 'ASSET' THEN '⚠️ Wrong type'
    WHEN a.code = '2000' AND a.type != 'LIABILITY' THEN '⚠️ Wrong type'
    WHEN a.code = '4000' AND a.type != 'REVENUE' THEN '⚠️ Wrong type'
    WHEN a.code = '5000' AND a.type != 'EXPENSE' THEN '⚠️ Wrong type'
    ELSE '✅ OK'
  END as status
FROM accounts a
WHERE a.code IN ('1200', '2000', '4000', '5000');
```

## 🎯 Customization Guide

### Add Payment Method Mapping
```typescript
const mapping = await tenantDb.accountMapping.findUnique({
  where: { tenantId }
})

const paymentMappings = mapping.paymentMappings as any
paymentMappings.methodMappings.push({
  methodId: 'bank_transfer',
  methodName: 'Bank Transfer',
  accountId: 'acc_1050' // Bank Account
})

await tenantDb.accountMapping.update({
  where: { tenantId },
  data: { paymentMappings }
})
```

### Change Default Expense Account
```typescript
await tenantDb.accountMapping.update({
  where: { tenantId },
  data: {
    billMappings: {
      ...currentBillMappings,
      expenseAccountId: 'acc_6000' // Salaries & Wages
    }
  }
})
```

### Add Custom Revenue Account
```typescript
await tenantDb.accountMapping.update({
  where: { tenantId },
  data: {
    salesMappings: {
      ...currentSalesMappings,
      revenueAccountId: 'acc_4100' // Service Revenue
    }
  }
})
```

## 📚 Related Documentation

- [ACCOUNT_MAPPING_SEED_SUMMARY.md](./ACCOUNT_MAPPING_SEED_SUMMARY.md) - Implementation summary
- [ACCOUNT_MAPPING_SEED_UPDATE.md](./ACCOUNT_MAPPING_SEED_UPDATE.md) - Detailed update guide
- [ACCOUNT_MAPPING_COMPLETE.md](./ACCOUNT_MAPPING_COMPLETE.md) - Complete system documentation
- [ACCOUNT_MAPPING_IMPLEMENTATION.md](./ACCOUNT_MAPPING_IMPLEMENTATION.md) - Implementation details

## 🚀 Quick Commands

```bash
# View migration script help
npx tsx scripts/seed-existing-tenant-account-mappings.ts

# Test account mapping seeding
npx tsx scripts/seed-existing-tenant-account-mappings.ts

# Check Prisma schema
cat prisma/schema-tenant.prisma | grep -A 20 "model AccountMapping"

# Generate Prisma client
npx prisma generate --schema=./prisma/schema-tenant.prisma
```

---

**Last Updated:** December 18, 2025  
**Version:** 1.0  
**Status:** ✅ Production Ready
