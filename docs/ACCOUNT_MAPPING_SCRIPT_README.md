# Account Mapping Generator Script

## Overview

This script automatically generates account mappings for tenant databases by analyzing the chart of accounts and creating intelligent mappings for:

- **Purchase Orders**: Inventory Asset, Accounts Payable, Input Tax
- **Bills**: Expense, Accounts Payable, Input Tax
- **Payments**: Maps each payment method to appropriate Bank/Cash accounts
- **Sales**: Revenue, Accounts Receivable, Output Tax
- **Inventory**: Inventory Asset, COGS, Adjustment

## Prerequisites

1. **Chart of Accounts**: Each tenant must have accounts created in their database
2. **Payment Methods**: Payment methods should be configured
3. **Environment**: `DATABASE_URL` must be set in `.env` file

## Installation

No installation required. The script is ready to use.

## Usage

### Run for a Single Tenant

```bash
# Windows (Command Prompt)
generate-account-mappings.bat <tenantId>

# Windows (PowerShell)
.\generate-account-mappings.ps1 <tenantId>

# Direct (Any OS)
npx tsx scripts/generate-account-mappings.ts <tenantId>
```

### Run for All Tenants

```bash
# Windows (Command Prompt)
generate-account-mappings.bat all

# Windows (PowerShell)
.\generate-account-mappings.ps1 all

# Direct (Any OS)
npx tsx scripts/generate-account-mappings.ts all
```

### Force Overwrite Existing Mappings

```bash
# Windows (PowerShell)
.\generate-account-mappings.ps1 <tenantId> -Force

# Direct (Any OS)
npx tsx scripts/generate-account-mappings.ts <tenantId> --force
```

## Examples

```bash
# Generate mappings for tenant_abc123
generate-account-mappings.bat tenant_abc123

# Generate mappings for all tenants
generate-account-mappings.bat all

# Overwrite existing mappings for tenant_abc123
.\generate-account-mappings.ps1 tenant_abc123 -Force
```

## How It Works

### 1. Account Discovery

The script searches for accounts using intelligent keyword matching:

| Mapping Type | Keywords Used | Account Type |
|-------------|---------------|--------------|
| Inventory Asset | inventory, stock, merchandise | ASSET (CURRENT_ASSET) |
| Accounts Payable | accounts payable, payable, ap, creditors | LIABILITY (CURRENT_LIABILITY) |
| Input Tax | input tax, input vat, vat input, tax receivable | ASSET (CURRENT_ASSET) |
| Expense | expense, operating expense, cost, opex | EXPENSE (OPERATING_EXPENSE) |
| Revenue | revenue, sales, income, sales revenue | REVENUE (OPERATING_REVENUE) |
| Accounts Receivable | accounts receivable, receivable, ar, debtors | ASSET (CURRENT_ASSET) |
| Output Tax | output tax, output vat, vat output, tax payable | LIABILITY (CURRENT_LIABILITY) |
| COGS | cost of goods sold, cogs, cost of sales | EXPENSE (COST_OF_GOODS_SOLD) |
| Adjustment | inventory adjustment, shrinkage, write off | EXPENSE (OPERATING_EXPENSE) |
| Cash | cash, petty cash, cash on hand | ASSET (CURRENT_ASSET) |
| Bank | bank, checking, savings | ASSET (CURRENT_ASSET) |

### 2. Payment Method Mapping

- **Cash payment methods**: Automatically mapped to Cash accounts
- **Non-cash payment methods**: Mapped to Bank accounts or accounts matching the payment method name

### 3. Validation

- Checks if mappings already exist (skips if found unless `--force` is used)
- Verifies all accounts are active
- Validates account types match expected categories
- Reports missing accounts for any section

### 4. Output

The script provides detailed output:

```
📊 Processing tenant: tenant_abc123
   Database: localhost:5432/tenant_abc123_db
   ✓ Found 25 accounts
   ✓ Found 3 payment methods
   
   🔍 Searching for purchase order accounts...
      ✓ Inventory Asset: 1400 - Inventory
      ✓ Accounts Payable: 2100 - Accounts Payable
      ✓ Input Tax: 1500 - Input VAT
   
   🔍 Mapping payment methods to accounts...
      ✓ Cash → 1000 - Cash in Hand
      ✓ Bank Transfer → 1010 - Bank Account
      ✓ Credit Card → 1020 - Credit Card Account
   
   💾 Saving account mappings...
   ✅ Account mappings created successfully!
   📊 Configured 5/5 sections: Purchase Orders, Bills, Payments, Sales, Inventory
```

## Output Sections

### ✓ Fully Configured
All required accounts found and mapped.

