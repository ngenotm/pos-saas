# Tenant Payment Management - Feature Documentation

## Overview
Complete payment management system for tracking subscription payments with detailed transaction history, payment analytics, and invoice management.

## Features Implemented

### 1. **Payment History API** ✅
**Endpoint:** `GET /api/tenant/payments?tenantId={id}`

Features:
- Lists all payments for a specific tenant
- Includes payment details (amount, status, method, dates)
- Access control (only tenant owner can view)
- Sorted by creation date (newest first)

Response:
```json
{
  "success": true,
  "tenant": {
    "id": "clx...",
    "name": "My Store"
  },
  "payments": [
    {
      "id": "...",
      "orderId": "SUB-clx...-123456",
      "amount": 299000,
      "currency": "IDR",
      "status": "SUCCESS",
      "paymentMethod": "MIDTRANS",
      "paymentType": "credit_card",
      "vaNumber": null,
      "transactionId": "snap-token-123",
      "metadata": {"plan": "PROFESSIONAL", "billingCycle": "MONTHLY"},
      "paidAt": "2025-11-28T...",
      "createdAt": "2025-11-28T..."
    }
  ],
  "total": 5
}
```

### 2. **Payment Details API** ✅
**Endpoint:** `GET /api/tenant/payments/[id]`

Features:
- Get detailed information for a specific payment
- Includes tenant and customer information
- Full transaction metadata
- Access control validation

Response:
```json
{
  "success": true,
  "payment": {
    "id": "...",
    "orderId": "SUB-...",
    "amount": 299000,
    "currency": "IDR",
    "status": "SUCCESS",
    "paymentMethod": "MIDTRANS",
    "paymentType": "credit_card",
    "paidAt": "2025-11-28T...",
    "metadata": {...}
  },
  "tenant": {
    "id": "...",
    "name": "My Store",
    "slug": "my-store"
  },
  "customer": {
    "name": "John Doe",
    "email": "john@example.com"
  }
}
```

### 3. **Payment History Page** ✅
**Location:** `/dashboard/payments`

Features:
- **Summary Cards**:
  - Total number of payments
  - Successful payment count
  - Total amount paid (successful only)

- **Transaction Table**:
  - Order ID with monospace font
  - Plan badge (STARTER, PROFESSIONAL, ENTERPRISE)
  - Billing cycle
  - Amount in IDR format (Rp 299,000)
  - Payment method with type details
  - Virtual Account number (if applicable)
  - Status badges (color-coded)
  - Creation date and paid date
  - Indonesian date/time formatting

- **Status Badges**:
  - ✅ SUCCESS (green)
  - ⏳ PENDING (gray)
  - 🔄 PROCESSING (gray)
  - ❌ FAILED (red)
  - ⌛ EXPIRED (outline)
  - 🚫 CANCELLED (outline)

- **Empty State**:
  - Friendly message
  - Direct link to subscription plans

### 4. **Navigation Integration** ✅
- Added "Payments" to sidebar navigation
- Added "Payment History" button in Subscription page
- Easy access from multiple entry points

## User Interface

### Payment History Layout

```
┌─────────────────────────────────────────────────────────────┐
│ Payment History                          [Refresh Button]  │
│ View all subscription payments and transactions            │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│ ┌─────────────┐  ┌─────────────┐  ┌─────────────┐         │
│ │Total        │  │Successful   │  │Total Amount │         │
│ │Payments     │  │Payments     │  │             │         │
│ │    10       │  │     8       │  │ Rp 2,392,000│         │
│ └─────────────┘  └─────────────┘  └─────────────┘         │
│                                                              │
├─────────────────────────────────────────────────────────────┤
│ Transaction History                                         │
│                                                              │
│ Order ID  │Plan │Billing│Amount    │Method│Status│Date     │
│───────────┼─────┼───────┼──────────┼──────┼──────┼─────────│
│SUB-...123 │PRO  │MONTHLY│Rp 299,000│CARD  │✅    │Nov 28   │
│SUB-...456 │START│YEARLY │Rp 990,000│VA    │⏳    │Nov 27   │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

## Payment Statuses

| Status | Description | Badge Color | Next Action |
|--------|-------------|-------------|-------------|
| **PENDING** | Payment initiated, awaiting completion | Gray | Wait or complete payment |
| **PROCESSING** | Payment being processed by gateway | Gray | Wait for confirmation |
| **SUCCESS** | Payment completed successfully | Green | Active subscription |
| **FAILED** | Payment failed or declined | Red | Retry payment |
| **EXPIRED** | Payment link expired | Outline | Create new payment |
| **CANCELLED** | Payment cancelled by user | Outline | Create new payment |

## Data Displayed

### Payment Information:
- **Order ID**: Unique transaction identifier (e.g., `SUB-clx123-1732780800000`)
- **Plan**: Subscription plan (STARTER, PROFESSIONAL, ENTERPRISE)
- **Billing Cycle**: MONTHLY or YEARLY
- **Amount**: Payment amount in IDR (whole numbers)
- **Payment Method**: MIDTRANS (primary), others
- **Payment Type**: credit_card, bank_transfer, gopay, etc.
- **VA Number**: Virtual Account number (for bank transfers)
- **Transaction ID**: Midtrans Snap token or reference

### Dates:
- **Created At**: When payment was initiated
- **Paid At**: When payment was successfully completed
- **Expired At**: When payment link expires (for pending payments)

### Metadata:
- Plan selected
- Billing cycle chosen
- User ID who initiated
- Additional context data

## Integration with Subscription

### Subscription Page Updates:
- Added **"Payment History"** button in header
- Direct navigation to payment history
- Seamless user experience

### Flow:
```
Subscription Page → Select Plan → Pay with Midtrans → Payment Created
                                                          ↓
                                            Payment Recorded in Database
                                                          ↓
                                            Webhook Updates Status
                                                          ↓
                                View in Payment History ✅
