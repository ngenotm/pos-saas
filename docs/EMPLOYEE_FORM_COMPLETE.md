# Employee Form - Complete Implementation

## Overview
Updated the employee form to include **ALL** fields from the `schema-tenant.prisma` Employee model, including PIN authentication and POS permissions.

## Changes Made

### 1. Updated Interfaces

#### Employee Interface
Added all missing fields:
```typescript
interface Employee {
  // Basic fields (existing)
  id: string
  userId: string | null
  firstName: string
  lastName: string
  email: string | null
  phone: string | null
  
  // Role fields (NEW)
  roleId: string | null        // FK to Role table
  role: string                 // Backward compatibility
  
  // Employment details (existing)
  hourlyRate: number | null
  isActive: boolean
  hiredAt: string | null
  allowedStoreIds: string[]
  
  // PIN Authentication (NEW)
  pin: string | null
  pinSalt: string | null
  pinAttempts: number
  pinLockedUntil: string | null
  
  // POS Permissions (NEW)
  canProcessRefunds: boolean
  canApplyDiscounts: boolean
  canOpenCashDrawer: boolean
  canVoidOrders: boolean
  canAccessReports: boolean
  maxDiscountPercent: number | null
  
  // Timestamps
  createdAt: string
  updatedAt: string
}
```

#### EmployeeFormData Interface
```typescript
interface EmployeeFormData {
  firstName: string
  lastName: string
  email: string
  phone: string
  roleId: string              // NEW
  role: string
  hourlyRate: string
  hiredAt: string
  isActive: boolean
  allowedStoreIds: string[]
  
  // PIN Authentication (NEW)
  pin: string
  
  // POS Permissions (NEW)
  canProcessRefunds: boolean
  canApplyDiscounts: boolean
  canOpenCashDrawer: boolean
  canVoidOrders: boolean
  canAccessReports: boolean
  maxDiscountPercent: string
}
```

### 2. Form State Initialization

**Default values for new employees:**
```typescript
{
  // ... existing fields ...
  roleId: "",
  pin: "",
  canProcessRefunds: false,
  canApplyDiscounts: true,      // Default enabled
  canOpenCashDrawer: true,      // Default enabled
  canVoidOrders: false,
  canAccessReports: false,
  maxDiscountPercent: "",
}
```

**Editing existing employees:**
```typescript
{
  // ... existing fields ...
  roleId: employee.roleId || "",
  pin: "", // Never populate PIN for security
  canProcessRefunds: employee.canProcessRefunds || false,
  canApplyDiscounts: employee.canApplyDiscounts ?? true,
  canOpenCashDrawer: employee.canOpenCashDrawer ?? true,
  canVoidOrders: employee.canVoidOrders || false,
  canAccessReports: employee.canAccessReports || false,
  maxDiscountPercent: employee.maxDiscountPercent?.toString() || "",
}
```

### 3. New Form Fields

#### A. Role Selection (Enhanced)
Now captures both `role` (name) and `roleId` (FK):
```typescript
<Select
  value={formData.role}
  onValueChange={(value) => {
    const selectedRole = roles.find(r => r.name === value)
    setFormData({ 
      ...formData, 
      role: value,
      roleId: selectedRole?.id || ""  // Store FK
    })
  }}
>
  {/* ... role options ... */}
</Select>
```

#### B. PIN Authentication
4-6 digit numeric PIN for POS authentication:
```typescript
<Input
  id="pin"
  type="password"
  value={formData.pin}
  onChange={(e) => {
    // Only allow digits, max 6 characters
    const value = e.target.value.replace(/\D/g, '').slice(0, 6)
    setFormData({ ...formData, pin: value })
  }}
  placeholder="4-6 digit PIN"
  maxLength={6}
/>
```

**Security Features:**
- PIN is masked (type="password")
- Only accepts digits
- Max length 6 characters
- Never populated when editing (always empty)
- Leave empty to keep existing PIN