### ⚠️ Partially Configured
Some accounts missing. Manual configuration may be needed.

### ❌ Not Configured
No suitable accounts found. Manual configuration required.

## Error Handling

### "No accounts found in chart of accounts"
**Solution**: Create accounts in the Chart of Accounts first.

### "Account mappings already exist"
**Solution**: Use `--force` flag to overwrite, or skip this tenant.

### "Could not find all required accounts"
**Solution**: 
1. Check if accounts exist in the database
2. Verify account names match expected keywords
3. Ensure accounts are marked as active
4. Create missing accounts manually

### "Tenant not found"
**Solution**: Verify the tenant ID is correct.

## Manual Configuration

If the script cannot find suitable accounts, you can:

1. **Create Missing Accounts**: Add accounts with appropriate types and names
2. **Use the UI**: Go to Dashboard → Accounting → Account Mapping
3. **Run Script Again**: After creating accounts, run the script again

## Database Schema

The script creates records in the `account_mappings` table:

```sql
CREATE TABLE account_mappings (
  id TEXT PRIMARY KEY,
  tenantId TEXT UNIQUE NOT NULL,
  purchaseOrderMappings JSONB,
  billMappings JSONB,
  paymentMappings JSONB,
  salesMappings JSONB,
  inventoryMappings JSONB,
  createdAt TIMESTAMP(3),
  updatedAt TIMESTAMP(3)
)
```

## JSON Structure Examples

### Purchase Order Mappings
```json
{
  "inventoryAssetAccountId": "acc_inv_123",
  "accountsPayableAccountId": "acc_ap_456",
  "inputTaxAccountId": "acc_tax_789"
}
```

### Payment Mappings
```json
{
  "methodMappings": [
    {
      "paymentMethodId": "pm_cash_1",
      "paymentMethodName": "Cash",
      "accountId": "acc_cash_100"
    },
    {
      "paymentMethodId": "pm_bank_2",
      "paymentMethodName": "Bank Transfer",
      "accountId": "acc_bank_200"
    }
  ]
}
```

## Best Practices

1. **Run After Account Setup**: Always create your chart of accounts before running this script
2. **Review Mappings**: After running, review the mappings in the UI
3. **Test with One Tenant**: Test with a single tenant before running for all
4. **Backup First**: Consider backing up your database before using `--force`
5. **Document Custom Accounts**: If using non-standard account names, document them

## Troubleshooting

### Script Won't Run

```bash
# Install tsx if not available
npm install -g tsx

# Or use npx (no installation needed)
npx tsx scripts/generate-account-mappings.ts <tenantId>
```

### Wrong Accounts Mapped

1. Check account names and codes in your Chart of Accounts
2. Use the UI to manually configure correct mappings
3. Update account names to match expected keywords
4. Run script again with `--force`

### Permission Denied (PowerShell)

```powershell
# Set execution policy
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser

# Then run the script
.\generate-account-mappings.ps1 <tenantId>
```

## Advanced Usage

### Custom Account Keywords

To add custom keywords, edit the script:

```typescript
// In scripts/generate-account-mappings.ts
const inventoryAsset = findAccountByKeywords(
  accounts,
  ["inventory", "stock", "merchandise", "your-custom-keyword"],
  "ASSET",
  "CURRENT_ASSET"
)
```

### Dry Run Mode

To see what would be mapped without saving:

1. Comment out the INSERT query in the script
2. Run the script
3. Review the output
4. Uncomment and run again to save

## Security

- Script requires `DATABASE_URL` environment variable
- Uses parameterized queries to prevent SQL injection
- Only processes active tenants
- Validates all account IDs exist before saving

## Performance

- **Single tenant**: < 1 second
- **100 tenants**: < 2 minutes
- **Network I/O**: Main bottleneck for multi-tenant processing

## Future Enhancements

- [ ] Support for custom keyword configuration
- [ ] Interactive mode for account selection
- [ ] Validation report generation
- [ ] Rollback functionality
- [ ] Mapping templates by industry
- [ ] Backup before overwrite

## Related Documentation

- [Account Mapping Implementation](../docs/ACCOUNT_MAPPING_IMPLEMENTATION.md)
- [Account Mapping Quick Reference](../docs/ACCOUNT_MAPPING_QUICK_REF.md)
- [Account Mapping Architecture](../docs/ACCOUNT_MAPPING_ARCHITECTURE.md)

## Support

For issues or questions:
1. Check the troubleshooting section above
2. Review the error message details
3. Check tenant database connectivity
4. Verify chart of accounts setup

---

**Last Updated**: December 2025  
**Version**: 1.0.0  
**Script Location**: `scripts/generate-account-mappings.ts`
