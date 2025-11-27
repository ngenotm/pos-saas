# Multiple Payments & Refunds Features

## 🎯 Overview
Successfully implemented a comprehensive payment management system that supports multiple payments per order, refunds, automatic status calculation, and payment history tracking.

---

## ✅ Implemented Features

### 1. **Multiple Payments Per Order**
- ✅ Orders can now accept multiple payment records
- ✅ Supports split payments (e.g., $50 cash + $30 card)
- ✅ Supports partial payments (pay now, pay later)
- ✅ Each payment has its own method, amount, and status

**Schema:**
```prisma
model Order {
  payments    Payment[]  // One-to-many relationship
}

model Payment {
  orderId         String
  amount          Decimal
  paymentMethod   PaymentMethod
  paymentStatus   PaymentStatus
  transactionId   String?
  reference       String?
  notes           String?
}
```

---

### 2. **Add Payment Button**
- ✅ "Add Payment" button in orders table (visible when payment not completed)
- ✅ Payment dialog with balance information
- ✅ Shows: Order Total, Total Paid, Balance Due
- ✅ Auto-fills remaining balance as default payment amount

**Location:** `/dashboard/orders` - Actions column

---

### 3. **Refund Support**
- ✅ Payment/Refund toggle in payment dialog
- ✅ Refunds stored as negative payment amounts
- ✅ Automatic balance calculation including refunds
- ✅ Visual distinction in payment history (red for refunds, green for payments)

**How it works:**
- User clicks "Record Payment" button
- Toggles to "Refund" mode
- Enters refund amount
- System creates payment with negative amount
- Order status auto-updates to REFUNDED if total paid ≤ 0

---

### 4. **Auto-Calculate Payment Status**
- ✅ Order `paymentStatus` automatically updates based on payments
- ✅ Logic:
  - **REFUNDED**: Total paid ≤ 0 (fully refunded)
  - **COMPLETED**: Total paid ≥ Order Total (fully paid)
  - **PENDING**: Total paid < Order Total (partially paid)

**API Endpoint:** `POST /api/tenant/orders/[id]/payments`
```typescript
// Auto-calculates and updates order.paymentStatus
if (newTotalPaid <= 0) {
  newOrderPaymentStatus = 'REFUNDED'
} else if (newTotalPaid >= orderTotal) {
  newOrderPaymentStatus = 'COMPLETED'
} else {
  newOrderPaymentStatus = 'PENDING'
}
```

---

### 5. **Payment History Timeline**
- ✅ Chronological display of all payments and refunds
- ✅ Visual distinction: Green cards for payments, Red cards for refunds
- ✅ Shows: Amount, Type (PAYMENT/REFUND), Method, Status, Date, Transaction ID
- ✅ Payment Summary section with:
  - Total Payments
  - Total Refunds
  - Net Amount
  - Balance Due

**Location:** Order Details Dialog → Payment History section

---

## 🔧 Technical Implementation

### API Endpoints

#### **POST /api/tenant/orders/[id]/payments**
Adds a new payment or refund to an existing order.

**Request:**
```json
{
  "tenantId": "string",
  "amount": 100.00,
  "paymentMethod": "CASH",
  "transactionId": "TXN123",
  "notes": "Partial payment",
  "isRefund": false
}
```

**Response:**
```json
{
  "payment": { /* Payment object */ },
  "order": { /* Updated order with all payments */ },
  "totalPaid": 150.00,
  "balance": -50.00,
  "isRefund": false
}
```

**Features:**
- ✅ Validates payment doesn't exceed remaining balance (for non-refunds)
- ✅ Creates payment record with positive or negative amount
- ✅ Auto-calculates order payment status
- ✅ Returns updated order with all payments
- ✅ Includes balance information

---

### Database Schema Updates

#### **Removed from Order:**
```prisma
// BEFORE (removed)
paymentMethod PaymentMethod?

// AFTER (kept for overall status)
paymentStatus PaymentStatus @default(PENDING)
```

#### **Payment Model:**
```prisma
model Payment {
  id              String        @id @default(cuid())
  orderId         String
  amount          Decimal       @db.Decimal(10, 2)  // Can be negative for refunds
  paymentMethod   PaymentMethod
  paymentStatus   PaymentStatus @default(COMPLETED)
  transactionId   String?
  reference       String?
  notes           String?
  createdAt       DateTime      @default(now())
  
  order           Order         @relation(...)
}
```

---

### UI Components

