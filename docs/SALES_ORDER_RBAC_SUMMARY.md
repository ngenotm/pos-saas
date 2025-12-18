# Sales Order RBAC Scripts - Summary

## Files Created

1. **`scripts/seed-sales-order-rbac.ts`** - Main RBAC seeding script
2. **`seed-sales-order-rbac.bat`** - Windows batch file  
3. **`seed-sales-order-rbac.ps1`** - PowerShell script
4. **`docs/SALES_ORDER_RBAC_QUICKREF.md`** - Quick reference
5. **`docs/SALES_ORDER_RBAC_COMPLETE.md`** - Complete guide

## Quick Start

Run one of these:

```bash
# Windows (double-click or run from cmd)
seed-sales-order-rbac.bat

# PowerShell
.\seed-sales-order-rbac.ps1

# Direct TypeScript
npx tsx scripts/seed-sales-order-rbac.ts
```

## What It Does

Adds the **sales-orders** module to all tenant databases and assigns these permissions:

| Role | Read | Write | Delete | Admin |
|------|------|-------|--------|-------|
| Store Manager | ✅ | ✅ | ✅ | ✅ |
| Manager | ✅ | ✅ | ✅ | ❌ |
| Sales Manager | ✅ | ✅ | ✅ | ❌ |
| Inventory Manager | ✅ | ✅ | ❌ | ❌ |
| Accountant | ✅ | ✅ | ❌ | ❌ |
| Cashier | ✅ | ❌ | ❌ | ❌ |

## Permission Purpose

- **Store Manager:** Full system control
- **Manager:** Full operational access
- **Sales Manager:** Manage sales operations
- **Inventory Manager:** Track deliveries & stock
- **Accountant:** Generate invoices
- **Cashier:** View orders only

## Safety

✅ Safe to run multiple times (idempotent)
✅ Only adds, never removes  
✅ Skips existing permissions
✅ Continues if one tenant fails

## Run Order

1. First: Run table migration (`migrate-sales-order-tables.ts`)
2. Then: Run this RBAC script (`seed-sales-order-rbac.ts`)
3. Finally: Generate Prisma client

## Expected Output

```
🚀 Starting Sales Order RBAC Seeding for All Tenants...
📊 Found 3 tenant(s) to seed

📦 Processing tenant: ACME Corp
  🔄 Seeding sales order RBAC...
    📦 Creating sales-orders module...
    ✅ Sales-orders module created
    🔐 Assigning permissions to all roles...
    ✅ Permissions assigned
  ✅ Successfully seeded ACME Corp

📋 RBAC SEEDING SUMMARY
✅ Successful: 3
❌ Failed: 0

📋 PERMISSION SUMMARY
Store Manager:      Read ✅ | Write ✅ | Delete ✅ | Admin ✅
Manager:            Read ✅ | Write ✅ | Delete ✅ | Admin ❌
Sales Manager:      Read ✅ | Write ✅ | Delete ✅ | Admin ❌
Inventory Manager:  Read ✅ | Write ✅ | Delete ❌ | Admin ❌
Accountant:         Read ✅ | Write ✅ | Delete ❌ | Admin ❌
Cashier:            Read ✅ | Write ❌ | Delete ❌ | Admin ❌
```

## Verification

```sql
-- Check module
SELECT * FROM modules WHERE name = 'sales-orders';

-- Check permissions
SELECT r.name, rm."canRead", rm."canWrite", rm."canDelete", rm."canAdmin"
FROM role_modules rm
JOIN roles r ON rm."roleId" = r.id
JOIN modules m ON rm."moduleId" = m.id
WHERE m.name = 'sales-orders';
```

## Related Docs

- [SALES_ORDER_RBAC_QUICKREF.md](./docs/SALES_ORDER_RBAC_QUICKREF.md) - Quick reference
- [SALES_ORDER_RBAC_COMPLETE.md](./docs/SALES_ORDER_RBAC_COMPLETE.md) - Complete guide
- [SALES_ORDER_MIGRATION_QUICKREF.md](./docs/SALES_ORDER_MIGRATION_QUICKREF.md) - Table migration

---

**Created:** December 7, 2025  
**Status:** Ready to use  
**Safe:** Yes
