# Subscription Validation for Order Creation

## Overview

This system prevents tenants from creating orders when their subscription has expired, except during the trial period. It includes grace periods, warnings, and user-friendly error messages.

## Implementation Date
November 28, 2025

## Features Implemented

### ✅ 1. Subscription Validation Core
**File**: `lib/subscription-validator.ts`

- `validateTenantSubscription(tenantId)` - Main validation function
- `needsRenewalReminder(validation)` - Helper for reminder logic
- Returns detailed validation result with:
  - `isValid`: boolean
  - `reason`: string (error message)
  - `daysRemaining`: number
  - `isTrialPeriod`: boolean
  - `gracePeriodDays`: number (if in grace period)

### ✅ 2. Subscription Status API
**File**: `app/api/tenant/subscription/status/route.ts`

Endpoint: `GET /api/tenant/subscription/status?tenantId={id}`

Returns validation status for frontend components to display warnings.

### ✅ 3. Order Creation Protection
**File**: `app/api/tenant/orders/route.ts`

Modified POST endpoint to:
1. Validate subscription before creating order
2. Return 403 error if subscription invalid
3. Add warning to response if expiring soon
4. Log warnings for expiring subscriptions

### ✅ 4. UI Warning Component
**File**: `components/order-subscription-warning.tsx`

React component that:
- Shows blocking error if subscription expired
- Shows warning banner if expiring soon (< 7 days)
- Color-coded by urgency (yellow → orange → red)
- Auto-refreshes every 5 minutes
- Provides "Manage Subscription" button

### ✅ 5. Alert UI Component
**File**: `components/ui/alert.tsx`

Shadcn/ui compatible Alert component for displaying warnings and errors.

## Validation Logic

```typescript
Decision Tree:
Is tenant active?
  ├─ NO → ❌ BLOCKED: "Tenant status is {STATUS}. Contact support."
  └─ YES → Has active subscription?
      ├─ NO → In trial period?
      │   ├─ YES → ✅ ALLOW (warning if < 3 days)
      │   └─ NO → ❌ BLOCKED: "Trial period has ended. Please subscribe."
      └─ YES → Is subscription expired?
          ├─ NO → ✅ ALLOW (warning if < 7 days)
          └─ YES → In grace period (7 days)?
              ├─ YES → ✅ ALLOW (urgent warning)
              └─ NO → ❌ BLOCKED: "Subscription expired. Please renew."
```

## Configuration

### Grace Period Settings
Located in `lib/subscription-validator.ts`:

```typescript
const gracePeriodDays = 7  // Days after subscription expires
```

### Warning Thresholds
- **Normal Warning**: 7 days before expiration
- **Urgent Warning**: 3 days before expiration
- **Grace Period**: 7 days after expiration

## API Responses

### Success with Warning
```json
{
  "id": "order-id",
  "orderNumber": "ORD-12345",
  "total": 100.00,
  "subscriptionWarning": "Subscription expires in 3 days",
  "isGracePeriod": false
}
```

### Subscription Expired Error
```json
{
  "error": "Subscription validation failed",
  "reason": "Trial period has ended. Please subscribe to continue using the service.",
  "code": "SUBSCRIPTION_EXPIRED",
  "details": {
    "isTrialPeriod": true,
    "hasSubscription": false,
    "tenantStatus": "ACTIVE"
  }
}
```

## User Experience Flow

### Trial Period (Default: 30 days)
```
Days 1-27: ✅ Normal operation, no warnings
Days 28-30: ⚠️ Yellow banner "Trial ending in X days"
Day 31+: ❌ BLOCKED "Trial expired. Please subscribe."
```

### Active Subscription
```
Normal: ✅ No warnings
Days 24-30: ⚠️ Yellow banner "Subscription expiring in X days"  
Days 4-7: 🟠 Orange banner "Urgent: X days remaining"
Days 1-3: 🔴 Red banner "CRITICAL: X days remaining"
Expired: → Grace Period (see below)
```

### Grace Period (7 days after expiration)
```
Days 1-4: 🟠 Orange "Grace period: X days to renew" + Allow orders
Days 5-7: 🔴 Red "URGENT: Grace period ending!" + Allow orders
Day 8+: ❌ BLOCKED "Subscription expired. Please renew."
```

## Frontend Integration

### Order Creation Page

Add the warning component at the top:

```tsx
import { OrderSubscriptionWarning } from "@/components/order-subscription-warning"

export default function CreateOrderPage() {
  const { data: session } = useSession()
  
  return (
    <div className="container">
      {/* Subscription Warning */}
      <OrderSubscriptionWarning tenantId={session?.user?.tenantId || ""} />
      
      {/* Order form */}
      <form onSubmit={handleSubmit}>
        {/* ... */}
      </form>
    </div>
  )
}
```

### Handle API Errors

```tsx
const handleSubmit = async () => {
  const response = await fetch("/api/tenant/orders", {
    method: "POST",
    body: JSON.stringify(orderData)
  })
  
  const data = await response.json()
  
  if (!response.ok) {
    if (data.code === "SUBSCRIPTION_EXPIRED") {
      toast.error("Subscription Required", {
        description: data.reason,
        action: {
          label: "View Subscription",
          onClick: () => router.push("/dashboard/payments")
        }
      })
      return
    }
    // Handle other errors...
  }
  
  // Show warning if present
  if (data.subscriptionWarning) {
    toast.warning("Subscription Expiring Soon", {
      description: data.subscriptionWarning
    })
  }
  
  // Success handling...
}
```

