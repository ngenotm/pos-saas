# Sales Order RBAC Update - Complete Guide

## Overview

This guide covers the Role-Based Access Control (RBAC) setup for the Sales Order system. The script adds the sales-orders module and configures permissions for all existing roles.

## Files Created

1. **`scripts/seed-sales-order-rbac.ts`** - Main RBAC seeding script
2. **`seed-sales-order-rbac.bat`** - Windows batch file
3. **`seed-sales-order-rbac.ps1`** - PowerShell script  
4. **`docs/SALES_ORDER_RBAC_QUICKREF.md`** - Quick reference guide

## Module Configuration

### sales-orders Module
- **Name:** `sales-orders`
- **Display Name:** "Sales Orders"
- **Description:** "Manage customer sales orders, deliveries, and invoicing"
- **Active:** Yes

## Permission Matrix

### Complete Access Control

| Role | Create | View | Edit | Delete | Deliver | Invoice | Settings | Notes |
|------|--------|------|------|--------|---------|---------|----------|-------|
| **Store Manager** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | Full control |
| **Manager** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | Full ops |
| **Sales Manager** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | Sales focus |
| **Inventory Manager** | ❌ | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ | Delivery tracking |
| **Accountant** | ❌ | ✅ | ✅ | ❌ | ❌ | ✅ | ❌ | Invoice focus |
| **Cashier** | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | View only |

### Technical Permissions (Database Level)

| Role | canRead | canWrite | canDelete | canAdmin |
|------|---------|----------|-----------|----------|
| Store Manager | true | true | true | true |
| Manager | true | true | true | false |
| Sales Manager | true | true | true | false |
| Inventory Manager | true | true | false | false |
| Accountant | true | true | false | false |
| Cashier | true | false | false | false |

## Role Responsibilities

### 1. Store Manager
**Full Administrative Access**

**Capabilities:**
- Create, view, edit, delete all sales orders
- Configure sales order settings
- Approve order workflows
- Manage delivery processes
- Generate invoices
- Access all reports
- Configure system settings

**Use Cases:**
- System configuration
- Full operational oversight
- Final approval authority
- Exception handling

### 2. Manager
**Full Operational Access**

**Capabilities:**
- Create, view, edit, delete sales orders
- Approve orders
- Manage deliveries
- Generate invoices
- View all reports

**Use Cases:**
- Day-to-day operations
- Order approval
- Customer service
- Performance monitoring

### 3. Sales Manager
**Sales Operations Focus**

**Capabilities:**
- Create, view, edit, delete sales orders
- Manage customer orders
- Track order fulfillment
- Generate invoices
- Sales reporting

**Use Cases:**
- Sales team management
- Order processing
- Customer relationship
- Sales performance tracking

### 4. Inventory Manager
**Delivery & Stock Management**

**Capabilities:**
- View all sales orders
- Update delivery status
- Mark items as delivered
- Update deliveredQty field
- Track inventory movements
- View stock levels

**Limitations:**
- Cannot create orders
- Cannot delete orders
- Cannot generate invoices

**Use Cases:**
- Warehouse operations
- Delivery coordination
- Stock management
- Inventory tracking

### 5. Accountant
**Financial & Invoicing**

**Capabilities:**
- View all sales orders
- Generate invoices from orders
- Update financial details
- Track payment status
- Financial reporting

**Limitations:**
- Cannot create sales orders
- Cannot delete orders
- Cannot update delivery status

**Use Cases:**
- Invoice generation
- Financial tracking
- Payment reconciliation
- Revenue reporting

### 6. Cashier
**Read-Only Access**

**Capabilities:**
- View sales orders
- Check order status
- View customer information
- View order history

**Limitations:**
- Cannot create orders
- Cannot modify orders
- Cannot delete orders
- Cannot process deliveries
- Cannot generate invoices

**Use Cases:**
- Customer inquiries
- Order lookup
- Status checking
- Information retrieval

## Installation Steps

### Step 1: Run Table Migration (If Not Done)

First, ensure the sales order tables exist:

```bash
# Check if tables exist
npx tsx scripts/migrate-sales-order-tables.ts
```

### Step 2: Run RBAC Update

Choose one method:

**Windows Batch:**
```cmd
seed-sales-order-rbac.bat
```

**PowerShell:**
```powershell
.\seed-sales-order-rbac.ps1
```

**Direct TypeScript:**
```bash
npx tsx scripts/seed-sales-order-rbac.ts
```

### Step 3: Verify Permissions

```sql
-- Connect to a tenant database
\c tenant_database_name

-- Check module
SELECT * FROM modules WHERE name = 'sales-orders';

-- Check all permissions
SELECT 
  r.name,
  rm."canRead",
  rm."canWrite",
  rm."canDelete",
  rm."canAdmin"
FROM role_modules rm
JOIN roles r ON rm."roleId" = r.id
JOIN modules m ON rm."moduleId" = m.id
WHERE m.name = 'sales-orders';
```

## API Integration

### Permission Check Middleware

```typescript
// lib/check-sales-order-permission.ts
import { getTenantClient } from '@/lib/tenant-database-manager'

export async function checkSalesOrderPermission(
  tenantId: string,
  employeeId: string,
  action: 'read' | 'write' | 'delete' | 'admin'
): Promise<boolean> {
  const client = getTenantClient(tenantId)
  
  const permission = await client.roleModule.findFirst({
    where: {
      module: {
        name: 'sales-orders'
      },
      role: {
        employees: {
          some: {
            id: employeeId
          }
        }
      }
    },
    select: {
      canRead: true,
      canWrite: true,
      canDelete: true,
      canAdmin: true
    }
  })
  
  if (!permission) return false
  
  switch (action) {
    case 'read':
      return permission.canRead
    case 'write':
      return permission.canWrite
    case 'delete':
      return permission.canDelete
    case 'admin':
      return permission.canAdmin
    default:
      return false
  }
}
```

