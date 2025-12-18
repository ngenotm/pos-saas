# Adding Procurement Navigation Menu Items

## Quick Guide

### Step 1: Add Icons Import

Add these icon imports to `components/app-sidebar.tsx`:

```typescript
import {
  // ... existing imports
  IconTruck,        // For Suppliers
  IconFileInvoice,  // For Bills
  IconShoppingCart, // For Purchase Orders
} from "@tabler/icons-react"
```

### Step 2: Add Navigation Items

Insert these items into the `navMain` array in `components/app-sidebar.tsx` (around line 160-180):

```typescript
const data = {
  // ... existing data
  navMain: [
    // ... existing items (Dashboard, Stores, Customers, etc.)
    
    // Add after "Invoices" and before "POS Devices"
    {
      title: "Suppliers",
      url: "/dashboard/suppliers",
      icon: IconTruck,
      moduleId: "suppliers"
    },
    {
      title: "Bills",
      url: "/dashboard/bills",
      icon: IconFileInvoice,
      moduleId: "bills"
    },
    {
      title: "Purchase Orders",
      url: "/dashboard/purchase-orders",
      icon: IconShoppingCart,
      moduleId: "purchase-orders"
    },
    
    // ... rest of existing items (POS Devices, API Tokens, etc.)
  ],
  // ... rest of data
}
```

### Step 3: Alternative - Grouped Procurement Menu

If you want to group all procurement items under a single menu:

```typescript
{
  title: "Procurement",
  icon: IconTruck,
  isActive: false,
  items: [
    {
      title: "Suppliers",
      url: "/dashboard/suppliers",
      icon: IconTruck,
      moduleId: "suppliers"
    },
    {
      title: "Purchase Orders",
      url: "/dashboard/purchase-orders",
      icon: IconShoppingCart,
      moduleId: "purchase-orders"
    },
    {
      title: "Bills",
      url: "/dashboard/bills",
      icon: IconFileInvoice,
      moduleId: "bills"
    },
  ]
},
```

### Step 4: Add Translations (Optional)

If your app uses i18n, update the translation files:

**messages/en.json**:
```json
{
  "navigation": {
    "suppliers": "Suppliers",
    "bills": "Bills",
    "purchaseOrders": "Purchase Orders",
    "procurement": "Procurement"
  }
}
```

### Step 5: Verify RBAC

The navigation automatically uses `ModuleGuard` based on `moduleId`:
- Items will only show for users with access to that module
- No additional code needed - it's handled by `nav-main.tsx`

### Example: Complete Placement

```typescript
const data = {
  navMain: [
    {
      title: "Dashboard",
      url: "/dashboard",
      icon: IconDashboard,
      moduleId: "dashboard"
    },
    // ... other items ...
    {
      title: "Invoices",
      url: "/dashboard/invoices",
      icon: IconFileDescription,
      moduleId: "financial"
    },
    
    // 🎯 ADD PROCUREMENT ITEMS HERE
    {
      title: "Suppliers",
      url: "/dashboard/suppliers",
      icon: IconTruck,
      moduleId: "suppliers"
    },
    {
      title: "Bills",
      url: "/dashboard/bills",
      icon: IconFileInvoice,
      moduleId: "bills"
    },
    {
      title: "Purchase Orders",
      url: "/dashboard/purchase-orders",
      icon: IconShoppingCart,
      moduleId: "purchase-orders"
    },
    // 🎯 END PROCUREMENT ITEMS
    
    {
      title: "POS Devices",
      url: "/dashboard/pos-devices",
      icon: IconDeviceDesktop,
      moduleId: "pos-management"
    },
    // ... rest of items
  ]
}
```

## Testing the Navigation

1. **Restart Dev Server**:
   ```powershell
   npm run dev
   ```

2. **Test with Different Roles**:
   - **Administrator**: Should see all procurement items
   - **Store Manager**: Should see all procurement items
   - **Accountant**: Should see Bills only
   - **Inventory Manager**: Should see Suppliers, Purchase Orders, Bills
   - **Cashier**: Should see none (no procurement access)

3. **Verify Visibility**:
   - Log in with different roles
   - Check sidebar menu
   - Menu items should appear/disappear based on role permissions

## Icon Alternatives

If you want different icons, here are some alternatives from Tabler Icons:

**For Suppliers**:
- `IconTruck` (recommended)
- `IconBuildingStore`
- `IconUsers`
- `IconAddressBook`

**For Bills**:
- `IconFileInvoice` (recommended)
- `IconReceipt`
- `IconFileText`
- `IconCurrencyDollar`

**For Purchase Orders**:
- `IconShoppingCart` (recommended)
- `IconPackageImport`
- `IconClipboardList`
- `IconBox`

## Grouped Menu Example (Recommended)

For better organization, you can group procurement items:

```typescript
{
  title: "Sales",
  icon: IconReceipt,
  items: [
    {
      title: "Orders",
      url: "/dashboard/orders",
      icon: IconReceipt,
      moduleId: "order-management"
    },
    {
      title: "Invoices",
      url: "/dashboard/invoices",
      icon: IconFileDescription,
      moduleId: "financial"
    },
  ]
},
{
  title: "Procurement",
  icon: IconTruck,
  items: [
    {
      title: "Suppliers",
      url: "/dashboard/suppliers",
      icon: IconTruck,
      moduleId: "suppliers"
    },
    {
      title: "Purchase Orders",
      url: "/dashboard/purchase-orders",
      icon: IconShoppingCart,
      moduleId: "purchase-orders"
    },
    {
      title: "Bills",
      url: "/dashboard/bills",
      icon: IconFileInvoice,
      moduleId: "bills"
    },
  ]
},
```

This creates a collapsible "Procurement" section in the sidebar.

## Role-Based Visibility Matrix

| Role                | Suppliers | Purchase Orders | Bills |
|---------------------|-----------|-----------------|-------|
| Administrator       | ✅ Show   | ✅ Show         | ✅ Show |
| Store Manager       | ✅ Show   | ✅ Show         | ✅ Show |
| Accountant          | ❌ Hide   | ❌ Hide         | ✅ Show |
| Inventory Manager   | ✅ Show   | ✅ Show         | ✅ Show |
| Assistant Manager   | ❌ Hide   | ❌ Hide         | ❌ Hide |
| Cashier             | ❌ Hide   | ❌ Hide         | ❌ Hide |
| Sales Associate     | ❌ Hide   | ❌ Hide         | ❌ Hide |
| Stock Clerk         | ❌ Hide   | ❌ Hide         | ❌ Hide |

The `ModuleGuard` component automatically enforces this based on the RBAC permissions we seeded earlier.

## Complete Example Code

Here's the complete code snippet to add to `app-sidebar.tsx`:

```typescript
// At the top with other imports
import {
  IconTruck,
  IconFileInvoice,
  IconShoppingCart,
  // ... other imports
} from "@tabler/icons-react"

// In the navMain array
const data = {
  navMain: [
    // ... existing items ...
    
    // Procurement Section
    {
      title: "Suppliers",
      url: "/dashboard/suppliers",
      icon: IconTruck,
      moduleId: "suppliers"
    },
    {
      title: "Bills",
      url: "/dashboard/bills",
      icon: IconFileInvoice,
      moduleId: "bills"
    },
    {
      title: "Purchase Orders",
      url: "/dashboard/purchase-orders",
      icon: IconShoppingCart,
      moduleId: "purchase-orders"
    },
    
    // ... rest of items ...
  ]
}
```

That's it! The navigation will now show procurement items with automatic RBAC protection. 🎉
