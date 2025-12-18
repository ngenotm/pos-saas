# Financial Reports - Quick Reference

## 📊 Available Reports

### 1️⃣ Trial Balance
**Purpose:** Verify accounting accuracy  
**URL:** `/dashboard/accounting/reports/trial-balance`  
**API:** `GET /api/tenant/reports/trial-balance?asOfDate=YYYY-MM-DD`

**Key Info:**
- Shows all account balances as of a specific date
- Verifies Total Debits = Total Credits
- Filter by account type, active/inactive
- ⚠️ If out of balance, check for errors in journal entries

---

### 2️⃣ Income Statement (P&L)
**Purpose:** Measure profitability  
**URL:** `/dashboard/accounting/reports/income-statement`  
**API:** `GET /api/tenant/reports/income-statement?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD`

**Key Metrics:**
- **Total Revenue** - All income
- **Gross Profit** = Revenue - COGS
- **Operating Income** = Gross Profit - Operating Expenses
- **Net Income** = Total Revenue - Total Expenses

**Quick Filters:**
- This Month
- This Year

---

### 3️⃣ Balance Sheet
**Purpose:** Financial position snapshot  
**URL:** `/dashboard/accounting/reports/balance-sheet`  
**API:** `GET /api/tenant/reports/balance-sheet?asOfDate=YYYY-MM-DD`

**The Accounting Equation:**
```
Assets = Liabilities + Equity
```

**Key Sections:**
- **Current Assets** - Cash, receivables, inventory
- **Non-Current Assets** - Property, equipment
- **Current Liabilities** - Payables, short-term debt
- **Non-Current Liabilities** - Long-term debt
- **Equity** - Owner's equity + net income

**Financial Ratios:**
- **Working Capital** = Current Assets - Current Liabilities
- **Current Ratio** = Current Assets ÷ Current Liabilities
- **Debt-to-Equity** = Total Liabilities ÷ Total Equity

---

## 🚀 Quick Start

### View a Report

1. Go to **Dashboard → Accounting → Reports**
2. Click on the report you want
3. Select date(s)
4. Click **Run Report**

### Export/Print

- Press **Ctrl+P** (Windows) or **Cmd+P** (Mac)
- Choose "Save as PDF" or print

---

## 💡 Common Use Cases

### Monthly Financial Review
1. Run **Income Statement** for current month
2. Check profitability and margins
3. Compare to previous months

### Year-End Closing
1. Run **Trial Balance** to verify books balance
2. Run **Income Statement** for full year
3. Run **Balance Sheet** as of Dec 31

### Financial Health Check
1. Run **Balance Sheet**
2. Check **Working Capital** (should be positive)
3. Check **Current Ratio** (should be > 1.0)
4. Check **Debt-to-Equity** (lower is better)

---

## 🔍 Troubleshooting

### Trial Balance doesn't balance
- Check for draft entries (post or delete them)
- Review voided entries
- Verify journal entry validations

### Income Statement shows loss
- Check date range
- Review expense accounts
- Look for large unusual transactions

### Balance Sheet out of balance
- Run Trial Balance first
- Check net income calculation
- Verify account type classifications

---

## 📁 File Locations

### API Routes
```
app/api/tenant/reports/
├── trial-balance/route.ts
├── income-statement/route.ts
└── balance-sheet/route.ts
```

### UI Pages
```
app/dashboard/accounting/reports/
├── page.tsx                    (index)
├── trial-balance/page.tsx
├── income-statement/page.tsx
└── balance-sheet/page.tsx
```

---

## 🔗 Related Pages

- [Journal Entries](../dashboard/accounting/journal-entries) - Create/edit entries
- [Chart of Accounts](../dashboard/accounting/accounts) - Manage accounts
- [Journal Entry Lines](../dashboard/accounting/journal-entries/lines) - Analyze transactions

---

## 📖 Full Documentation

See [FINANCIAL_REPORTS_IMPLEMENTATION.md](./FINANCIAL_REPORTS_IMPLEMENTATION.md) for:
- Detailed API documentation
- UI feature descriptions
- Calculation formulas
- Testing checklist
- Performance optimization tips

---

**Last Updated:** December 6, 2025
