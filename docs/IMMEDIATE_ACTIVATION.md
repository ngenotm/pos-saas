# Immediate Subscription Activation - Implementation Guide

## 🎯 Overview

This implementation provides **instant subscription activation** after successful payment, without waiting for Midtrans webhook callbacks. The system polls Midtrans API directly for real-time payment status and activates subscriptions within 1-3 seconds.

## ❌ Problem with Webhook-Only Approach

**Issues with waiting for webhooks:**

1. **Delayed Activation** ⏱️
   - Webhooks can take 30 seconds to several minutes
   - Network delays or failures
   - Poor user experience (users see "pending" status)

2. **Development Issues** 🔧
   - Webhooks don't work on localhost
   - Requires public URL for testing
   - Complex setup with ngrok/tunnels

3. **Reliability** 🚨
   - Webhooks can fail silently
   - No immediate feedback
   - User might refresh and see "trial" still

## ✅ New Solution: Immediate Activation

**How it works:**

```
User pays → Snap closes (success) → Poll Midtrans API → Activate → Show "Active!" (1-3 seconds)
```

**Benefits:**
- ⚡ **Instant**: Activation within 1-3 seconds
- ✅ **Reliable**: Direct API verification
- 🏠 **Works Everywhere**: Dev, staging, production
- 😊 **Better UX**: Immediate feedback
- 🔄 **Redundant**: Webhook still runs as backup

---

## 🏗️ Architecture

### Components Created

#### 1. **Payment Status Check API**
**File:** `app/api/subscription/payment/status/route.ts`

**Purpose:** Query Midtrans API for real-time transaction status

**Endpoint:** `GET /api/subscription/payment/status?orderId=SUB-xxx-123`

**Features:**
- Verifies user ownership
- Queries Midtrans API directly
- Returns real-time payment status
- Handles errors gracefully

**Response:**
```json
{
  "orderId": "SUB-tenant123-1732780800000",
  "transactionStatus": "settlement",
  "fraudStatus": "accept",
  "paymentType": "credit_card",
  "grossAmount": "299000",
  "transactionTime": "2025-11-28 08:00:00",
  "currency": "IDR"
}
```

**Transaction Statuses:**
- `settlement` - Payment successful (activate immediately)
- `capture` - Payment successful (activate immediately)
- `pending` - Still processing (poll again)
- `deny` - Payment rejected
- `cancel` - User cancelled
- `expire` - Payment expired

#### 2. **Subscription Activation API**
**File:** `app/api/subscription/activate/route.ts`

**Purpose:** Immediately activate subscription after verifying payment

**Endpoint:** `POST /api/subscription/activate`

**Request Body:**
```json
{
  "orderId": "SUB-tenant123-1732780800000"
}
```

**Features:**
- Verifies payment with Midtrans API first
- Checks user ownership
- Prevents duplicate activation (idempotent)
- Creates/updates subscription
- Activates tenant
- Calculates billing dates
- All in single transaction

**Response:**
```json
{
  "success": true,
  "message": "Subscription activated successfully",
  "subscription": {
    "id": "sub_xxx",
    "status": "ACTIVE",
    "plan": "PROFESSIONAL",
    "billingCycle": "MONTHLY",
    "nextBillingDate": "2025-12-28T08:00:00.000Z"
  },
  "activationMethod": "immediate"
}
```

**What it does:**
1. ✅ Verifies payment status with Midtrans
2. ✅ Updates payment record to SUCCESS
3. ✅ Calculates billing dates (start, end, next billing)
4. ✅ Creates or updates subscription
5. ✅ Activates tenant (status = ACTIVE)
6. ✅ Links subscription to tenant
7. ✅ Logs activation for audit

#### 3. **Frontend Polling Logic**
**File:** `app/dashboard/subscription/page.tsx`

**Function:** `checkPaymentStatusAndActivate(orderId: string)`

**Flow:**

```typescript
1. User completes payment in Snap popup
   ↓
2. Snap onSuccess callback fires
   ↓
3. checkPaymentStatusAndActivate(orderId)
   ↓
4. Query /api/subscription/payment/status
   ↓
5. If status = "settlement" or "capture":
   → Call /api/subscription/activate
   → Show "Activated!" message
   → Refresh subscription info
   ↓
6. If status = "pending":
   → Poll every 3 seconds (max 5 attempts)
   → Activate when confirmed
   ↓
7. If failed:
   → Show error message
   → User can check payments page
```

