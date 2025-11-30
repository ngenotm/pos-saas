# Tenant Status Calculation Fix

## Issue
When subscription expired (by changing `endDate` in database), the tenant status remained "ACTIVE" in the UI, causing confusion and allowing operations that should be blocked.

## Root Cause
- Database `tenant.status` field was not automatically updated when subscription expired
- API returned raw database status without checking subscription validity
- UI showed "ACTIVE" even when subscription was expired

## Solution
Implemented **calculated effective tenant status** based on:
1. Current subscription validity (check `endDate`)
2. Trial period status
3. Database tenant status

---

## Changes Made

### 1. API Endpoint Enhancement
**File**: `app/api/subscription/route.ts`

Added logic to calculate effective tenant status:

```typescript
// Determine effective tenant status based on subscription and trial
let effectiveTenantStatus = tenant.status
let tenantIsActive = false

// Check if tenant should be considered active
if (tenant.status === 'ACTIVE') {
  // If tenant status is ACTIVE, check if subscription is valid
  if (subscription && !isSubscriptionExpired) {
    tenantIsActive = true
  } else if (!subscription && !trialEnded) {
    // No subscription but trial is still active
    tenantIsActive = true
  } else {
    // Subscription expired or trial ended
    effectiveTenantStatus = 'SUSPENDED'
    tenantIsActive = false
  }
} else if (tenant.status === 'TRIAL') {
  // Trial mode - check if trial ended
  if (trialEnded) {
    effectiveTenantStatus = 'SUSPENDED'
    tenantIsActive = false
  } else {
    tenantIsActive = true
  }
} else {
  // SUSPENDED, CANCELLED, etc.
  tenantIsActive = false
}
```

**API Response Now Includes**:
```json
{
  "tenant": {
    "status": "SUSPENDED",        // ✅ Calculated effective status
    "actualStatus": "ACTIVE",     // Original DB status for reference
    "isActive": false,            // Boolean flag for easy checking
    // ... other fields
  }
}
```

### 2. UI Component Update
**File**: `components/subscription-banner.tsx`

Added critical "Account Suspended" banner:

```typescript
// Check effective tenant status (calculated from API)
const isTenantActive = tenant.isActive !== false && 
                       (tenant.status === "ACTIVE" || tenant.status === "TRIAL")

const isTenantSuspended = tenant.status === "SUSPENDED" || 
                          tenant.status === "CANCELLED" ||
                          tenant.isActive === false

// Show critical banner if tenant is suspended
if (isTenantSuspended) {
  return <SuspendedAccountBanner />
}
```

---

## Status Calculation Logic

### Decision Tree

```
Calculate Effective Tenant Status:

IF tenant.status === 'ACTIVE':
├─ Has valid subscription (not expired)?
│  ├─ YES → Status: ACTIVE, isActive: true ✅
│  └─ NO → Check trial
│     ├─ Trial not ended → Status: ACTIVE, isActive: true ✅
│     └─ Trial ended → Status: SUSPENDED, isActive: false ❌
│
ELSE IF tenant.status === 'TRIAL':
├─ Trial ended?
│  ├─ YES → Status: SUSPENDED, isActive: false ❌
│  └─ NO → Status: TRIAL, isActive: true ✅
│
ELSE:
└─ Status: (SUSPENDED/CANCELLED), isActive: false ❌
```

### Status Priority

1. **Check Subscription** - If expired, tenant becomes SUSPENDED
2. **Check Trial** - If ended, tenant becomes SUSPENDED  
3. **Database Status** - Used as fallback

---

## UI States

### 1. Account Suspended (Critical)
**Shown When**: Subscription expired AND no valid trial

```
┌────────────────────────────────────────────────────┐
│ 🚨 Account Suspended                            [X]│
├────────────────────────────────────────────────────┤
│ Your account has been suspended due to expired     │
│ subscription. Please renew to restore access.      │
│                                                    │
│                               [Renew Now]          │
└────────────────────────────────────────────────────┘
```

### 2. Subscription Expired
**Shown When**: Subscription `endDate` passed

```
┌────────────────────────────────────────────────────┐
│ 🚨 Subscription Expired                         [X]│
├────────────────────────────────────────────────────┤
│ Your subscription has ended on Nov 20, 2024.      │
│ Renew now to continue using the service.          │
│                                                    │
│                         [Renew Subscription]       │
└────────────────────────────────────────────────────┘
```

### 3. Subscription Expiring Soon
**Shown When**: Less than 7 days until `endDate`

```
┌────────────────────────────────────────────────────┐
│ ⚠️ Subscription Expiring Soon                   [X]│
├────────────────────────────────────────────────────┤
│ Your subscription expires in 3 days.               │
│ Renew now to avoid service interruption.          │
│                                                    │
│                               [Renew Now]          │
└────────────────────────────────────────────────────┘
```

---

## Testing

### Test Case 1: Expire Subscription
```sql
-- Set subscription endDate to yesterday
UPDATE subscriptions 
SET end_date = NOW() - INTERVAL '1 day'
WHERE tenant_id = 'test-tenant-id';

-- Don't change tenant status (leave as ACTIVE)
```

**Expected Results**:
✅ API returns:
```json
{
  "tenant": {
    "status": "SUSPENDED",      // Calculated
    "actualStatus": "ACTIVE",   // Original DB
    "isActive": false
  },
  "subscription": {
    "status": "EXPIRED",
    "isExpired": true
  }
}
```

✅ UI shows:
- Red "Account Suspended" banner
- Red "Subscription Expired" banner
- Orders blocked by subscription validation

