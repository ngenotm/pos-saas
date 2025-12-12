# Account Mapping - Quick Reference

## Purpose
Maps transaction types to chart of accounts for automatic journal entry creation.

## Access
**Path:** Dashboard → Accounting → Account Mapping  
**URL:** `/dashboard/accounting/account-mapping`

## Configuration Tabs

### 1️⃣ Purchase Orders
| Field | Account Type | Purpose |
|-------|--------------|---------|
| Inventory Asset | ASSET | Debit when goods received |
| Accounts Payable | LIABILITY | Credit when goods received |
| Input Tax | ASSET | Debit for VAT/tax |

**Journal Entry on Receipt:**
```
DR Inventory Asset    $1,000
DR Input Tax           $100
  CR Accounts Payable        $1,100
```

### 2️⃣ Bills
| Field | Account Type | Purpose |
|-------|--------------|---------|
| Expense | EXPENSE | Debit for expense |
| Accounts Payable | LIABILITY | Credit for bill |
| Input Tax | ASSET | Debit for VAT/tax |

**Journal Entry on Bill:**
```
DR Expense             $500
DR Input Tax            $50
  CR Accounts Payable       $550
```

### 3️⃣ Payments
**Dynamic Mapping:** Each payment method → Bank/Cash account

| Payment Method | Account Type | Example |
|----------------|--------------|---------|
| Cash | ASSET | Cash in Hand |
| Bank Transfer | ASSET | Bank Account |
| Credit Card | ASSET | Credit Card Account |

**Journal Entry on Payment:**
```
DR Accounts Payable    $550
  CR Bank Account           $550
```

### 4️⃣ Sales
| Field | Account Type | Purpose |
|-------|--------------|---------|
| Revenue | REVENUE | Credit for sales |
| Accounts Receivable | ASSET | Debit for AR |
| Output Tax | LIABILITY | Credit for VAT/tax |

**Journal Entry on Sale:**
```
DR Accounts Receivable $1,100
  CR Revenue                  $1,000
  CR Output Tax                $100
```

### 5️⃣ Inventory
| Field | Account Type | Purpose |
|-------|--------------|---------|
| Inventory Asset | ASSET | Credit when sold |
| COGS | EXPENSE | Debit cost of sales |
| Adjustment | EXPENSE | For shrinkage/write-offs |

**Journal Entry on Sale:**
```
DR COGS                $600
  CR Inventory Asset        $600
```

**Journal Entry on Adjustment:**
```
DR Adjustment          $50
  CR Inventory Asset        $50
```

## Validation Rules

✅ **Required Fields:**
- All 3 fields in each tab must be configured
- At least 1 payment method mapping

✅ **Account Types:**
- Each field filters accounts by appropriate type
- Cannot select wrong account type

✅ **Completion Badges:**
- ✓ Green checkmark = Tab complete
- ⚠️ Warning = Fields missing

## API Endpoints

### GET Account Mappings
```http
GET /api/tenant/account-mappings?tenantId={id}
```

### Save Account Mappings
```http
POST /api/tenant/account-mappings
Content-Type: application/json

{
  "tenantId": "tenant_123",
  "mappings": {
    "purchaseOrder": {...},
    "bill": {...},
    "payment": {...},
    "sales": {...},
    "inventory": {...}
  }
}
```

## Database

**Table:** `account_mappings`  
**Fields:** JSON columns for each mapping type  
**Index:** Unique on `tenantId`

## User Workflow

1. Navigate to Account Mapping page
2. Select tab for transaction type
3. Choose accounts from dropdowns
4. For payments: Add/remove payment method mappings
5. Check completion badges
6. Click "Save Mappings"
7. Confirm with toast notification

## Integration Status

✅ **Implemented:**
- Configuration UI
- Save/Load API
- Database schema
- Navigation link

⏳ **Pending:**
- Auto journal entry on PO receipt
- Auto journal entry on bill creation
- Auto journal entry on payment
- Auto journal entry on sale
- Auto journal entry on inventory adjustment

## Example Configuration

### Purchase Orders Tab
- **Inventory Asset:** `1400 - Inventory`
- **Accounts Payable:** `2100 - Accounts Payable`
- **Input Tax:** `1500 - Input VAT`

### Bills Tab
- **Expense:** `5100 - Operating Expenses`
- **Accounts Payable:** `2100 - Accounts Payable`
- **Input Tax:** `1500 - Input VAT`

### Payments Tab
| Method | Account |
|--------|---------|
| Cash | `1000 - Cash` |
| Bank Transfer | `1010 - Bank Account` |
| Credit Card | `1020 - Credit Card` |

### Sales Tab
- **Revenue:** `4000 - Sales Revenue`
- **Accounts Receivable:** `1200 - Accounts Receivable`
- **Output Tax:** `2200 - Output VAT`

### Inventory Tab
- **Inventory Asset:** `1400 - Inventory`
- **COGS:** `5000 - Cost of Goods Sold`
- **Adjustment:** `5200 - Inventory Adjustments`

## Troubleshooting

### Issue: Save button not working
- Check console for API errors
- Verify all required fields are filled
- Ensure valid account IDs selected

### Issue: Accounts not loading
- Check Chart of Accounts has entries
- Verify active accounts exist
- Check API response in network tab

### Issue: Wrong account types shown
- Account type filtering is automatic
- Create missing account types if needed

## Next Steps

1. Configure all 5 tabs
2. Test save/load cycle
3. Verify with different tenants
4. Wait for auto journal entry integration

---

**Quick Access:** Dashboard → Accounting → Account Mapping  
**Support:** See [Full Documentation](./ACCOUNT_MAPPING_IMPLEMENTATION.md)