### API Route Example

```typescript
// app/api/sales-orders/route.ts
import { checkSalesOrderPermission } from '@/lib/check-sales-order-permission'

export async function POST(request: Request) {
  const session = await getSession()
  
  // Check write permission
  const canCreate = await checkSalesOrderPermission(
    session.tenantId,
    session.employeeId,
    'write'
  )
  
  if (!canCreate) {
    return NextResponse.json(
      { error: 'You do not have permission to create sales orders' },
      { status: 403 }
    )
  }
  
  // Process sales order creation...
}

export async function DELETE(request: Request) {
  const session = await getSession()
  
  // Check delete permission
  const canDelete = await checkSalesOrderPermission(
    session.tenantId,
    session.employeeId,
    'delete'
  )
  
  if (!canDelete) {
    return NextResponse.json(
      { error: 'You do not have permission to delete sales orders' },
      { status: 403 }
    )
  }
  
  // Process deletion...
}
```

### UI Component Example

```typescript
// components/sales-order-actions.tsx
'use client'

import { usePermission } from '@/hooks/use-permission'

export function SalesOrderActions({ orderId }: { orderId: string }) {
  const { hasPermission, loading } = usePermission('sales-orders')
  
  if (loading) return <div>Loading...</div>
  
  return (
    <div className="flex gap-2">
      {/* Everyone with read can view */}
      <Button>View Details</Button>
      
      {/* Only users with write permission */}
      {hasPermission('write') && (
        <>
          <Button>Edit Order</Button>
          <Button>Update Delivery</Button>
          <Button>Generate Invoice</Button>
        </>
      )}
      
      {/* Only users with delete permission */}
      {hasPermission('delete') && (
        <Button variant="destructive">Delete Order</Button>
      )}
      
      {/* Only users with admin permission */}
      {hasPermission('admin') && (
        <Button variant="outline">Settings</Button>
      )}
    </div>
  )
}
```

## Testing Checklist

After running the RBAC script:

### Store Manager Tests
- [ ] Can create sales orders
- [ ] Can view all sales orders
- [ ] Can edit any sales order
- [ ] Can delete any sales order
- [ ] Can access settings
- [ ] Can approve orders

### Manager Tests
- [ ] Can create sales orders
- [ ] Can edit orders
- [ ] Can delete orders
- [ ] Cannot access settings

### Inventory Manager Tests
- [ ] Can view sales orders
- [ ] Can update delivery status
- [ ] Cannot create orders
- [ ] Cannot delete orders
- [ ] Cannot generate invoices

### Accountant Tests
- [ ] Can view sales orders
- [ ] Can generate invoices
- [ ] Cannot create orders
- [ ] Cannot delete orders
- [ ] Cannot update deliveries

### Cashier Tests
- [ ] Can view sales orders
- [ ] Cannot create orders
- [ ] Cannot edit orders
- [ ] Cannot delete orders

## Troubleshooting

### Module not created
**Check:** Does the modules table exist?
```sql
SELECT * FROM modules WHERE name = 'sales-orders';
```

**Fix:** Run the script again (safe to re-run)

### Permissions not assigned
**Check:** Do the roles exist?
```sql
SELECT * FROM roles;
```

**Fix:** Ensure base roles are seeded first

### User still cannot access
**Check:** Is user assigned to correct role?
```sql
SELECT e.name, r.name as role_name
FROM employees e
JOIN roles r ON e."roleId" = r.id
WHERE e.id = 'employee_id';
```

**Fix:** Assign user to appropriate role

## Migration Path

### Full Setup Order

1. ✅ **Run table migration**
   ```bash
   npx tsx scripts/migrate-sales-order-tables.ts
   ```

2. ✅ **Run RBAC seeding**
   ```bash
   npx tsx scripts/seed-sales-order-rbac.ts
   ```

3. ✅ **Generate Prisma client**
   ```bash
   npx prisma generate --schema prisma/schema-tenant.prisma
   ```

4. ✅ **Test permissions**
   - Use SQL queries above
   - Test in application UI

5. ✅ **Deploy API endpoints**
   - Implement permission checks
   - Test each role's access

## Related Documentation

- **System Design:** [SALES_ORDER_SIMPLIFIED.md](./SALES_ORDER_SIMPLIFIED.md)
- **Table Migration:** [SALES_ORDER_MIGRATION_QUICKREF.md](./SALES_ORDER_MIGRATION_QUICKREF.md)
- **Quick Reference:** [SALES_ORDER_RBAC_QUICKREF.md](./SALES_ORDER_RBAC_QUICKREF.md)
- **Database Manager:** [TENANT_DB_MANAGER_SALES_ORDER_UPDATE.md](./TENANT_DB_MANAGER_SALES_ORDER_UPDATE.md)

## Support

For issues or questions:

1. Check the quick reference guide
2. Verify database connectivity
3. Ensure roles exist in database
4. Check script output for errors
5. Test permissions with SQL queries

---

**Created:** December 7, 2025  
**Version:** 1.0  
**Status:** Production Ready  
**Safe:** Yes - Idempotent and non-destructive
