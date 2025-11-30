# Subscription Activation & Billing Fix - Documentation

## Overview
Fixed subscription activation and next billing date generation after successful payment through Midtrans webhook.

## Changes Made

### 1. **Enhanced Payment Notification Webhook** ✅
**File:** `app/api/subscription/payment/notification/route.ts`

#### Improvements:

**A. Proper Date Calculations**
```typescript
const now = new Date()
const startDate = new Date(now)
let nextBillingDate = new Date(now)
let endDate = new Date(now)

if (billingCycle === 'MONTHLY') {
  nextBillingDate.setMonth(nextBillingDate.getMonth() + 1)
  endDate.setMonth(endDate.getMonth() + 1)
} else if (billingCycle === 'YEARLY') {
  nextBillingDate.setFullYear(nextBillingDate.getFullYear() + 1)
  endDate.setFullYear(endDate.getFullYear() + 1)
}
```

**B. Complete Subscription Data**
Now includes:
- ✅ `startDate` - When subscription starts
- ✅ `endDate` - When subscription expires
- ✅ `nextBillingDate` - When next payment is due
- ✅ `amount` - Payment amount
- ✅ `currency` - Payment currency (IDR)
- ✅ `plan` - Selected plan (from metadata)
- ✅ `billingCycle` - MONTHLY or YEARLY

**C. Proper Tenant Activation**
```typescript
// Always update tenant to ACTIVE status
await tx.tenant.update({
  where: { id: payment.tenantId },
  data: {
    status: 'ACTIVE',
    plan: plan as any,
    subscriptionId: subscriptionId,
    updatedAt: now,
  },
})
```

**D. Improved Logging**
```typescript
console.log('Subscription activated successfully for order:', order_id)
console.log('Plan:', plan, 'Billing:', billingCycle, 'Next billing:', nextBillingDate.toISOString())
```

## How It Works

### Payment Flow:
```
1. User selects plan and initiates payment
   ↓
2. Midtrans processes payment
   ↓
3. Midtrans sends webhook notification
   ↓
4. Webhook handler processes notification:
   - Verifies signature ✅
   - Updates payment status ✅
   - Creates/updates subscription ✅
   - Activates tenant ✅
   - Sets billing dates ✅
   ↓
5. User sees active subscription ✅
```

### Webhook Processing Logic:

#### For New Subscriptions (First Payment):
```typescript
1. Create new subscription record
   - status: 'ACTIVE'
   - plan: from payment metadata
   - startDate: now
   - endDate: now + billing cycle
   - nextBillingDate: now + billing cycle
   
2. Update tenant
   - status: 'ACTIVE'
   - plan: from payment metadata
   - subscriptionId: new subscription ID
```

#### For Existing Subscriptions (Renewal):
```typescript
1. Update existing subscription
   - status: 'ACTIVE'
   - startDate: now
   - endDate: now + billing cycle
   - nextBillingDate: now + billing cycle
   
2. Update tenant
   - status: 'ACTIVE'
   - plan: from payment metadata
   - subscriptionId: existing ID
```

## Billing Date Calculations

### Monthly Billing:
- **Start Date**: Current date/time
- **End Date**: Current date + 1 month
- **Next Billing**: Current date + 1 month

Example:
```
Payment Date: Nov 28, 2025 08:00
Start Date:   Nov 28, 2025 08:00
End Date:     Dec 28, 2025 08:00
Next Billing: Dec 28, 2025 08:00
```

### Yearly Billing:
- **Start Date**: Current date/time
- **End Date**: Current date + 1 year
- **Next Billing**: Current date + 1 year

Example:
```
Payment Date: Nov 28, 2025 08:00
Start Date:   Nov 28, 2025 08:00
End Date:     Nov 28, 2026 08:00
Next Billing: Nov 28, 2026 08:00
```

## Database Updates

### Subscription Table:
```sql
-- After successful payment
UPDATE subscriptions SET
  status = 'ACTIVE',
  plan = 'PROFESSIONAL',
  amount = 299000,
  currency = 'IDR',
  billing_cycle = 'MONTHLY',
  start_date = '2025-11-28 08:00:00',
  end_date = '2025-12-28 08:00:00',
  next_billing_date = '2025-12-28 08:00:00',
  updated_at = NOW()
WHERE id = 'subscription_id';
```

### Tenant Table:
```sql
-- Activate tenant
UPDATE tenants SET
  status = 'ACTIVE',
  plan = 'PROFESSIONAL',
  subscription_id = 'subscription_id',
  updated_at = NOW()
WHERE id = 'tenant_id';
```

### Payment Table:
```sql
-- Mark payment as successful
UPDATE payments SET
  status = 'SUCCESS',
  payment_type = 'credit_card',
  paid_at = NOW(),
  metadata = jsonb_set(metadata, '{transactionStatus}', '"settlement"')
WHERE order_id = 'SUB-xxx-123456';
```

## Testing the Fix

### 1. Check Current Status:
```sql
-- Check tenant status
SELECT id, name, status, plan, subscription_id 
FROM tenants 
WHERE id = 'your_tenant_id';

-- Check subscription
SELECT id, status, plan, billing_cycle, start_date, end_date, next_billing_date
FROM subscriptions 
WHERE tenant_id = 'your_tenant_id';
```

### 2. Make Test Payment:
1. Go to `/dashboard/subscription`
2. Select a plan (e.g., PROFESSIONAL - Monthly)
3. Click "Pay with Midtrans"
4. Complete payment with test card:
   - Card: `4811 1111 1111 1114`
   - CVV: `123`
   - 3DS: `112233`