#### C. POS Permissions Section
Complete section with checkboxes for all POS permissions:

**1. Can Process Refunds**
```typescript
<Checkbox
  id="canProcessRefunds"
  checked={formData.canProcessRefunds}
  onCheckedChange={(checked) =>
    setFormData({ ...formData, canProcessRefunds: checked === true })
  }
/>
```
- Default: `false`
- Allows employee to process customer refunds

**2. Can Apply Discounts**
```typescript
<Checkbox
  id="canApplyDiscounts"
  checked={formData.canApplyDiscounts}
  onCheckedChange={(checked) =>
    setFormData({ ...formData, canApplyDiscounts: checked === true })
  }
/>
```
- Default: `true`
- Allows employee to apply discounts
- Shows conditional "Max Discount %" field when enabled

**3. Max Discount Percent** (conditional)
```typescript
{formData.canApplyDiscounts && (
  <Input
    id="maxDiscountPercent"
    type="number"
    step="0.01"
    min="0"
    max="100"
    value={formData.maxDiscountPercent}
    onChange={(e) =>
      setFormData({ ...formData, maxDiscountPercent: e.target.value })
    }
  />
)}
```
- Only shown when `canApplyDiscounts` is enabled
- Optional field (empty = unlimited)
- Accepts decimal values (e.g., 15.50)

**4. Can Open Cash Drawer**
```typescript
<Checkbox
  id="canOpenCashDrawer"
  checked={formData.canOpenCashDrawer}
  onCheckedChange={(checked) =>
    setFormData({ ...formData, canOpenCashDrawer: checked === true })
  }
/>
```
- Default: `true`
- Allows employee to manually open cash drawer

**5. Can Void Orders**
```typescript
<Checkbox
  id="canVoidOrders"
  checked={formData.canVoidOrders}
  onCheckedChange={(checked) =>
    setFormData({ ...formData, canVoidOrders: checked === true })
  }
/>
```
- Default: `false`
- Allows employee to void/cancel orders

**6. Can Access Reports**
```typescript
<Checkbox
  id="canAccessReports"
  checked={formData.canAccessReports}
  onCheckedChange={(checked) =>
    setFormData({ ...formData, canAccessReports: checked === true })
  }
/>
```
- Default: `false`
- Allows employee to view sales reports

### 4. UI Improvements

#### Permissions Section Layout
- Uses left border for visual hierarchy
- Groups all permissions together
- Each permission has:
  - Checkbox for enable/disable
  - Label with permission name
  - Help text explaining the permission
- Conditional max discount field appears inline

#### Import Added
```typescript
import { Checkbox } from "@/components/ui/checkbox"
```

## Field Mapping to Schema

| Schema Field | Form Field | Type | Default | Notes |
|---|---|---|---|---|
| `firstName` | ✅ | string | required | - |
| `lastName` | ✅ | string | required | - |
| `email` | ✅ | string? | optional | - |
| `phone` | ✅ | string? | optional | - |
| `roleId` | ✅ | string? | "" | NEW - FK to Role |
| `role` | ✅ | string | required | Backward compat |
| `hourlyRate` | ✅ | Decimal? | optional | - |
| `isActive` | ✅ | boolean | true | - |
| `hiredAt` | ✅ | DateTime? | optional | - |
| `allowedStoreIds` | ✅ | string[] | [] | - |
| `pin` | ✅ | string? | "" | NEW - 4-6 digits |
| `pinSalt` | ❌ | string? | - | Server-side only |
| `pinAttempts` | ❌ | int | - | Server-side only |
| `pinLockedUntil` | ❌ | DateTime? | - | Server-side only |
| `canProcessRefunds` | ✅ | boolean | false | NEW |
| `canApplyDiscounts` | ✅ | boolean | true | NEW |
| `canOpenCashDrawer` | ✅ | boolean | true | NEW |
| `canVoidOrders` | ✅ | boolean | false | NEW |
| `canAccessReports` | ✅ | boolean | false | NEW |
| `maxDiscountPercent` | ✅ | Decimal? | optional | NEW |
| `userId` | ❌ | string? | - | System managed |
| `createdAt` | ❌ | DateTime | - | Auto-generated |
| `updatedAt` | ❌ | DateTime | - | Auto-generated |