## Testing Scenarios

### Test 1: Trial Period Ending Soon
```sql
-- Set trial to expire in 2 days
UPDATE tenants 
SET trial_ends_at = NOW() + INTERVAL '2 days'
WHERE id = 'test-tenant-id';
```
**Expected**: Yellow warning banner, orders allowed

### Test 2: Trial Expired
```sql
-- Expire trial
UPDATE tenants 
SET trial_ends_at = NOW() - INTERVAL '1 day'
WHERE id = 'test-tenant-id';
```
**Expected**: Red error alert, orders BLOCKED

### Test 3: Subscription in Grace Period
```sql
-- Expire subscription 3 days ago
UPDATE subscriptions 
SET end_date = NOW() - INTERVAL '3 days',
    status = 'ACTIVE'
WHERE tenant_id = 'test-tenant-id';
```
**Expected**: Orange warning "4 days remaining", orders allowed

### Test 4: Grace Period Expired
```sql
-- Expire subscription 10 days ago
UPDATE subscriptions 
SET end_date = NOW() - INTERVAL '10 days',
    status = 'EXPIRED'
WHERE tenant_id = 'test-tenant-id';
```
**Expected**: Red error alert, orders BLOCKED

### Test 5: Active Subscription Expiring Soon
```sql
-- Set subscription to expire in 5 days
UPDATE subscriptions 
SET end_date = NOW() + INTERVAL '5 days',
    status = 'ACTIVE'
WHERE tenant_id = 'test-tenant-id';
```
**Expected**: Orange urgent warning, orders allowed

## Error Messages Reference

| Scenario | Error Code | Message |
|----------|-----------|---------|
| Tenant inactive | N/A | "Tenant status is {STATUS}. Please contact support." |
| Trial ended | SUBSCRIPTION_EXPIRED | "Trial period has ended. Please subscribe to continue using the service." |
| Subscription inactive | SUBSCRIPTION_EXPIRED | "Subscription is {STATUS}. Please renew your subscription." |
| Grace period ended | SUBSCRIPTION_EXPIRED | "Subscription has expired. Please renew to continue using the service." |

## Files Modified/Created

### Created Files:
1. ✅ `lib/subscription-validator.ts` - Core validation logic
2. ✅ `app/api/tenant/subscription/status/route.ts` - Status API
3. ✅ `components/order-subscription-warning.tsx` - Warning component
4. ✅ `components/ui/alert.tsx` - Alert UI component
5. ✅ `docs/SUBSCRIPTION_VALIDATION.md` - This documentation

### Modified Files:
1. ✅ `app/api/tenant/orders/route.ts` - Added validation to POST endpoint

## Integration Checklist

To integrate this system into other pages that create orders:

- [ ] Import `OrderSubscriptionWarning` component
- [ ] Add component to page layout (before order form)
- [ ] Handle `SUBSCRIPTION_EXPIRED` error code in form submission
- [ ] Display `subscriptionWarning` from API response
- [ ] Test with various subscription states

## Benefits

✅ **Revenue Protection** - Blocks orders from expired accounts  
✅ **User-Friendly** - Clear warnings before expiration  
✅ **Grace Period** - Time to renew without service interruption  
✅ **Trial Support** - New users can evaluate service  
✅ **Automatic** - No manual intervention required  
✅ **Real-time** - Validates on every order attempt  
✅ **Informative** - Detailed error messages and warnings  

## Maintenance

### Adjusting Grace Period
Edit `lib/subscription-validator.ts`:
```typescript
const gracePeriodDays = 7 // Change to desired days
```

### Adjusting Warning Thresholds
Edit component display logic in `order-subscription-warning.tsx`:
```typescript
const showWarning = status.daysRemaining && status.daysRemaining <= 7 // Change threshold
const isUrgent = status.daysRemaining && status.daysRemaining <= 3 // Change urgent threshold
```

### Adding to Other Pages
Any page that creates orders should include the warning component:
- POS checkout pages
- Bulk order creation
- Order import/sync pages
- API order creation endpoints

## Future Enhancements

### Possible Improvements:
1. **Email Notifications** - Send emails at warning thresholds
2. **SMS Alerts** - Text notifications for urgent warnings
3. **Auto-Renewal** - Optional automatic subscription renewal
4. **Custom Grace Periods** - Per-plan grace period configuration
5. **Payment Reminders** - In-app payment reminder notifications
6. **Webhook Integration** - Notify external systems of subscription status

## Support

For issues or questions:
1. Check logs for validation errors: `⚠️ Tenant {id} subscription expires in X days`
2. Verify tenant subscription in database
3. Test with API endpoint: `/api/tenant/subscription/status?tenantId={id}`
4. Check browser console for component errors

## Summary

The subscription validation system successfully:
- ✅ Prevents order creation when subscription expired (except trial/grace period)
- ✅ Provides clear warnings before expiration
- ✅ Supports trial period for new tenants
- ✅ Includes grace period after expiration
- ✅ User-friendly error messages and UI
- ✅ Real-time validation on every order
- ✅ Auto-refreshing status checks
- ✅ Easy integration into existing pages

This protects your revenue while maintaining excellent user experience! 🎉
