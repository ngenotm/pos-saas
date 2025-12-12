# Account Mapping Configuration - Complete Implementation

## Overview

The Account Mapping Configuration feature allows users to map transaction types to specific chart of accounts. This enables automatic journal entry creation for purchase orders, bills, payments, sales, and inventory transactions.

## Implementation Date

**Date:** January 2025

## Architecture

### Database Schema

#### AccountMapping Model (schema-tenant.prisma)

```prisma
model AccountMapping {
  id          String   @id @default(cuid())
  tenantId    String   @unique
  
  purchaseOrderMappings Json?
  billMappings          Json?
  paymentMappings       Json?
  salesMappings         Json?
  inventoryMappings     Json?
  
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  @@map("account_mappings")
}
```

### JSON Field Structures

#### 1. Purchase Order Mappings
```typescript
{
  inventoryAssetAccountId: string    // Asset account for inventory
  accountsPayableAccountId: string   // Liability account for AP
  inputTaxAccountId: string          // Asset account for input tax
}
```

#### 2. Bill Mappings
```typescript
{
  expenseAccountId: string           // Expense account
  accountsPayableAccountId: string   // Liability account for AP
  inputTaxAccountId: string          // Asset account for input tax
}
```

#### 3. Payment Mappings
```typescript
{
  methodMappings: [
    {
      paymentMethodId: string        // Payment method ID
      paymentMethodName: string      // Display name
      accountId: string              // Bank/Cash account
    }
  ]
}
```

#### 4. Sales Mappings
```typescript
{
  revenueAccountId: string           // Revenue account
  accountsReceivableAccountId: string // Asset account for AR
  outputTaxAccountId: string         // Liability account for output tax
}
```

#### 5. Inventory Mappings
```typescript
{
  inventoryAssetAccountId: string    // Asset account for inventory
  cogsAccountId: string              // Expense account for COGS
  adjustmentAccountId: string        // Expense account for adjustments
}
```

## Files Created/Modified

### 1. Database Schema
- **File:** `prisma/schema-tenant.prisma`
- **Changes:** Added AccountMapping model with JSON fields

### 2. Database Manager
- **File:** `lib/tenant-database-manager.ts`
- **Changes:** Added account_mappings table creation in tenant database initialization
- **SQL:**
  ```sql
  CREATE TABLE IF NOT EXISTS account_mappings (
    id TEXT PRIMARY KEY,
    "tenantId" TEXT UNIQUE NOT NULL,
    "purchaseOrderMappings" JSONB,
    "billMappings" JSONB,
    "paymentMappings" JSONB,
    "salesMappings" JSONB,
    "inventoryMappings" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
  )
  ```

### 3. UI Page Component
- **File:** `app/dashboard/accounting/account-mapping/page.tsx`
- **Type:** Client Component (741 lines)
- **Features:**
  - 5-tab interface (Purchase Orders, Bills, Payments, Sales, Inventory)
  - Account selection dropdowns with search
  - Payment method to account mapping with add/remove
  - Validation and completion badges
  - Save/load functionality with API integration
  - Real-time validation feedback

### 4. API Route
- **File:** `app/api/tenant/account-mappings/route.ts`
- **Methods:**
  - **GET:** Fetch account mappings for tenant
  - **POST:** Save/update account mappings (upsert)
- **Features:**
  - Account ID validation
  - Tenant-scoped operations
  - JSON field handling
  - Error handling with detailed messages

### 5. Sidebar Navigation
- **File:** `components/app-sidebar-safe.tsx`
- **Changes:** Added "Account Mapping" link to Accounting section
- **Position:** Between "Journal Entry Lines" and "Financial Reports"

## UI Components Used

### Shadcn UI
- `Button` - Save button
- `Select` - Account and payment method selection
- `Tabs` - Category navigation
- `Card` - Content containers
- `Badge` - Completion status indicators
- `Label` - Form labels

### Icons (Tabler Icons)
- `IconSettings` - Main page icon
- `IconShoppingCart` - Purchase Orders tab
- `IconReceipt2` - Bills tab
- `IconCreditCard` - Payments tab
- `IconReceipt` - Sales tab
- `IconPackage` - Inventory tab
- `IconCheck` - Completion badge
- `IconAlertCircle` - Warning badge
- `IconPlus` - Add payment method mapping
- `IconTrash` - Remove payment method mapping

## API Endpoints

### GET /api/tenant/account-mappings
**Query Parameters:**
- `tenantId` (optional) - Defaults to session tenant

**Response:**
```json
{
  "mappings": {
    "purchaseOrder": { ... },
    "bill": { ... },
    "payment": { "methodMappings": [...] },
    "sales": { ... },
    "inventory": { ... }
  }
}
```

### POST /api/tenant/account-mappings
**Request Body:**
```json
{
  "tenantId": "optional",
  "mappings": {
    "purchaseOrder": { ... },
    "bill": { ... },
    "payment": { ... },
    "sales": { ... },
    "inventory": { ... }
  }
}
```

**Response:**
```json
{
  "message": "Account mappings saved successfully",
  "mappings": { ... }
}
```

## Validation Rules

### Page Validation
1. **Purchase Order Tab:**
   - All 3 fields required (Inventory Asset, AP, Input Tax)
   - Must select from appropriate account types

2. **Bills Tab:**
   - All 3 fields required (Expense, AP, Input Tax)
   - Must select from appropriate account types

3. **Payments Tab:**
   - At least one payment method mapping required
   - Each mapping must have unique payment method
   - Each mapping must have valid account

4. **Sales Tab:**
   - All 3 fields required (Revenue, AR, Output Tax)
   - Must select from appropriate account types

