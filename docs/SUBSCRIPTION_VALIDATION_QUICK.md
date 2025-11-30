# Subscription Validation - Quick Reference

## Quick Start

### Add to Order Page
```tsx
import { OrderSubscriptionWarning } from "@/components/order-subscription-warning"

<OrderSubscriptionWarning tenantId={session?.user?.tenantId || ""} />
```

### Handle API Error
```tsx
if (response.code === "SUBSCRIPTION_EXPIRED") {
  toast.error("Subscription Required", {
    description: response.reason
  })
}
```

## Decision Tree (Quick)

```
Tenant Active? → Yes → Has Subscription?
                           ├─ No → Trial Active? → Yes ✅ / No ❌
                           └─ Yes → Expired?
                                      ├─ No → ✅ Allow
                                      └─ Yes → Grace Period? → Yes ✅ / No ❌
```

## States & Actions

| State | Days Left | Action | UI |
|-------|-----------|--------|-----|
| **Active** | 30+ | ✅ Allow | None |
| **Warning** | 7-29 | ✅ Allow | 🟡 Yellow banner |
| **Urgent** | 1-6 | ✅ Allow | 🟠 Orange banner |
| **Grace** | 1-7 (after expiry) | ✅ Allow | 🔴 Red banner |
| **Expired** | 0 (8+ days after) | ❌ Block | 🚫 Error alert |
| **Trial** | 1-30 | ✅ Allow | 🟡 Warning if <7 |
| **Trial End** | 0 | ❌ Block | 🚫 Error alert |

## API Endpoints

### Check Status
```bash
GET /api/tenant/subscription/status?tenantId={id}
```

Response:
```json
{
  "isValid": true,
  "daysRemaining": 5,
  "isTrialPeriod": false,
  "gracePeriodDays": undefined,
  "reason": "Subscription active"
}
```

### Create Order (Auto-validates)
```bash
POST /api/tenant/orders
```

Success with Warning:
```json
{
  "id": "order-123",
  "subscriptionWarning": "Subscription expires in 3 days",
  "isGracePeriod": false
}
```

Error (Expired):
```json
{
  "error": "Subscription validation failed",
  "code": "SUBSCRIPTION_EXPIRED",
  "reason": "Trial period has ended. Please subscribe."
}
```

## Test Commands

```sql
-- Trial ending in 2 days (warning)
UPDATE tenants SET trial_ends_at = NOW() + INTERVAL '2 days' WHERE id = 'xxx';

-- Trial expired (blocked)
UPDATE tenants SET trial_ends_at = NOW() - INTERVAL '1 day' WHERE id = 'xxx';

-- Grace period (3 days in, 4 left)
UPDATE subscriptions SET end_date = NOW() - INTERVAL '3 days' WHERE tenant_id = 'xxx';

-- Fully expired (blocked)
UPDATE subscriptions SET end_date = NOW() - INTERVAL '10 days', status = 'EXPIRED' WHERE tenant_id = 'xxx';

-- Expiring soon (5 days, urgent)
UPDATE subscriptions SET end_date = NOW() + INTERVAL '5 days', status = 'ACTIVE' WHERE tenant_id = 'xxx';
```

## Configuration (lib/subscription-validator.ts)

```typescript
const gracePeriodDays = 7        // Days after expiration
const urgentThreshold = 3        // Show urgent warning
const warningThreshold = 7       // Show normal warning
```

## Error Handling Template

```tsx
try {
  const response = await fetch("/api/tenant/orders", {
    method: "POST",
    body: JSON.stringify(orderData)
  })
  
  const data = await response.json()
  
  if (!response.ok) {
    // Subscription error
    if (data.code === "SUBSCRIPTION_EXPIRED") {
      toast.error("Subscription Required", {
        description: data.reason,
        action: {
          label: "Manage Subscription",
          onClick: () => router.push("/dashboard/payments")
        }
      })
      return
    }
    
    // Other errors
    throw new Error(data.error)
  }
  
  // Warning (still successful)
  if (data.subscriptionWarning) {
    toast.warning("Subscription Expiring", {
      description: data.subscriptionWarning
    })
  }
  
  // Success
  toast.success("Order created!")
  
} catch (error) {
  toast.error("Failed to create order")
}
```

## Files Reference

| File | Purpose |
|------|---------|
| `lib/subscription-validator.ts` | Core validation logic |
| `app/api/tenant/subscription/status/route.ts` | Status check API |
| `app/api/tenant/orders/route.ts` | Order creation with validation |
| `components/order-subscription-warning.tsx` | Warning UI component |
| `components/ui/alert.tsx` | Alert UI base component |

## Common Issues

### Issue: "Property 'tenantId' does not exist"
**Fix**: Ensure session type includes tenantId
```tsx
const tenantId = session?.user?.tenantId || ""
```

### Issue: Warning not showing
**Fix**: Check component is rendered
```tsx
{session?.user?.tenantId && (
  <OrderSubscriptionWarning tenantId={session.user.tenantId} />
)}
```

### Issue: Orders still blocked in trial
**Fix**: Check trial_ends_at is in future
```sql
SELECT trial_ends_at, NOW() FROM tenants WHERE id = 'xxx';
```

### Issue: Grace period not working
**Fix**: Verify subscription status is ACTIVE
```sql
UPDATE subscriptions SET status = 'ACTIVE' WHERE tenant_id = 'xxx';
```

## Quick Checklist

Integration checklist for new order pages:

- [ ] Import `OrderSubscriptionWarning`
- [ ] Add component before form
- [ ] Handle `SUBSCRIPTION_EXPIRED` error
- [ ] Display `subscriptionWarning`
- [ ] Test with expired trial
- [ ] Test with grace period
- [ ] Test with active subscription

## One-Liner Examples

```tsx
// Add warning
<OrderSubscriptionWarning tenantId={tenantId} />

// Handle error
if (data.code === "SUBSCRIPTION_EXPIRED") router.push("/dashboard/payments")

// Show warning
if (data.subscriptionWarning) toast.warning(data.subscriptionWarning)

// Check status
const status = await fetch(`/api/tenant/subscription/status?tenantId=${id}`).then(r => r.json())
```

---

**Need Help?** Check full docs: `docs/SUBSCRIPTION_VALIDATION.md`
