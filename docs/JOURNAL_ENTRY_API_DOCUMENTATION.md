# Journal Entry System - API Routes Documentation

## Overview
Complete REST API for managing journal entries and accounts in the tenant accounting system.

## Authentication
All endpoints require:
- Valid NextAuth session
- `session.user.id` (authenticated user)
- `session.user.tenantId` (selected tenant)

## Base URL
```
/api/tenant
```

---

## Journal Entries API

### 1. List Journal Entries
**GET** `/api/tenant/journal-entries`

**Query Parameters:**
- `status` (optional) - Filter by status: DRAFT, POSTED, VOID
- `startDate` (optional) - Filter entries from this date (ISO 8601)
- `endDate` (optional) - Filter entries until this date (ISO 8601)
- `page` (optional, default: 1) - Page number
- `limit` (optional, default: 20) - Items per page

**Response:**
```json
{
  "entries": [
    {
      "id": "cuid",
      "entryNumber": "JE-2024-0001",
      "date": "2024-12-06T00:00:00.000Z",
      "description": "Sale of merchandise",
      "reference": "INV-2024-001",
      "status": "POSTED",
      "createdById": "emp123",
      "approvedById": "emp456",
      "createdAt": "2024-12-06T10:00:00.000Z",
      "updatedAt": "2024-12-06T11:00:00.000Z",
      "approvedAt": "2024-12-06T11:00:00.000Z",
      "createdBy": {
        "id": "emp123",
        "firstName": "John",
        "lastName": "Doe"
      },
      "approvedBy": {
        "id": "emp456",
        "firstName": "Jane",
        "lastName": "Smith"
      },
      "lineItems": [
        {
          "id": "line1",
          "accountId": "acc1",
          "description": "Cash received",
          "debit": 1000.00,
          "credit": 0.00,
          "lineNumber": 1,
          "account": {
            "id": "acc1",
            "code": "1010",
            "name": "Cash on Hand"
          }
        }
      ]
    }
  ],
  "pagination": {
    "total": 50,
    "page": 1,
    "limit": 20,
    "totalPages": 3
  }
}
```

### 2. Create Journal Entry
**POST** `/api/tenant/journal-entries`

**Request Body:**
```json
{
  "date": "2024-12-06",
  "description": "Sale of merchandise",
  "reference": "INV-2024-001",
  "lines": [
    {
      "accountId": "acc1",
      "description": "Cash received",
      "debit": 1000.00,
      "credit": 0.00
    },
    {
      "accountId": "acc2",
      "description": "Sales revenue",
      "debit": 0.00,
      "credit": 1000.00
    }
  ]
}
```

**Validation Rules:**
- Total debits must equal total credits
- Each line must have either debit OR credit (not both)
- At least 2 lines required
- All accounts must exist and be active
- Date cannot be in the future

**Response:**
```json
{
  "success": true,
  "entry": { /* full entry object */ },
  "message": "Journal entry created successfully"
}
```

**Error Responses:**
- `400` - Validation error
- `401` - Unauthorized
- `403` - Employee record not found
- `500` - Server error

### 3. Get Journal Entry by ID
**GET** `/api/tenant/journal-entries/[id]`

**Response:**
```json
{
  "entry": { /* full entry object with lines and accounts */ }
}
```

### 4. Update Journal Entry (Draft Only)
**PATCH** `/api/tenant/journal-entries/[id]`

**Request Body:**
Same as Create Journal Entry

**Rules:**
- Only DRAFT entries can be updated
- Validates same rules as create
- Replaces all line items

**Response:**
```json
{
  "success": true,
  "entry": { /* updated entry object */ },
  "message": "Journal entry updated successfully"
}
```

### 5. Delete Journal Entry (Draft Only)
**DELETE** `/api/tenant/journal-entries/[id]`

**Rules:**
- Only DRAFT entries can be deleted
- Cascade deletes all line items

**Response:**
```json
{
  "success": true,
  "message": "Journal entry deleted successfully"
}
```

### 6. Post Journal Entry
**POST** `/api/tenant/journal-entries/[id]/post`

**Rules:**
- Only DRAFT entries can be posted
- Updates account balances
- Sets status to POSTED
- Records approvedById and approvedAt

**Response:**
```json
{
  "success": true,
  "entry": { /* posted entry object */ },
  "message": "Journal entry posted successfully"
}
```

**Side Effects:**
- Updates all related account balances based on account types
- Entry becomes immutable (cannot be edited)

### 7. Void Journal Entry
**POST** `/api/tenant/journal-entries/[id]/void`

**Rules:**
- Only POSTED entries can be voided
- Reverses account balances
- Sets status to VOID

**Response:**
```json
{
  "success": true,
  "entry": { /* voided entry object */ },
  "message": "Journal entry voided successfully"
}
```

**Side Effects:**
- Reverses all account balance changes

---

## Accounts API

### 1. List Accounts
**GET** `/api/tenant/accounts`

