# Account Mapping System - Visual Architecture

## System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                      POS-SaaS Application                        │
│                     (Multi-Tenant System)                        │
└─────────────────────────────────────────────────────────────────┘
                                 │
                                 │
    ┌────────────────────────────┼────────────────────────────┐
    │                            │                            │
    ▼                            ▼                            ▼
┌─────────┐               ┌─────────────┐            ┌──────────────┐
│  Users  │               │   Sidebar   │            │  Dashboard   │
└─────────┘               └─────────────┘            └──────────────┘
                                 │
                                 │ Navigate to
                                 ▼
                    ┌──────────────────────────┐
                    │   Account Mapping Page   │
                    │  (Configuration UI)      │
                    └──────────────────────────┘
                                 │
                                 │
        ┌────────────────────────┼────────────────────────┐
        │                        │                        │
        ▼                        ▼                        ▼
┌──────────────┐        ┌──────────────┐        ┌──────────────┐
│ Load Accounts│        │Load Payments │        │Load Mappings │
│   (GET)      │        │   (GET)      │        │    (GET)     │
└──────────────┘        └──────────────┘        └──────────────┘
        │                        │                        │
        └────────────────────────┴────────────────────────┘
                                 │
                                 ▼
                    ┌──────────────────────────┐
                    │   5-Tab Interface        │
                    │  ┌──────────────────┐    │
                    │  │ Purchase Orders  │    │
                    │  ├──────────────────┤    │
                    │  │ Bills            │    │
                    │  ├──────────────────┤    │
                    │  │ Payments         │    │
                    │  ├──────────────────┤    │
                    │  │ Sales            │    │
                    │  ├──────────────────┤    │
                    │  │ Inventory        │    │
                    │  └──────────────────┘    │
                    └──────────────────────────┘
                                 │
                                 │ User Configures
                                 │ Maps Accounts
                                 │
                                 ▼
                    ┌──────────────────────────┐
                    │   Save Mappings (POST)   │
                    └──────────────────────────┘
                                 │
                                 ▼
                    ┌──────────────────────────┐
                    │   Validate Accounts      │
                    │   (Check IDs exist)      │
                    └──────────────────────────┘
                                 │
                                 ▼
                    ┌──────────────────────────┐
                    │   Upsert to Database     │
                    │   (account_mappings)     │
                    └──────────────────────────┘
                                 │
                                 ▼
                    ┌──────────────────────────┐
                    │   Success Response       │
                    │   Toast Notification     │
                    └──────────────────────────┘
```

## Data Flow - Configuration

```
┌─────────────────┐
│     USER        │
└────────┬────────┘
         │
         │ 1. Navigates to page
         ▼
┌─────────────────────────────┐
│  Account Mapping Page (UI)  │
└────────┬────────────────────┘
         │
         │ 2. Loads data
         ▼
┌─────────────────────────────┐
│  GET /api/tenant/account-   │
│       mappings              │
└────────┬────────────────────┘
         │
         │ 3. Queries database
         ▼
┌─────────────────────────────┐
│  account_mappings table     │
│  (JSON fields)              │
└────────┬────────────────────┘
         │
         │ 4. Returns data
         ▼
┌─────────────────────────────┐
│  UI Populates Dropdowns     │
│  - Purchase Orders tab      │
│  - Bills tab                │
│  - Payments tab             │
│  - Sales tab                │
│  - Inventory tab            │
└────────┬────────────────────┘
         │
         │ 5. User selects accounts
         ▼
┌─────────────────────────────┐
│  Validation                 │
│  - Check required fields    │
│  - Show completion badges   │
└────────┬────────────────────┘
         │
         │ 6. User clicks Save
         ▼
┌─────────────────────────────┐
│  POST /api/tenant/account-  │
│       mappings              │
└────────┬────────────────────┘
         │
         │ 7. Validate accounts
         ▼
┌─────────────────────────────┐
│  Check accounts exist       │
│  (Batch query)              │
└────────┬────────────────────┘
         │
         │ 8. Upsert data
         ▼
┌─────────────────────────────┐
│  account_mappings table     │
│  (Insert or Update)         │
└────────┬────────────────────┘
         │
         │ 9. Success response
         ▼