**Polling Strategy:**
- Check immediately after Snap closes
- If pending, poll every 3 seconds
- Maximum 5 attempts (15 seconds total)
- Stop on success or failure
- Show appropriate toast messages

---

## 🔄 Complete Flow Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                     USER ACTIONS                            │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
                    Select Plan & Click Pay
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│              CREATE PAYMENT (API)                           │
│  POST /api/subscription/payment/create                      │
│  - Generate orderId                                         │
│  - Create payment record (PENDING)                          │
│  - Get Midtrans Snap token                                  │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
                    Open Midtrans Snap Popup
                              │
                              ▼
                    User Completes Payment
                              │
                              ▼
                    Snap Closes (onSuccess)
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│         CHECK PAYMENT STATUS (Immediate)                    │
│  GET /api/subscription/payment/status?orderId=...           │
│  - Query Midtrans API directly                              │
│  - Get real-time status                                     │
└─────────────────────────────────────────────────────────────┘
                              │
                   ┌──────────┴──────────┐
                   ▼                     ▼
              settlement            pending
              or capture
                   │                     │
                   ▼                     ▼
┌──────────────────────────┐   ┌────────────────────┐
│  ACTIVATE IMMEDIATELY    │   │  POLL AGAIN        │
│  POST /api/subscription/ │   │  (every 3 seconds, │
│       activate           │   │   max 5 times)     │
│                          │   └────────────────────┘
│  - Verify with Midtrans  │            │
│  - Update payment        │            ▼
│  - Create subscription   │   Eventually success
│  - Activate tenant       │   or timeout
│  - Set billing dates     │            │
└──────────────────────────┘            │
                   │                    │
                   └────────┬───────────┘
                            ▼
                   Show "Activated!" (1-3s)
                            │
                            ▼
                   Refresh Subscription Data
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│            USER SEES ACTIVE STATUS                          │
│  - Badge: "ACTIVE"                                          │
│  - Plan: "PROFESSIONAL"                                     │
│  - Next billing: Dec 28, 2025                               │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│           WEBHOOK (Backup - runs in background)             │
│  POST /api/subscription/payment/notification                │
│  - Processes notification from Midtrans                     │
│  - Updates if not already activated                         │
│  - Provides audit trail                                     │
└─────────────────────────────────────────────────────────────┘
```

---

## 📝 Code Examples

### Frontend: Handle Payment Success

```typescript
// In subscription page
window.snap.pay(token, {
  onSuccess: async function(result: any) {
    console.log('✅ Payment success:', result)
    setShowPaymentDialog(false)
    
    // Immediately check and activate
    await checkPaymentStatusAndActivate(orderId)
  }
})
```

### Frontend: Poll and Activate

```typescript
const checkPaymentStatusAndActivate = async (orderId: string) => {
  // 1. Check status immediately
  const statusResponse = await fetch(
    `/api/subscription/payment/status?orderId=${orderId}`
  )
  const statusData = await statusResponse.json()
  
  // 2. If successful, activate immediately
  if (statusData.transactionStatus === "settlement") {
    const activateResponse = await fetch("/api/subscription/activate", {
      method: "POST",
      body: JSON.stringify({ orderId }),
    })
    
    if (activateResponse.ok) {
      toast.success("Subscription Activated!")
      await fetchSubscriptionInfo() // Refresh UI
    }
  }
  
  // 3. If pending, poll again
  else if (statusData.transactionStatus === "pending") {
    // Poll every 3 seconds, max 5 attempts
    const pollInterval = setInterval(async () => {
      // Check again and activate when ready
    }, 3000)
  }
}
```

### Backend: Verify and Activate

```typescript
// In /api/subscription/activate/route.ts
export async function POST(req: Request) {
  // 1. Verify with Midtrans first
  const midtransStatus = await coreApi.transaction.status(orderId)
  
  if (midtransStatus.transaction_status !== "settlement") {
    return NextResponse.json({ error: "Payment not successful" })
  }
  
  // 2. Activate in transaction
  await mainPrisma.$transaction(async (tx) => {
    // Update payment
    await tx.payment.update({
      where: { id: payment.id },
      data: { status: "SUCCESS", paidAt: new Date() }
    })
    
    // Create/update subscription
    const subscription = await tx.subscription.upsert({
      // ... subscription data
    })
    
    // Activate tenant
    await tx.tenant.update({
      where: { id: tenantId },
      data: { status: "ACTIVE", subscriptionId: subscription.id }
    })
  })
}
```

---

## 🧪 Testing Guide

### 1. **Test Immediate Activation (Happy Path)**

**Steps:**
```bash
1. npm run dev
2. Navigate to http://localhost:3000/dashboard/subscription
3. Click "Upgrade to Professional"
4. Select "Monthly" billing
5. Click "Pay with Midtrans"
6. Use test card: 4811 1111 1111 1114
7. Enter CVV: 123
8. Enter 3DS OTP: 112233
9. Click "Pay"
```

**Expected Results:**
- ✅ Snap popup closes
- ✅ Toast: "Payment Successful!"
- ✅ Toast: "Activating your subscription..."
- ✅ Toast: "Subscription Activated!" (within 2-3 seconds)
- ✅ Page refreshes automatically
- ✅ Badge shows "ACTIVE"
- ✅ Plan shows "PROFESSIONAL"
- ✅ Next billing date displayed

**Console Logs to Check:**
```
🔍 Checking payment status for: SUB-xxx-123
📊 Payment status: settlement
⚡ Activating subscription immediately...
✅ Subscription activated: {...}
```

### 2. **Test Pending → Success Flow**

Use a test card that simulates pending:
- Card: `4111 1111 1111 1111`

**Expected:**
- Shows "Processing Payment..." message
- Polls every 3 seconds
- Activates when Midtrans confirms

### 3. **Test Failed Payment**

Use denied card: `4011 1111 1111 1111`

**Expected:**
- Shows "Payment Failed" toast
- Subscription remains in previous state
- No activation occurs

### 4. **Test Webhook Backup**

**Scenario:** Frontend polling fails but webhook arrives

**Steps:**
1. Disable network after payment
2. Webhook still processes in background
3. Subscription activates via webhook

---

## 🔐 Security Features

### 1. **Double Verification**
```typescript
// Always verify with Midtrans before activating
const midtransStatus = await coreApi.transaction.status(orderId)