**Query Parameters:**
- `type` (optional) - Filter by type: ASSET, LIABILITY, EQUITY, REVENUE, EXPENSE
- `category` (optional) - Filter by category (see AccountCategory enum)
- `isActive` (optional) - Filter by active status: true/false
- `includeChildren` (optional) - Include child accounts: true/false

**Response:**
```json
{
  "accounts": [
    {
      "id": "acc1",
      "code": "1010",
      "name": "Cash on Hand",
      "type": "ASSET",
      "category": "CURRENT_ASSET",
      "description": "Physical cash in registers",
      "isActive": true,
      "balance": 5000.00,
      "parentId": "acc_parent",
      "createdAt": "2024-12-01T00:00:00.000Z",
      "updatedAt": "2024-12-06T00:00:00.000Z",
      "parent": {
        "id": "acc_parent",
        "code": "1000",
        "name": "Cash and Cash Equivalents"
      },
      "children": [ /* if includeChildren=true */ ]
    }
  ]
}
```

### 2. Create Account
**POST** `/api/tenant/accounts`

**Request Body:**
```json
{
  "code": "7500",
  "name": "Software Subscriptions",
  "type": "EXPENSE",
  "category": "OPERATING_EXPENSE",
  "description": "Monthly software subscriptions",
  "parentId": "optional_parent_id",
  "isActive": true
}
```

**Validation Rules:**
- `code` must be unique
- Required fields: code, name, type, category
- Valid types: ASSET, LIABILITY, EQUITY, REVENUE, EXPENSE
- Valid categories: see AccountCategory enum

**Response:**
```json
{
  "success": true,
  "account": { /* created account object */ },
  "message": "Account created successfully"
}
```

**Error Responses:**
- `400` - Missing required fields
- `409` - Duplicate account code
- `500` - Server error

### 3. Get Account by ID
**GET** `/api/tenant/accounts/[id]`

**Response:**
```json
{
  "account": {
    /* account object with parent, children, and recent journal lines */
    "journalLines": [ /* last 10 journal entry lines */ ]
  }
}
```

### 4. Update Account
**PATCH** `/api/tenant/accounts/[id]`

**Request Body:**
```json
{
  "code": "7500",
  "name": "Updated Account Name",
  "type": "EXPENSE",
  "category": "OPERATING_EXPENSE",
  "description": "Updated description",
  "parentId": "parent_id",
  "isActive": false
}
```

**Rules:**
- All fields are optional (only provided fields are updated)
- Code must remain unique if changed

**Response:**
```json
{
  "success": true,
  "account": { /* updated account object */ },
  "message": "Account updated successfully"
}
```

### 5. Delete Account
**DELETE** `/api/tenant/accounts/[id]`

**Rules:**
- Cannot delete accounts with journal entries
- Cannot delete accounts with child accounts
- Recommend deactivating instead

**Response:**
```json
{
  "success": true,
  "message": "Account deleted successfully"
}
```

**Error Responses:**
- `400` - Account has journal entries or children
- `404` - Account not found

---

## Account Types & Categories

### Account Types
```typescript
enum AccountType {
  ASSET
  LIABILITY
  EQUITY
  REVENUE
  EXPENSE
}
```

### Account Categories
```typescript
enum AccountCategory {
  CURRENT_ASSET           // Cash, receivables, inventory
  NON_CURRENT_ASSET       // Equipment, property
  CURRENT_LIABILITY       // Payables, short-term loans
  NON_CURRENT_LIABILITY   // Long-term debt
  EQUITY                  // Owner's equity, retained earnings
  OPERATING_REVENUE       // Sales, service revenue
  NON_OPERATING_REVENUE   // Interest income, other income
  OPERATING_EXPENSE       // Salaries, rent, utilities
  NON_OPERATING_EXPENSE   // Interest expense, losses
  COST_OF_GOODS_SOLD      // Direct product costs
}
```

### Entry Status Values
```typescript
enum JournalEntryStatus {
  DRAFT    // Can be edited and deleted
  POSTED   // Immutable, balances updated
  VOID     // Cancelled, balances reversed
}
```

---

## Error Handling

### Error Response Format
```json
{
  "error": "Error message",
  "type": "validation_error",  // optional
  "details": "Detailed error message"  // optional
}
```

### HTTP Status Codes
- `200` - Success
- `400` - Bad Request / Validation Error
- `401` - Unauthorized (not logged in)
- `403` - Forbidden (no employee record)
- `404` - Not Found
- `409` - Conflict (duplicate)
- `500` - Internal Server Error

### Validation Errors
When validation fails, the response includes:
```json
{
  "error": "Total debits ($1000.00) must equal total credits ($900.00). Difference: $100.00",
  "type": "validation_error"
}
```

---

## Usage Examples

### Creating a Sales Transaction
```typescript
// 1. Create journal entry
const response = await fetch('/api/tenant/journal-entries', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    date: '2024-12-06',
    description: 'Sale to Customer',
    reference: 'INV-001',
    lines: [
      {
        accountId: cashAccountId,
        description: 'Cash received',
        debit: 1000.00,
        credit: 0
      },
      {
        accountId: salesRevenueAccountId,
        description: 'Sales revenue',
        debit: 0,
        credit: 1000.00
      }
    ]
  })
})

const { entry } = await response.json()

// 2. Post the entry
await fetch(`/api/tenant/journal-entries/${entry.id}/post`, {
  method: 'POST'
})
```