```

## Currency Formatting

### Indonesian Rupiah (IDR):
```typescript
// Amount: 299000
formatAmount(299000) // Output: "Rp 299.000"

// Uses Indonesian locale
new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
}).format(amount)
```

### Date Formatting:
```typescript
// Indonesian date format
new Date().toLocaleString('id-ID', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})
// Output: "28 Nov 2025, 08:30"
```

## Security

### Access Control:
- ✅ Authenticated users only
- ✅ Tenant owner verification
- ✅ Payment ID validation
- ✅ Session verification

### Data Protection:
- Sensitive payment data redacted
- Only necessary information exposed
- No credit card details stored
- Midtrans handles PCI compliance

## Database Schema

### Payment Model:
```prisma
model Payment {
  id                String        @id @default(cuid())
  orderId           String        @unique
  tenantId          String
  amount            Decimal       @db.Decimal(10, 2)
  currency          String        @default("IDR")
  status            PaymentStatus @default(PENDING)
  
  paymentMethod     String
  transactionId     String?
  referenceNumber   String?
  paymentType       String?
  vaNumber          String?
  
  metadata          Json?
  
  paidAt            DateTime?
  expiredAt         DateTime?
  createdAt         DateTime      @default(now())
  updatedAt         DateTime      @updatedAt
  
  tenant            Tenant        @relation(...)
}
```

## API Endpoints Summary

| Endpoint | Method | Purpose | Auth |
|----------|--------|---------|------|
| `/api/tenant/payments` | GET | List all payments | Required |
| `/api/tenant/payments/[id]` | GET | Get payment details | Required |

## Usage Examples

### Fetch Payment History:
```typescript
const response = await fetch(`/api/tenant/payments?tenantId=${tenantId}`)
const data = await response.json()
// data.payments contains array of all payments
```

### Get Payment Details:
```typescript
const response = await fetch(`/api/tenant/payments/${paymentId}`)
const data = await response.json()
// data.payment contains full payment details
```

### Navigate to Payment History:
```typescript
import { useRouter } from 'next/navigation'

const router = useRouter()
router.push('/dashboard/payments')
```

## Analytics Insights

The payment page shows:
1. **Total transaction volume** (all payments)
2. **Success rate** (successful vs total)
3. **Revenue generated** (successful payments only)

### Calculation Examples:
```typescript
// Total Payments
const totalPayments = payments.length

// Successful Payments
const successfulPayments = payments.filter(p => p.status === 'SUCCESS').length

// Total Revenue
const totalRevenue = payments
  .filter(p => p.status === 'SUCCESS')
  .reduce((sum, p) => sum + p.amount, 0)

// Success Rate
const successRate = (successfulPayments / totalPayments) * 100
```

## Future Enhancements

Potential additions:
- [ ] Export payments to CSV/PDF
- [ ] Generate invoices automatically
- [ ] Email receipts on successful payment
- [ ] Payment analytics dashboard
- [ ] Refund management
- [ ] Recurring payment automation
- [ ] Payment method preferences
- [ ] Multi-currency support
- [ ] Payment reminders for pending payments
- [ ] Detailed payment timeline/activity log

## Testing

### Test Scenarios:

1. **View Empty Payment History**:
   - New tenant with no payments
   - Should show empty state with CTA

2. **View Payment List**:
   - Create test payments
   - Verify all displayed correctly
   - Check formatting (amount, dates)

3. **Filter by Status**:
   - Mix of SUCCESS, PENDING, FAILED
   - Verify badge colors match status

4. **Navigation**:
   - Click "Payments" in sidebar
   - Click "Payment History" from subscription page
   - Both should navigate correctly

5. **Refresh**:
   - Make new payment
   - Click Refresh button
   - Verify new payment appears

## Files Created/Modified

### New Files:
1. `app/api/tenant/payments/route.ts` - Payment list API
2. `app/api/tenant/payments/[id]/route.ts` - Payment details API
3. `app/dashboard/payments/page.tsx` - Payment history UI
4. `docs/PAYMENT_MANAGEMENT.md` - This documentation

### Modified Files:
1. `components/app-sidebar.tsx` - Added Payments nav item
2. `app/dashboard/subscription/page.tsx` - Added Payment History button

## Summary

✅ **Complete payment management system**  
✅ **Detailed transaction history**  
✅ **Payment analytics and insights**  
✅ **Indonesian Rupiah formatting**  
✅ **Status tracking and badges**  
✅ **Secure access control**  
✅ **Easy navigation integration**  

The payment management feature is fully functional and ready to use! 🎉