┌─────────────────────────────┐
│  Toast Notification         │
│  "Mappings saved!"          │
└─────────────────────────────┘
```

## Purchase Order Tab - Configuration

```
┌────────────────────────────────────────────────────────┐
│          Purchase Orders Tab                           │
├────────────────────────────────────────────────────────┤
│                                                        │
│  Inventory Asset Account *                            │
│  ┌──────────────────────────────────────────────┐    │
│  │ 1400 - Inventory                        ▼    │    │
│  └──────────────────────────────────────────────┘    │
│  Debited when goods are received                     │
│                                                        │
│  Accounts Payable Account *                           │
│  ┌──────────────────────────────────────────────┐    │
│  │ 2100 - Accounts Payable              ▼    │    │
│  └──────────────────────────────────────────────┘    │
│  Credited when goods are received                    │
│                                                        │
│  Input Tax Account *                                  │
│  ┌──────────────────────────────────────────────┐    │
│  │ 1500 - Input VAT                        ▼    │    │
│  └──────────────────────────────────────────────┘    │
│  Debited for VAT on purchases                        │
│                                                        │
└────────────────────────────────────────────────────────┘
```

## Payments Tab - Dynamic Mapping

```
┌────────────────────────────────────────────────────────┐
│          Payments Tab                                  │
├────────────────────────────────────────────────────────┤
│                                                        │
│  Payment Method Mappings                              │
│                                                        │
│  ┌──────────────────────────────────────────────┐    │
│  │ Payment Method: Cash                         │    │
│  │ Bank/Cash Account: 1000 - Cash         [X]   │    │
│  └──────────────────────────────────────────────┘    │
│                                                        │
│  ┌──────────────────────────────────────────────┐    │
│  │ Payment Method: Bank Transfer                │    │
│  │ Bank/Cash Account: 1010 - Bank Account [X]   │    │
│  └──────────────────────────────────────────────┘    │
│                                                        │
│  ┌──────────────────────────────────────────────┐    │
│  │ Payment Method: Credit Card                  │    │
│  │ Bank/Cash Account: 1020 - Credit Card  [X]   │    │
│  └──────────────────────────────────────────────┘    │
│                                                        │
│  [+ Add Payment Method]                               │
│                                                        │
└────────────────────────────────────────────────────────┘
```

## Database Schema

```
┌─────────────────────────────────────────────────────────┐
│                  account_mappings                       │
├─────────────────────────────────────────────────────────┤
│ id                      TEXT PRIMARY KEY                │
│ tenantId                TEXT UNIQUE NOT NULL            │
│ purchaseOrderMappings   JSONB                           │
│ billMappings            JSONB                           │
│ paymentMappings         JSONB                           │
│ salesMappings           JSONB                           │
│ inventoryMappings       JSONB                           │
│ createdAt               TIMESTAMP                       │
│ updatedAt               TIMESTAMP                       │
└─────────────────────────────────────────────────────────┘
         │
         │ References (via JSON)
         ▼
┌─────────────────────────────────────────────────────────┐
│                      accounts                           │
├─────────────────────────────────────────────────────────┤
│ id          TEXT PRIMARY KEY                            │
│ code        TEXT UNIQUE                                 │
│ name        TEXT                                        │
│ type        AccountType (ENUM)                          │
│ category    AccountCategory (ENUM)                      │
│ balance     DECIMAL                                     │
│ ...                                                     │
└─────────────────────────────────────────────────────────┘
```

## JSON Structure Examples

### Purchase Order Mappings
```json
{
  "inventoryAssetAccountId": "acc_12345",
  "accountsPayableAccountId": "acc_67890",
  "inputTaxAccountId": "acc_11111"
}
```

### Payment Mappings
```json
{
  "methodMappings": [
    {
      "paymentMethodId": "pm_1",
      "paymentMethodName": "Cash",
      "accountId": "acc_cash"
    },
    {
      "paymentMethodId": "pm_2",
      "paymentMethodName": "Bank Transfer",
      "accountId": "acc_bank"
    }
  ]
}
```

## Future Integration - Journal Entry Auto-Creation

```
┌─────────────────────────────────────────────────────────┐
│         Transaction Event                               │
│   (PO Receipt / Bill / Payment / Sale)                  │
└────────────────┬────────────────────────────────────────┘
                 │
                 │ 1. Transaction created
                 ▼