### Filtering Journal Entries
```typescript
// Get all posted entries from last month
const params = new URLSearchParams({
  status: 'POSTED',
  startDate: '2024-11-01',
  endDate: '2024-11-30',
  page: '1',
  limit: '50'
})

const response = await fetch(`/api/tenant/journal-entries?${params}`)
const { entries, pagination } = await response.json()
```

### Managing Accounts
```typescript
// Create a new expense account
const response = await fetch('/api/tenant/accounts', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    code: '6850',
    name: 'Marketing Expenses',
    type: 'EXPENSE',
    category: 'OPERATING_EXPENSE',
    description: 'Marketing and advertising costs',
    isActive: true
  })
})

// Get all asset accounts
const assets = await fetch('/api/tenant/accounts?type=ASSET')
```

---

## Files Created

1. ✅ `app/api/tenant/journal-entries/route.ts` - List & Create
2. ✅ `app/api/tenant/journal-entries/[id]/route.ts` - Get, Update, Delete
3. ✅ `app/api/tenant/journal-entries/[id]/post/route.ts` - Post entry
4. ✅ `app/api/tenant/journal-entries/[id]/void/route.ts` - Void entry
5. ✅ `app/api/tenant/accounts/route.ts` - List & Create accounts
6. ✅ `app/api/tenant/accounts/[id]/route.ts` - Get, Update, Delete account

---

## Next Steps

- [x] Create UI pages for journal entries
- [x] Create UI pages for accounts
- [ ] Add RBAC permissions for accounting module
- [x] Create financial reports (Trial Balance, Income Statement, Balance Sheet)
- [ ] Add export functionality (PDF, Excel)
- [ ] Add audit log for accounting changes

---

## Financial Reports

Three comprehensive financial reports are now available. See [FINANCIAL_REPORTS_IMPLEMENTATION.md](./FINANCIAL_REPORTS_IMPLEMENTATION.md) for complete documentation.

### 1. Trial Balance Report
**GET** `/api/tenant/reports/trial-balance`

Verifies that total debits equal total credits across all accounts.

**Query Parameters:**
- `asOfDate` (optional, default: today) - Date for balance calculation
- `includeInactive` (optional) - Include inactive accounts
- `includeZeroBalance` (optional) - Include accounts with zero balance

**Response:**
```json
{
  "asOfDate": "2024-12-06",
  "accounts": [...],
  "accountsByType": {
    "ASSET": [...],
    "LIABILITY": [...],
    "EQUITY": [...],
    "REVENUE": [...],
    "EXPENSE": [...]
  },
  "totals": {
    "debit": 1000000.00,
    "credit": 1000000.00,
    "difference": 0.00
  }
}
```

**UI Page:** `/dashboard/accounting/reports/trial-balance`

### 2. Income Statement Report
**GET** `/api/tenant/reports/income-statement`

Profit and loss report showing revenue, expenses, and net income.

**Query Parameters:**
- `startDate` (required) - Start date of period
- `endDate` (optional, default: today) - End date of period

**Response:**
```json
{
  "period": {
    "startDate": "2024-12-01",
    "endDate": "2024-12-06"
  },
  "revenue": {
    "accounts": [...],
    "total": 500000.00
  },
  "expenses": {
    "accounts": [...],
    "totals": {
      "costOfGoodsSold": 200000.00,
      "operatingExpenses": 150000.00,
      "total": 360000.00
    }
  },
  "profitMetrics": {
    "totalRevenue": 500000.00,
    "grossProfit": 300000.00,
    "grossProfitMargin": 60.00,
    "operatingIncome": 150000.00,
    "netIncome": 140000.00,
    "netProfitMargin": 28.00
  }
}
```

**UI Page:** `/dashboard/accounting/reports/income-statement`

### 3. Balance Sheet Report
**GET** `/api/tenant/reports/balance-sheet`

Statement of financial position showing assets, liabilities, and equity.

**Query Parameters:**
- `asOfDate` (optional, default: today) - Date for balance sheet

**Response:**
```json
{
  "asOfDate": "2024-12-06",
  "assets": {
    "totals": {
      "currentAssets": 800000.00,
      "nonCurrentAssets": 200000.00,
      "total": 1000000.00
    }
  },
  "liabilities": {
    "totals": {
      "currentLiabilities": 300000.00,
      "nonCurrentLiabilities": 100000.00,
      "total": 400000.00
    }
  },
  "equity": {
    "netIncome": 100000.00,
    "totals": {
      "total": 600000.00
    }
  },
  "ratios": {
    "workingCapital": 500000.00,
    "currentRatio": 2.67,
    "debtToEquityRatio": 0.67
  }
}
```

**UI Page:** `/dashboard/accounting/reports/balance-sheet`

**Reports Index:** `/dashboard/accounting/reports`

---

**Last Updated:** December 6, 2025