#### **Payment Dialog**
- Balance information card
- Payment/Refund toggle buttons
- Amount input (auto-filled with remaining balance)
- Payment method dropdown
- Transaction ID (optional)
- Notes field (optional)
- Dynamic submit button label

#### **Payment History Timeline**
- Card-based layout
- Color-coded (green/red)
- Large amount display with +/- indicator
- Badges for type, method, status
- Transaction details
- Summary totals section

---

## 📊 Use Cases

### 1. **Split Payment**
Customer wants to pay with multiple methods:
1. Order total: $100
2. First payment: $60 cash → Order status: PENDING
3. Second payment: $40 card → Order status: COMPLETED

### 2. **Partial Payment**
Customer pays in installments:
1. Order total: $500
2. Down payment: $200 → Order status: PENDING
3. Balance due: $300 (shown in UI)
4. Later: $300 payment → Order status: COMPLETED

### 3. **Refund**
Customer returns items:
1. Order total: $100, fully paid → Order status: COMPLETED
2. Refund: $30 → Order status: PENDING (balance: -$30)
3. Remaining balance: -$30 (customer credit)

### 4. **Full Refund**
Complete order cancellation:
1. Order total: $150, fully paid → Order status: COMPLETED
2. Full refund: $150 → Order status: REFUNDED
3. Net amount: $0

---

## 🎨 UI/UX Improvements

### Visual Indicators
- ✅ Green cards for payments
- ✅ Red cards for refunds
- ✅ Color-coded badges (PAYMENT/REFUND)
- ✅ Large amount display with +/- indicators
- ✅ Balance due highlighted (orange if positive, green if zero/negative)

### User Flow
1. View order → Click "Add Payment" button
2. See balance information at top
3. Toggle between Payment/Refund
4. Enter amount (pre-filled with balance)
5. Select method, add optional details
6. Submit → Toast with success message showing new balance
7. Order status auto-updates
8. Payment history shows new entry

---

## 🔒 Validation & Safety

### Payment Validation
- ✅ Amount must be positive number
- ✅ Payment method required
- ✅ Non-refund payments cannot exceed remaining balance
- ✅ Tenant ID and order ID verified

### Status Integrity
- ✅ Order status automatically calculated from payments
- ✅ Cannot manually override calculated status
- ✅ Refunds properly tracked with negative amounts
- ✅ Balance calculations always accurate

---

## 🚀 Future Enhancements

### Potential Additions
1. **Payment Receipts**: Generate PDF receipts for each payment
2. **Payment Links**: Send payment links for partial payments
3. **Recurring Payments**: Schedule automatic payments
4. **Payment Plans**: Create payment schedules
5. **Payment Gateway Integration**: Stripe, PayPal, etc.
6. **Batch Refunds**: Refund multiple orders at once
7. **Payment Reports**: Analytics on payment methods, timing, etc.
8. **Customer Credit**: Track negative balances as customer credits

---

## 📝 Testing Checklist

### Test Scenarios
- [ ] Create order with single payment → Verify status COMPLETED
- [ ] Create order without payment → Verify status PENDING
- [ ] Add payment to pending order → Verify balance updates
- [ ] Add partial payment → Verify status remains PENDING
- [ ] Complete partial payment → Verify status becomes COMPLETED
- [ ] Add refund to completed order → Verify negative amount stored
- [ ] Add full refund → Verify status becomes REFUNDED
- [ ] View payment history → Verify timeline shows all payments/refunds
- [ ] Verify payment summary calculations (totals, net, balance)
- [ ] Try to overpay → Verify error message with remaining balance
- [ ] Add payment with transaction ID → Verify it appears in history
- [ ] Test with multiple payment methods → Verify all methods shown
- [ ] Test refund with notes → Verify notes stored

---

## 📦 Files Modified

### Backend
- ✅ `app/api/tenant/orders/route.ts` - Order creation with payments
- ✅ `app/api/tenant/orders/[id]/payments/route.ts` - Add payment/refund endpoint
- ✅ `prisma/schema-tenant.prisma` - Schema updates
- ✅ `lib/tenant-database-manager.ts` - Database migrations

### Frontend
- ✅ `app/dashboard/orders/page.tsx` - UI with payment dialog and timeline

---

## 🎉 Summary

All 5 features successfully implemented:
1. ✅ Add Payment button and form
2. ✅ API endpoint for adding payments
3. ✅ Refund support with negative amounts
4. ✅ Auto-calculate payment status
5. ✅ Payment history timeline

The POS system now has a robust, flexible payment management system that supports real-world scenarios including split payments, partial payments, and refunds! 🚀