5. **Inventory Tab:**
   - All 3 fields required (Inventory Asset, COGS, Adjustment)
   - Must select from appropriate account types

### API Validation
- All referenced account IDs must exist in database
- Account type must match expected category
- Payment method IDs must be valid
- Tenant ID must be provided

## Account Type Filtering

Each field shows only relevant account types:

| Field | Allowed Types |
|-------|--------------|
| Inventory Asset | ASSET |
| Accounts Payable | LIABILITY |
| Input Tax | ASSET |
| Expense | EXPENSE |
| Revenue | REVENUE |
| Accounts Receivable | ASSET |
| Output Tax | LIABILITY |
| COGS | EXPENSE |
| Bank/Cash | ASSET |

## User Workflow

1. **Navigate:** Dashboard → Accounting → Account Mapping
2. **Select Tab:** Choose transaction type category
3. **Select Accounts:** Use dropdowns to select appropriate accounts
4. **Payment Methods:** (Payments tab only)
   - Click "Add Payment Method"
   - Select payment method and bank/cash account
   - Remove with trash icon if needed
5. **Validate:** Check completion badges on tabs
6. **Save:** Click "Save Mappings" button
7. **Confirmation:** Toast notification confirms save

## Integration Points

### Current Integration
- ✅ Sidebar navigation link
- ✅ Database schema with AccountMapping model
- ✅ Tenant database initialization
- ✅ UI configuration page
- ✅ API for saving/loading mappings

### Future Integration (Pending)
1. **Purchase Order Receipt:**
   - Call helper function to create journal entry
   - Use mapped accounts for DR/CR entries

2. **Bill Creation:**
   - Auto-generate journal entry on bill save
   - Use expense and AP accounts from mapping

3. **Payment Processing:**
   - Create journal entry on payment
   - Use payment method mapped account

4. **Sales Transaction:**
   - Generate journal entry on sale
   - Use revenue and AR accounts

5. **Inventory Adjustment:**
   - Create journal entry for adjustments
   - Use inventory and COGS accounts

## Helper Functions (To Be Created)

### lib/journal-entry-helpers.ts
```typescript
// Create journal entry for goods receipt
async function createGoodsReceiptEntry(
  tenantDb: PrismaClient,
  poId: string,
  mappings: AccountMappings
): Promise<JournalEntry>

// Create journal entry for bill
async function createBillEntry(
  tenantDb: PrismaClient,
  billId: string,
  mappings: AccountMappings
): Promise<JournalEntry>

// Create journal entry for payment
async function createPaymentEntry(
  tenantDb: PrismaClient,
  paymentId: string,
  mappings: AccountMappings
): Promise<JournalEntry>

// Get account mappings for tenant
async function getAccountMappings(
  tenantDb: PrismaClient,
  tenantId: string
): Promise<AccountMappings>
```

## Testing Checklist

### UI Testing
- [ ] All tabs accessible and display correctly
- [ ] Account dropdowns populate with correct accounts
- [ ] Payment method add/remove works
- [ ] Completion badges update correctly
- [ ] Save button calls API
- [ ] Toast notifications show on success/error
- [ ] Data loads correctly on page refresh

### API Testing
- [ ] GET returns empty structure for new tenant
- [ ] GET returns saved mappings correctly
- [ ] POST validates account IDs exist
- [ ] POST rejects invalid account types
- [ ] POST upserts correctly (insert and update)
- [ ] Error handling works properly

### Integration Testing
- [ ] Sidebar link navigates to page
- [ ] Tenant switching loads correct data
- [ ] Multi-user updates handled correctly

## Migration Notes

### For Existing Tenants
No migration required. The account_mappings table is created with nullable JSON fields. Existing tenants can configure mappings through the UI.

### For New Tenants
The table is automatically created during tenant database initialization with default NULL values.

## Performance Considerations

- JSON fields used for flexibility (no schema changes needed)
- Single record per tenant (indexed by tenantId)
- Account validation done in batch (single query)
- Minimal API calls (load once, save on demand)

## Security

- Tenant-scoped operations (no cross-tenant access)
- Session-based authentication required
- Account ID validation prevents invalid references
- JSONB type in PostgreSQL prevents injection attacks

## Future Enhancements

1. **Default Mappings:** Pre-populate common account mappings
2. **Validation Rules:** Add business logic validation
3. **Audit Trail:** Log mapping changes
4. **Import/Export:** Allow copying mappings between tenants
5. **Auto-Create Accounts:** Suggest account creation if missing
6. **Template Library:** Pre-built mapping templates for industries

## References

- [Accounting Process Documentation](./ACCOUNTING_PROCESS_PO_PAYMENT.md)
- [Accounting Flow Diagram](./ACCOUNTING_FLOW_DIAGRAM.md)
- [Accounting Implementation Guide](./ACCOUNTING_IMPLEMENTATION_GUIDE.md)
- [Journal Entry API Documentation](./JOURNAL_ENTRY_API_DOCUMENTATION.md)

## Completion Status

✅ **COMPLETE** - Account Mapping Configuration UI and API
- Database schema added
- Tenant database initialization updated
- UI page created with full functionality
- API routes implemented (GET and POST)
- Sidebar navigation updated
- Documentation created

⏳ **PENDING** - Auto Journal Entry Integration
- Helper functions for journal entry creation
- Integration with PO/Bill/Payment workflows
- Testing with real transactions

---

**Implementation Date:** January 2025  
**Status:** ✅ Complete (Configuration UI)  
**Next Phase:** Journal Entry Auto-Generation Integration
