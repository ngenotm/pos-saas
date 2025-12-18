# Sales Order RBAC Update - Quick Reference

## Overview

This script adds the **sales-orders** module and assigns appropriate permissions to all existing roles in tenant databases.

## Quick Start

Run one of these commands:

### Windows (Batch)
```cmd
seed-sales-order-rbac.bat
```

### PowerShell
```powershell
.\seed-sales-order-rbac.ps1
```

### Direct
```bash
npx tsx scripts/seed-sales-order-rbac.ts
```

## What Gets Added

### Module Created
- **Name:** `sales-orders`
- **Display Name:** "Sales Orders"
- **Description:** "Manage customer sales orders, deliveries, and invoicing"

### Permissions by Role

| Role | Read | Write | Delete | Admin | Purpose |
|------|------|-------|--------|-------|---------|
| **Store Manager** | ✅ | ✅ | ✅ | ✅ | Full system control |
| **Manager** | ✅ | ✅ | ✅ | ❌ | Full operational access |
| **Sales Manager** | ✅ | ✅ | ✅ | ❌ | Full sales operations |
| **Inventory Manager** | ✅ | ✅ | ❌ | ❌ | Track deliveries & stock |
| **Accountant** | ✅ | ✅ | ❌ | ❌ | Generate invoices |
| **Cashier** | ✅ | ❌ | ❌ | ❌ | View orders only |

## Permission Details

### Store Manager (Full Access)
- Can create, view, edit, and delete sales orders
- Can configure sales order settings
- Full administrative control

### Manager (Full Operational)
- Can create, view, edit, and delete sales orders
- Can approve and process orders
- Cannot change system settings

### Sales Manager (Full Operational)
- Can create, view, edit, and delete sales orders
- Manages customer orders and deliveries
- Cannot change system settings

### Inventory Manager (Read + Write)
- Can view all sales orders
- Can update delivery status
- Can mark items as delivered
- Cannot delete orders

### Accountant (Read + Write)
- Can view all sales orders
- Can generate invoices from orders
- Can track payment status
- Cannot delete orders

### Cashier (Read-Only)
- Can view sales orders
- Can check order status
- Cannot create or modify orders

## Expected Output

```
🚀 Starting Sales Order RBAC Seeding for All Tenants...

============================================================

📊 Found 3 tenant(s) to seed

📦 Processing tenant: ACME Corp
  🔄 Seeding sales order RBAC for ACME Corp...
    📦 Creating sales-orders module...
    ✅ Sales-orders module created/verified
    🔐 Assigning permissions to Store Manager...
    🔐 Assigning permissions to Manager...
    🔐 Assigning permissions to Sales Manager (if exists)...
    🔐 Assigning permissions to Inventory Manager...
    🔐 Assigning permissions to Accountant...
    🔐 Assigning permissions to Cashier...
    ✅ Sales order RBAC permissions seeded successfully
  ✅ Successfully seeded ACME Corp

[... more tenants ...]

============================================================

📋 RBAC SEEDING SUMMARY
============================================================
✅ Successful: 3
❌ Failed: 0

============================================================

🎉 RBAC seeding process completed!

📋 PERMISSION SUMMARY
============================================================
Store Manager:      Read ✅ | Write ✅ | Delete ✅ | Admin ✅
Manager:            Read ✅ | Write ✅ | Delete ✅ | Admin ❌
Sales Manager:      Read ✅ | Write ✅ | Delete ✅ | Admin ❌
Inventory Manager:  Read ✅ | Write ✅ | Delete ❌ | Admin ❌
Accountant:         Read ✅ | Write ✅ | Delete ❌ | Admin ❌
Cashier:            Read ✅ | Write ❌ | Delete ❌ | Admin ❌
============================================================
```

## Safety Features

✅ **Idempotent** - Safe to run multiple times
✅ **Non-destructive** - Only adds, never removes
✅ **Conditional** - Only creates if doesn't exist
✅ **Role-aware** - Skips roles that don't exist
✅ **Resilient** - Continues if one tenant fails

## Verification

After running, check permissions in a tenant database:

```sql
-- Check module exists
SELECT * FROM modules WHERE name = 'sales-orders';

-- Check permissions for all roles
SELECT 
  r.name as role_name,
  m.name as module_name,
  rm."canRead",
  rm."canWrite",
  rm."canDelete",
  rm."canAdmin"
FROM role_modules rm
JOIN roles r ON rm."roleId" = r.id
JOIN modules m ON rm."moduleId" = m.id
WHERE m.name = 'sales-orders'
ORDER BY r.name;
```

Expected result:
```
     role_name     | module_name  | canRead | canWrite | canDelete | canAdmin
-------------------+--------------+---------+----------+-----------+----------
 Accountant        | sales-orders | t       | t        | f         | f
 Cashier           | sales-orders | t       | f        | f         | f
 Inventory Manager | sales-orders | t       | t        | f         | f
 Manager           | sales-orders | t       | t        | t         | f
 Sales Manager     | sales-orders | t       | t        | t         | f
 Store Manager     | sales-orders | t       | t        | t         | t
```

## When to Run

Run this script **after** running the table migration:

1. ✅ Run table migration first:
   ```bash
   npx tsx scripts/migrate-sales-order-tables.ts
   ```

2. ✅ Then run RBAC update:
   ```bash
   npx tsx scripts/seed-sales-order-rbac.ts
   ```

## Troubleshooting

### Module already exists
- Normal! Script uses `ON CONFLICT DO NOTHING`
- Permissions will still be checked and added if missing

### Role not found
- Script checks if role exists before assigning permissions
- If role doesn't exist, it's safely skipped

### Permission already exists
- Normal! Script uses `ON CONFLICT DO NOTHING`
- No duplicate permissions will be created

### Database connection error
- Check tenant database URL
- Verify database is accessible
- Ensure proper database credentials

## Integration with Application

After running this script, your application will automatically respect these permissions when users try to:

- View sales orders list
- Create new sales orders
- Edit existing orders
- Delete orders
- Update delivery status
- Generate invoices

Use the permission checks in your API:

```typescript
// Example API middleware
import { checkModulePermission } from '@/lib/permissions'

export async function POST(request: Request) {
  const hasPermission = await checkModulePermission(
    employeeId,
    'sales-orders',
    'write'
  )
  
  if (!hasPermission) {
    return new Response('Forbidden', { status: 403 })
  }
  
  // Process sales order creation...
}
```

## Related Files

- **Script:** `scripts/seed-sales-order-rbac.ts`
- **Windows Batch:** `seed-sales-order-rbac.bat`
- **PowerShell:** `seed-sales-order-rbac.ps1`
- **Schema:** `prisma/schema-tenant.prisma` (Module, Role, RoleModule)

## Related Documentation

- [SALES_ORDER_SIMPLIFIED.md](./SALES_ORDER_SIMPLIFIED.md) - System design
- [SALES_ORDER_MIGRATION_QUICKREF.md](./SALES_ORDER_MIGRATION_QUICKREF.md) - Table migration
- [TENANT_DB_MANAGER_SALES_ORDER_UPDATE.md](./TENANT_DB_MANAGER_SALES_ORDER_UPDATE.md) - Database manager

## Next Steps

After running RBAC update:

1. Test permissions in your application
2. Create API endpoints with permission checks
3. Build UI with role-based feature toggles
4. Test each role's access level

---

**Created:** December 7, 2025  
**Script:** `scripts/seed-sales-order-rbac.ts`  
**Safe:** Yes - idempotent and non-destructive