if (midtransStatus.transaction_status !== "settlement") {
  return { error: "Payment not confirmed" }
}
```

### 2. **Ownership Check**
```typescript
// Verify user owns this payment
if (payment.tenant.ownerId !== session.user.id) {
  return { error: "Unauthorized" }
}
```

### 3. **Idempotent Activation**
```typescript
// Check if already activated
if (payment.status === "SUCCESS") {
  return { message: "Already activated", alreadyActivated: true }
}
```

### 4. **Transaction Safety**
```typescript
// All database updates in single transaction
await mainPrisma.$transaction(async (tx) => {
  // Update payment, subscription, tenant
  // All or nothing
})
```

---

## 🐛 Troubleshooting

### Issue: "Payment system not ready"

**Cause:** Midtrans Snap script not loaded

**Solution:**
```typescript
// Check snapLoaded state
console.log("Snap loaded:", snapLoaded)
console.log("Window.snap:", window.snap)

// If false, check:
// 1. NEXT_PUBLIC_MIDTRANS_CLIENT_KEY in .env.local
// 2. NEXT_PUBLIC_MIDTRANS_SNAP_URL correct
// 3. Network connectivity
```

### Issue: "Failed to check payment status"

**Cause:** Midtrans API error or orderId not found

**Solution:**
```bash
# Check order exists
SELECT * FROM payments WHERE order_id = 'SUB-xxx-123';

# Check Midtrans dashboard
# https://dashboard.sandbox.midtrans.com

# Verify server key
echo $MIDTRANS_SERVER_KEY
```

### Issue: "Subscription not activating"

**Checklist:**
```bash
✅ Payment status is "SUCCESS" in database
✅ Midtrans status is "settlement"
✅ No errors in server logs
✅ Transaction completed without rollback
✅ Tenant status updated to "ACTIVE"
✅ Subscription record created/updated
```

**Manual activation:**
```sql
-- Check payment
SELECT * FROM payments WHERE order_id = 'SUB-xxx';

-- If payment SUCCESS but subscription not active
-- Call activation API manually
curl -X POST http://localhost:3000/api/subscription/activate \
  -H "Content-Type: application/json" \
  -d '{"orderId": "SUB-xxx"}'
```

### Issue: Polling never completes

**Cause:** Payment stuck in pending

**Solution:**
```typescript
// Increase max attempts
const maxAttempts = 10 // Instead of 5