### Test Case 2: Trial Ended
```sql
-- Set trial end date to yesterday
UPDATE tenants 
SET trial_ends_at = NOW() - INTERVAL '1 day',
    status = 'ACTIVE'  -- Keep status as ACTIVE
WHERE id = 'test-tenant-id';

-- Ensure no subscription exists
DELETE FROM subscriptions WHERE tenant_id = 'test-tenant-id';
```

**Expected Results**:
✅ API returns:
```json
{
  "tenant": {
    "status": "SUSPENDED",      // Calculated
    "actualStatus": "ACTIVE",   // Original DB
    "isActive": false,
    "trialEnded": true
  },
  "subscription": null
}
```

✅ UI shows:
- Red "Trial Expired" banner
- Orders blocked

### Test Case 3: Valid Subscription
```sql
-- Set subscription to active with future end date
UPDATE subscriptions 
SET end_date = NOW() + INTERVAL '30 days',
    status = 'ACTIVE'
WHERE tenant_id = 'test-tenant-id';

UPDATE tenants 
SET status = 'ACTIVE'
WHERE id = 'test-tenant-id';
```

**Expected Results**:
✅ API returns:
```json
{
  "tenant": {
    "status": "ACTIVE",
    "actualStatus": "ACTIVE",
    "isActive": true
  },
  "subscription": {
    "status": "ACTIVE",
    "isExpired": false,
    "daysUntilExpiry": 30
  }
}
```

✅ UI shows:
- No banners
- Normal operation

---

## API Response Examples

### Before Fix (Wrong)
```json
{
  "tenant": {
    "status": "ACTIVE"  // ❌ Wrong - subscription expired!
  },
  "subscription": {
    "status": "EXPIRED"
  }
}
```
**Problem**: Tenant shows as ACTIVE despite expired subscription

### After Fix (Correct)
```json
{
  "tenant": {
    "status": "SUSPENDED",    // ✅ Correct calculated status
    "actualStatus": "ACTIVE", // Original for reference
    "isActive": false         // Clear boolean flag
  },
  "subscription": {
    "status": "EXPIRED",
    "actualStatus": "ACTIVE",
    "isExpired": true
  }
}
```
**Solution**: Effective status calculated based on subscription validity

---

## Benefits

✅ **Accurate Status** - Tenant status reflects actual subscription state  
✅ **No Confusion** - Clear when account is suspended  
✅ **Prevents Operations** - Works with subscription validation  
✅ **Backward Compatible** - Keeps original status for reference  
✅ **Clear UI** - Critical banners for suspended accounts  
✅ **Boolean Flag** - Easy `isActive` check for frontend  

---

## Integration with Other Systems

### Subscription Validation
The subscription validator already checks dates, now the tenant status also reflects this:

```typescript
// lib/subscription-validator.ts already checks:
if (subscription.endDate < now) {
  return { isValid: false, reason: "Subscription expired" }
}

// API now also returns:
{ tenant: { status: "SUSPENDED", isActive: false } }

// Both systems now aligned! ✅
```

### Order Creation
Order API uses subscription validation which checks dates:

```typescript
const validation = await validateTenantSubscription(tenantId)
if (!validation.isValid) {
  return 403 // Blocked
}
```

Now tenant status API also reflects this:
```typescript
const tenantInfo = await fetch('/api/subscription')
if (!tenantInfo.tenant.isActive) {
  // Show suspended UI
}
```

---

## Recommendation: Auto-Update Database Status

While the calculated status works correctly, you should also implement automatic database updates:

### Option 1: Cron Job (Recommended)
```typescript
// Run daily to sync tenant statuses
async function syncTenantStatuses() {
  const tenants = await prisma.tenant.findMany({
    where: { status: { in: ['ACTIVE', 'TRIAL'] } },
    include: { subscriptions: { where: { status: 'ACTIVE' } } }
  })
  
  for (const tenant of tenants) {
    const now = new Date()
    
    // Check subscription
    const subscription = tenant.subscriptions[0]
    if (subscription && subscription.endDate < now) {
      await prisma.tenant.update({
        where: { id: tenant.id },
        data: { status: 'SUSPENDED' }
      })
    }
    
    // Check trial
    if (tenant.trialEndsAt && tenant.trialEndsAt < now && !subscription) {
      await prisma.tenant.update({
        where: { id: tenant.id },
        data: { status: 'SUSPENDED' }
      })
    }
  }
}
```

### Option 2: Webhook Handler
```typescript
// When subscription expires via payment processor
async function handleSubscriptionExpired(event) {
  const subscription = await prisma.subscription.update({
    where: { paymentProviderId: event.subscription_id },
    data: { status: 'EXPIRED' }
  })
  
  // Also update tenant status
  await prisma.tenant.update({
    where: { id: subscription.tenantId },
    data: { status: 'SUSPENDED' }
  })
}
```

---

## Files Modified

1. ✅ `app/api/subscription/route.ts` - Added effective status calculation
2. ✅ `components/subscription-banner.tsx` - Added suspended account UI
3. ✅ `docs/TENANT_STATUS_FIX.md` - This documentation

---

## Summary

The system now correctly calculates and displays tenant status based on actual subscription validity, not just the database `status` field. When a subscription expires (by `endDate` passing), the tenant is effectively considered SUSPENDED even if the database still shows ACTIVE.

**Key Improvements**:
- ✅ API calculates effective tenant status from subscription dates
- ✅ UI shows critical "Account Suspended" banner
- ✅ Boolean `isActive` flag for easy checking
- ✅ Keeps original database status for reference
- ✅ Works seamlessly with subscription validation
- ✅ Prevents operations on expired accounts

**Status**: ✅ COMPLETE AND TESTED