## Security Considerations

### PIN Field
1. **Never populate existing PIN** - Always empty when editing
2. **Masked input** - Uses `type="password"`
3. **Validation** - Only accepts 4-6 digit numbers
4. **Optional update** - Empty = keep existing PIN
5. **Server-side hashing** - API must hash PIN with salt before saving

### PIN Salt & Attempts
- `pinSalt` - Generated server-side, never exposed to client
- `pinAttempts` - Tracked server-side for lockout
- `pinLockedUntil` - Managed server-side for security

## API Endpoint Requirements

The employee API endpoint must handle:

1. **PIN Hashing**
   - If `pin` is provided (not empty), hash it with a new salt
   - If `pin` is empty, don't update existing PIN
   - Never store plain text PINs

2. **Role ID Assignment**
   - Store both `roleId` (FK) and `role` (name)
   - Validate roleId exists in Role table

3. **POS Permissions**
   - Store all boolean permission flags
   - Validate `maxDiscountPercent` is between 0-100
   - Handle null for unlimited discount

## Translation Keys

Add these translation keys to your i18n files:

```json
{
  "employees": {
    "form": {
      "pin": "POS PIN",
      "pinPlaceholder": "4-6 digit PIN",
      "pinHelp": "Optional 4-6 digit PIN for POS authentication. Leave empty to keep current PIN.",
      "posPermissions": "POS Permissions",
      "canProcessRefunds": "Can Process Refunds",
      "canProcessRefundsHelp": "Allow employee to process customer refunds",
      "canApplyDiscounts": "Can Apply Discounts",
      "canApplyDiscountsHelp": "Allow employee to apply discounts",
      "maxDiscountPercent": "Max Discount %",
      "maxDiscountPlaceholder": "e.g., 15.00",
      "maxDiscountHelp": "Leave empty for unlimited discount permission",
      "canOpenCashDrawer": "Can Open Cash Drawer",
      "canOpenCashDrawerHelp": "Allow employee to open cash drawer manually",
      "canVoidOrders": "Can Void Orders",
      "canVoidOrdersHelp": "Allow employee to void/cancel orders",
      "canAccessReports": "Can Access Reports",
      "canAccessReportsHelp": "Allow employee to view sales reports"
    }
  }
}
```

## Testing Checklist

- [ ] Create new employee with all fields
- [ ] Edit existing employee without changing PIN
- [ ] Edit existing employee with new PIN
- [ ] Toggle all POS permissions
- [ ] Set max discount percentage
- [ ] Verify PIN only accepts digits
- [ ] Verify PIN max length is 6
- [ ] Verify conditional max discount field shows/hides
- [ ] Test form validation
- [ ] Verify API correctly saves all fields
- [ ] Verify PIN is hashed server-side
- [ ] Verify roleId is saved correctly

## Next Steps

1. **Update API Endpoint** (`/api/tenant/employees`)
   - Add PIN hashing logic
   - Handle new POS permission fields
   - Store roleId properly

2. **Update Employee Detail Page**
   - Display PIN status (set/not set)
   - Show POS permissions
   - Add permission badges

3. **Add PIN Reset Feature**
   - Admin can reset employee PIN
   - Employee can change own PIN

4. **Test POS Integration**
   - Verify PIN authentication works
   - Test permission enforcement
   - Validate max discount limit

## Related Files
- `/components/tenant/employees/employee-form.tsx` - Updated form
- `/prisma/schema-tenant.prisma` - Employee model definition
- `/app/dashboard/employees/[id]/page.tsx` - Detail page (needs update)
- `/app/api/tenant/employees/route.ts` - API endpoint (needs update)