// Or check Midtrans dashboard
// Transaction might need manual approval
```

---

## 📊 Monitoring

### Console Logs

**Payment Creation:**
```
Creating payment for tenant: tenant123
Order ID: SUB-tenant123-1732780800000
```

**Status Check:**
```
🔍 Checking payment status for: SUB-tenant123-1732780800000
📊 Payment status: settlement
```

**Activation:**
```
🔄 Attempting to activate subscription for order: SUB-xxx
Midtrans API status: settlement
📅 Billing dates calculated:
  Start: 2025-11-28T08:00:00.000Z
  End: 2025-12-28T08:00:00.000Z
  Next billing: 2025-12-28T08:00:00.000Z
✅ Subscription activated immediately for order: SUB-xxx
   Plan: PROFESSIONAL | Billing: MONTHLY
   Tenant ID: tenant123
```

### Database Queries

**Check activation status:**
```sql
SELECT 
  p.order_id,
  p.status as payment_status,
  p.paid_at,
  p.metadata->>'activatedVia' as activation_method,
  s.status as subscription_status,
  s.plan,
  s.next_billing_date,
  t.status as tenant_status
FROM payments p
JOIN tenants t ON p.tenant_id = t.id
LEFT JOIN subscriptions s ON s.tenant_id = t.id
WHERE p.order_id = 'SUB-xxx'
ORDER BY p.created_at DESC;
```

**Expected results after activation:**
```
order_id: SUB-tenant123-1732780800000
payment_status: SUCCESS
paid_at: 2025-11-28 08:00:00
activation_method: immediate_activation
subscription_status: ACTIVE
plan: PROFESSIONAL
next_billing_date: 2025-12-28 08:00:00
tenant_status: ACTIVE
```

---

## 🔄 Webhook vs Immediate Activation

### Comparison Table

| Feature | Webhook Only | Immediate Activation | Immediate + Webhook |
|---------|--------------|---------------------|---------------------|
| **Activation Time** | 30s - 5min | 1-3 seconds | 1-3 seconds |
| **Reliability** | Medium | High | Very High |
| **Works on localhost** | ❌ No | ✅ Yes | ✅ Yes |
| **User Experience** | 😐 Poor | 😊 Excellent | 😊 Excellent |
| **Backup Mechanism** | None | Webhook | Webhook |
| **Failure Recovery** | Manual | Automatic | Automatic |
| **Implementation** | Simple | Medium | Medium |

### When Each Method Activates

**Webhook Only:**
```
Payment → Wait → Webhook arrives (30s-5min) → Activate
User refreshes page multiple times waiting
```

**Immediate Only:**
```
Payment → Check API (1s) → Activate → Done
Fast but no backup if fails
```

**Immediate + Webhook (Our Solution):**
```
Payment → Check API (1s) → Activate → Done
          └─ Webhook arrives later (backup)
```

---

## ✅ Summary

### What We Built

1. ✅ **Payment Status API** (`/api/subscription/payment/status`)
   - Queries Midtrans directly
   - Returns real-time status
   - Secure ownership verification

2. ✅ **Activation API** (`/api/subscription/activate`)
   - Verifies payment with Midtrans
   - Activates subscription immediately
   - Idempotent (safe to call multiple times)

3. ✅ **Frontend Polling** (`checkPaymentStatusAndActivate`)
   - Checks status after Snap closes
   - Polls if pending
   - Shows immediate feedback

4. ✅ **Enhanced Webhook** (backup)
   - Still processes notifications
   - Handles edge cases
   - Provides audit trail

### Benefits Achieved

⚡ **Speed**: 1-3 second activation vs 30s-5min  
✅ **Reliability**: Direct API verification  
🏠 **Developer Friendly**: Works on localhost  
😊 **Better UX**: Immediate feedback  
🔄 **Redundant**: Webhook backup  
🔐 **Secure**: Double verification  
📊 **Transparent**: Detailed logging  

### Next Steps

1. **Test thoroughly** with all card types
2. **Monitor** activation logs
3. **Set up alerts** for failures
4. **Document** for team
5. **Consider** email notifications
6. **Add** retry mechanism for failed activations

---

## 📚 Related Documentation

- [SUBSCRIPTION_ACTIVATION_FIX.md](./SUBSCRIPTION_ACTIVATION_FIX.md) - Original webhook implementation
- [MIDTRANS_SETUP.md](./MIDTRANS_SETUP.md) - Midtrans configuration
- [PAYMENT_MANAGEMENT.md](./PAYMENT_MANAGEMENT.md) - Payment history feature

---

**Implementation Status:** ✅ Complete

**Last Updated:** November 28, 2025

**Version:** 2.0 (Immediate Activation)