┌─────────────────────────────────────────────────────────┐
│         Get Account Mappings                            │
│   getAccountMappings(tenantId)                          │
└────────────────┬────────────────────────────────────────┘
                 │
                 │ 2. Mappings loaded
                 ▼
┌─────────────────────────────────────────────────────────┐
│         Create Journal Entry                            │
│   createGoodsReceiptEntry(poId, mappings)               │
│   OR createBillEntry(billId, mappings)                  │
│   OR createPaymentEntry(paymentId, mappings)            │
└────────────────┬────────────────────────────────────────┘
                 │
                 │ 3. Journal entry created
                 ▼
┌─────────────────────────────────────────────────────────┐
│         Update Account Balances                         │
│   - Debit accounts increase                             │
│   - Credit accounts increase                            │
└────────────────┬────────────────────────────────────────┘
                 │
                 │ 4. Complete
                 ▼
┌─────────────────────────────────────────────────────────┐
│         Financial Reports Updated                       │
│   - Balance Sheet                                       │
│   - Income Statement                                    │
│   - Trial Balance                                       │
└─────────────────────────────────────────────────────────┘
```

## Account Type Mapping

```
┌──────────────────────────────────────────────────────┐
│              Account Types Used                      │
├──────────────────────────────────────────────────────┤
│                                                      │
│  ASSET Accounts:                                     │
│  ├─ Inventory Asset (1400)                          │
│  ├─ Input Tax/VAT (1500)                            │
│  ├─ Accounts Receivable (1200)                      │
│  ├─ Cash (1000)                                     │
│  └─ Bank Account (1010)                             │
│                                                      │
│  LIABILITY Accounts:                                 │
│  ├─ Accounts Payable (2100)                         │
│  └─ Output Tax/VAT (2200)                           │
│                                                      │
│  REVENUE Accounts:                                   │
│  └─ Sales Revenue (4000)                            │
│                                                      │
│  EXPENSE Accounts:                                   │
│  ├─ Cost of Goods Sold (5000)                       │
│  ├─ Operating Expenses (5100)                       │
│  └─ Inventory Adjustments (5200)                    │
│                                                      │
└──────────────────────────────────────────────────────┘
```

## Completion Badges

```
┌──────────────────────────────────────────┐
│      Tab Status Indicators               │
├──────────────────────────────────────────┤
│                                          │
│  ✓ Purchase Orders  (3/3 fields)        │
│  ✓ Bills            (3/3 fields)        │
│  ✓ Payments         (3 methods)         │
│  ✓ Sales            (3/3 fields)        │
│  ⚠ Inventory        (1/3 fields)        │
│                                          │
│  ✓ = Complete (Green badge)             │
│  ⚠ = Incomplete (Yellow badge)          │
│                                          │
└──────────────────────────────────────────┘
```

## Navigation Path

```
Dashboard
    └── Accounting
            ├── Chart of Accounts
            ├── Journal Entries
            ├── Journal Entry Lines
            ├── Account Mapping        ← NEW
            └── Financial Reports
```

## Technology Stack

```
┌────────────────────────────────────────┐
│         Frontend                       │
├────────────────────────────────────────┤
│ • Next.js 14 (App Router)             │
│ • React Client Components             │
│ • Shadcn/ui Components                │
│ • Tabler Icons                        │
│ • TypeScript                          │
└────────────────────────────────────────┘
                 │
                 ▼
┌────────────────────────────────────────┐
│         Backend API                    │
├────────────────────────────────────────┤
│ • Next.js API Routes                  │
│ • NextAuth (Session)                  │
│ • Prisma ORM                          │
│ • TypeScript                          │
└────────────────────────────────────────┘
                 │
                 ▼
┌────────────────────────────────────────┐
│         Database                       │
├────────────────────────────────────────┤
│ • PostgreSQL                          │
│ • Multi-tenant (Separate DBs)         │
│ • JSONB fields                        │
│ • Indexed queries                     │
└────────────────────────────────────────┘
```

---

**Visual Reference:** Use this diagram to understand the complete account mapping system architecture, data flow, and integration points.