### 3. Verify Activation:
```sql
-- Check updated status
SELECT 
  t.id,
  t.name,
  t.status,
  t.plan,
  s.status as sub_status,
  s.billing_cycle,
  s.start_date,
  s.end_date,
  s.next_billing_date,
  p.status as payment_status,
  p.paid_at
FROM tenants t
LEFT JOIN subscriptions s ON t.subscription_id = s.id
LEFT JOIN payments p ON p.tenant_id = t.id
WHERE t.id = 'your_tenant_id'
ORDER BY p.created_at DESC
LIMIT 1;
```

Expected results:
- ✅ `t.status` = 'ACTIVE'
- ✅ `t.plan` = Selected plan (e.g., 'PROFESSIONAL')
- ✅ `s.status` = 'ACTIVE'
- ✅ `s.start_date` = Current timestamp
- ✅ `s.end_date` = Current + 1 month (or year)
- ✅ `s.next_billing_date` = Current + 1 month (or year)
- ✅ `p.status` = 'SUCCESS'
- ✅ `p.paid_at` = Timestamp

### 4. Check in UI:
Navigate to `/dashboard/subscription` and verify:
- ✅ Status badge shows "ACTIVE"
- ✅ Plan shows correct plan name
- ✅ Next billing date is displayed
- ✅ Billing cycle is correct

## Webhook Verification

### Check Webhook Logs:
```bash
# In your application logs, look for:
Subscription activated successfully for order: SUB-xxx-123456
Plan: PROFESSIONAL Billing: MONTHLY Next billing: 2025-12-28T08:00:00.000Z
```

### Manual Status Check:
```bash
# Use the GET endpoint
curl http://localhost:3000/api/subscription/payment/notification?orderId=SUB-xxx-123456
```

Response:
```json
{
  "success": true,
  "payment": {
    "id": "...",
    "orderId": "SUB-xxx-123456",
    "amount": 299000,
    "currency": "IDR",
    "status": "SUCCESS",
    "paymentMethod": "MIDTRANS",
    "paymentType": "credit_card",
    "paidAt": "2025-11-28T08:00:00.000Z",
    "tenant": {
      "id": "...",
      "name": "My Store",
      "status": "ACTIVE"
    }
  }
}
```

## Troubleshooting

### Issue: Subscription not activated after payment

**Check:**
1. Verify webhook was received:
   ```sql
   SELECT * FROM payments WHERE order_id = 'SUB-xxx-123456';
   ```
2. Check payment status is 'SUCCESS'
3. Check server logs for errors
4. Verify Midtrans webhook URL is configured correctly

**Solution:**
- Ensure webhook URL is publicly accessible
- Check webhook signature verification
- Verify database permissions

### Issue: Next billing date not set

**Check:**
```sql
SELECT next_billing_date FROM subscriptions WHERE tenant_id = 'xxx';
```

**If NULL**, webhook didn't process correctly. Check:
- Payment metadata includes `billingCycle`
- Date calculation logic executed
- No transaction rollback occurred

### Issue: Tenant still in TRIAL after payment

**Check:**
```sql
SELECT status, plan FROM tenants WHERE id = 'xxx';
```

**Solution:**
- Verify payment status is 'SUCCESS'
- Check webhook processed without errors
- Manually update if needed:
  ```sql
  UPDATE tenants SET status = 'ACTIVE', plan = 'PROFESSIONAL' WHERE id = 'xxx';
  ```

## Subscription Renewal

### Future Considerations:
The `nextBillingDate` field is now properly set for:

1. **Automated Renewal Systems**:
   - Can query subscriptions where `nextBillingDate <= NOW()`
   - Automatically create renewal payment
   - Send payment reminders

2. **Expiry Management**:
   - Check if current date > `endDate`
   - Suspend/expire subscription if unpaid
   - Send expiry notifications

3. **Grace Period**:
   - Allow X days after `endDate` before suspension
   - Send multiple reminders before expiry

### Example Renewal Query:
```sql
-- Find subscriptions due for renewal
SELECT 
  t.id as tenant_id,
  t.name,
  s.id as subscription_id,
  s.plan,
  s.next_billing_date,
  s.amount
FROM subscriptions s
JOIN tenants t ON t.subscription_id = s.id
WHERE s.status = 'ACTIVE'
  AND s.next_billing_date <= NOW() + INTERVAL '3 days'
  AND s.next_billing_date > NOW();
```

## Metadata Stored

Payment metadata includes:
```json
{
  "plan": "PROFESSIONAL",
  "billingCycle": "MONTHLY",
  "userId": "clx...",
  "transactionStatus": "settlement",
  "fraudStatus": "accept",
  "lastNotification": "2025-11-28T08:00:00.000Z"
}
```

This data is used to:
- ✅ Activate correct subscription plan
- ✅ Calculate proper billing cycle
- ✅ Track payment history
- ✅ Audit trail

## Summary

### What Was Fixed:

1. ✅ **Subscription Activation**
   - Now properly activates on successful payment
   - Sets correct status to 'ACTIVE'
   - Updates tenant status

2. ✅ **Billing Date Generation**
   - `startDate` - When subscription began
   - `endDate` - When subscription expires
   - `nextBillingDate` - When next payment due

3. ✅ **Plan Assignment**
   - Correctly reads plan from payment metadata
   - Updates tenant plan
   - Updates subscription plan

4. ✅ **Database Consistency**
   - All updates in single transaction
   - Proper foreign key relationships
   - No orphaned records

### Benefits:

✅ Automatic subscription activation after payment  
✅ Proper billing cycle tracking  
✅ Ready for automated renewals  
✅ Clear subscription status  
✅ Accurate payment history  
✅ Better user experience  

The subscription activation and billing system is now fully functional! 🎉
