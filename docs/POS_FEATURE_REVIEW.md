# POS Module - Comprehensive Feature Review & Enhancement Plan

## Executive Summary

This document provides a detailed review of the current POS (Point of Sale) implementation and outlines the enhancements needed to meet comprehensive POS requirements for retail, F&B, and wholesale operations with Indonesia-specific features.

## Current Implementation Status

### ✅ What Already Exists

#### 1. **Core Order Management**
- **Order Model**: Complete with status tracking (PENDING, PROCESSING, COMPLETED, CANCELLED, REFUNDED)
- **OrderItem Model**: Line items with quantity, price, tax, discount, subtotal
- **Payment Model**: Multiple payment support with payment methods
- **Payment Methods**: Configurable payment methods with cash rounding support

#### 2. **Product Catalog**
- **Product Model**: SKU, barcode, name, description, images, price, cost
- **Variants**: Full variant support with ProductVariant, ProductVariantCombination
- **Categories**: Hierarchical category system
- **Inventory**: Basic stock tracking, low stock thresholds
- **Multi-pricing**: Store-specific pricing (ProductStorePrice, ProductVariantStorePrice)

#### 3. **Customer Management**
- **Customer Model**: Basic customer information
- **Loyalty**: Loyalty points, total spent, visit count tracking
- **Address**: Full address information

#### 4. **Store Management**
- **Store Model**: Multi-store support
- **PosDevice Model**: Device tracking with permissions (payment, refund, discount, void)
- **Tax Support**: Tax configuration per store with TaxType (INCLUDE/EXCLUDE)

#### 5. **Inventory**
- **Inventory Model**: Stock per store per product
- **InventoryTransaction**: Track stock movements (IN/OUT)

#### 6. **Promotions**
- **Promotion Model**: Complex promotion system with 12 types
- **PromotionUsage**: Track promotion usage per order/customer
- **Promotion Types**: Quantity discounts, category promotions, product promotions

#### 7. **Employee Management**
- **Employee Model**: Employee tracking with roles
- **EmployeeAttendance**: Attendance tracking

#### 8. **Accounting**
- **JournalEntry**: Double-entry accounting support
- **Invoice/Bill**: Separate invoice and bill management

### ✨ New Enhancements Added (Phase 1)

#### 1. **Enhanced Order Types**
```typescript
enum OrderType {
  WALK_IN       // Walk-in customer sale
  TAKEAWAY      // Takeaway/pickup order
  DELIVERY      // Delivery order
  DINE_IN       // Dine-in (table service)
  RESERVATION   // Service appointment/reservation
  WHOLESALE     // Wholesale/B2B order
}
```

**New Order Fields:**
- `orderType`: Specify the type of order
- `tableNumber`: For dine-in orders
- `guestCount`: Number of guests (for F&B)
- `deliveryAddress`: Delivery address
- `deliveryFee`: Delivery charges
- `isSuspended`: Hold/resume support
- `suspendedAt`, `suspendedBy`: Track suspension
- `appliedCouponCode`: Coupon code used
- `appliedGiftCardNumber`: Gift card used

#### 2. **Enhanced Order Items**
**New OrderItem Fields:**
- `unitType`: Different units (piece, kg, lb, etc.)
- `modifiers`: JSON field for kitchen modifications (e.g., "Extra Cheese")
- `specialInstructions`: Kitchen notes
- `batchNumber`: Batch/lot tracking
- `serialNumber`: Serial number tracking

#### 3. **Cash Drawer Management**
```typescript
model CashDrawerSession {
  // Opening/closing float tracking
  openingFloat, closingFloat, expectedFloat
  
  // Sales summary
  totalCashSales, totalCardSales, totalOtherSales
  totalCashIn, totalCashOut, totalRefunds
  
  // Variance tracking
  cashVariance
  
  // Status
  isOpen, openedAt, closedAt
}

model CashDrawerAction {
  // Track every cash movement
  actionType: OPEN_SHIFT | CLOSE_SHIFT | CASH_IN | CASH_OUT | PAYOUT | SALE | REFUND
  amount
  orderId, paymentId
  reason, notes
}
```

#### 4. **Receipt Templates**
```typescript
model ReceiptTemplate {
  // Customizable receipt design
  headerText, footerText, logoUrl
  
  // Formatting
  paperWidth, fontSize, fontFamily
  
  // Display options
  showBarcode, showQrCode, showLogo
  showTaxDetails, showEmployee, showCustomer
  
  receiptType: SALE | REFUND | QUOTE | INVOICE | PACKING_SLIP
}
```

#### 5. **Proper Refund System**
```typescript
model Refund {
  refundNumber
  originalOrderId
  
  // Amounts
  subtotal, tax, total
  
  // Refund details
  reason: CUSTOMER_REQUEST | DEFECTIVE_PRODUCT | WRONG_ITEM | DAMAGED_IN_TRANSIT | NOT_AS_DESCRIBED | DUPLICATE_ORDER | OTHER
  reasonNotes
  
  // Restocking
  restockItems, restocked
  
  // Authorization
  authorizedBy, authorizedAt
  
  // Status
  status, paymentStatus
}

model RefundItem {
  // Refunded items
  productId, variantCombinationId
  quantity, price, tax, subtotal
  restocked
}

model RefundPayment {
  // Refund payment tracking
  amount, paymentMethodId
  transactionId, reference
}
```

#### 6. **Gift Cards**
```typescript
model GiftCard {
  cardNumber, pin
  
  // Balance
  initialBalance, currentBalance
  
  // Customer
  customerId, recipientName, recipientEmail
  senderName, message
  
  // Status
  status: ACTIVE | INACTIVE | EXPIRED | DEPLETED | CANCELLED
  
  // Dates
  issuedDate, activatedDate, expiryDate
}

model GiftCardTransaction {
  // Track all gift card usage
  type: ISSUE | REDEEM | REFUND | ADJUST
  amount, balanceBefore, balanceAfter
}
```

#### 7. **Coupons**
```typescript
model Coupon {
  code, name, description
  
  // Discount
  couponType: PERCENTAGE | FIXED_AMOUNT | FREE_SHIPPING | FREE_PRODUCT | BUY_X_GET_Y
  discountValue
  
  // Conditions
  minPurchaseAmount, maxDiscountAmount
  
  // Product restrictions
  applicableProductIds[], applicableCategoryIds[]
  
  // Usage limits
  maxUses, maxUsesPerCustomer, usageCount
  
  // Dates
  startDate, endDate
}

model CouponUsage {
  // Track coupon usage
  couponId, orderId, customerId
  discountAmount, usedAt
}
```

#### 8. **Loyalty Enhancement**
```typescript
model LoyaltyTier {
  name, description
  
  // Requirements
  minPoints, minSpent, minVisits
  
  // Benefits
  pointsMultiplier, discountPercent
  
  // Badge
  color, icon
}

model LoyaltyTransaction {
  // Track all loyalty point movements
  customerId, orderId
  type: EARN | REDEEM | EXPIRE | ADJUST | BONUS
  points, pointsBefore, pointsAfter
  description, expiresAt
}
```

**Enhanced Customer Model:**
- `loyaltyTierId`: Link to loyalty tier
- `lastVisitDate`: Track last visit
- `customerType`: RETAIL | WHOLESALE | VIP | CORPORATE
- `tags[]`: Customer tags for segmentation
- `creditLimit`, `paymentTerms`, `accountBalance`: B2B features
- `birthday`: For birthday promotions

#### 9. **Kitchen Display System (F&B)**
```typescript
model KitchenTicket {
  ticketNumber, orderId, orderItemId
  
  // Item details
  productName, quantity, modifiers
  specialInstructions
  
  // Routing
  station: "Grill" | "Fryer" | "Salad" | etc.
  
  // Status
  status: NEW | PREPARING | READY | SERVED | CANCELLED
  priority
  
  // Timing
  sentToKitchenAt, startedAt, readyAt, servedAt
}
```

#### 10. **Delivery Management**
```typescript
model DeliveryOrder {
  orderId
  
  // Delivery details
  deliveryAddress, deliveryCity, deliveryState
  deliveryZipCode, deliveryCountry
  recipientName, recipientPhone
  
  // Fees
  deliveryFee
  
  // Driver
  driverName, driverPhone, vehicleNumber
  
  // Tracking
  trackingNumber
  status: PENDING | ASSIGNED | PICKED_UP | IN_TRANSIT | DELIVERED | FAILED | CANCELLED
  
  // Times
  estimatedTime, assignedAt, pickedUpAt, deliveredAt
  
  // Location
  currentLat, currentLng
}
```

#### 11. **Offline Support**
```typescript
model PosSyncQueue {
  // For offline POS sync
  entityType: 'ORDER' | 'PAYMENT' | 'INVENTORY'
  entityId, action: 'CREATE' | 'UPDATE' | 'DELETE'
  
  // Data
  payload (JSON)
  
  // Conflict resolution
  clientTimestamp, localId, idempotencyKey
  
  // Status
  status: PENDING | SYNCED | FAILED | CONFLICT
  attempts, maxAttempts
  errorMessage
}
```

#### 12. **Payment Gateway Integration**
```typescript
model PaymentGatewayConfig {
  // Gateway configuration
  gatewayName: 'STRIPE' | 'PAYPAL' | 'XENDIT' | 'MIDTRANS'
  gatewayType: 'CARD' | 'EWALLET' | 'QRIS' | 'BANK_TRANSFER'
  
  // Credentials (encrypted)
  publicKey, secretKey, merchantId
  
  // Settings
  isTestMode, isActive
  
  // Features
  supportsSplit, supportsRefund, supportsCapture
  
  // Limits
  minAmount, maxAmount
}
```

#### 13. **Inventory Enhancements**
```typescript
model InventoryBatch {
  // Batch/lot tracking for expiry management
  productId, variantCombinationId, storeId
  batchNumber, lotNumber
  
  // Quantities
  initialQuantity, currentQuantity
  
  // Dates
  manufacturedDate, expiryDate, receivedDate
  
  // Cost
  costPerUnit
  
  // Supplier
  supplierId
}

model SerialNumber {
  // Serial number tracking for high-value items
  productId, variantCombinationId, storeId
  serialNumber
  
  // Status
  status: IN_STOCK | SOLD | RETURNED | DEFECTIVE
  
  // Sale info
  soldOrderId, soldDate
  
  // Cost
  costPrice
}
```

#### 14. **Audit Trail**
```typescript
model AuditLog {
  // Who
  userId, userName
  
  // What
  entityType, entityId
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'VOID' | 'REFUND'
  
  // Details
  changes (JSON), oldValues (JSON), newValues (JSON)
  
  // Context
  ipAddress, userAgent
  storeId, posDeviceId
  
  // Reason
  reason (for voids, refunds, adjustments)
}
```

## What Needs to Be Improved/Created

### Phase 2: Core POS Features (API Implementation)

#### 1. Barcode Scanning
**Need to Create:**
- `GET /api/tenant/products/search/barcode?code={barcode}` - Search product by barcode
- Camera scanner component (frontend)
- Hardware scanner integration (WebUSB/WebHID)

#### 2. Cart Management (Hold/Resume)
**Need to Create:**
- `POST /api/tenant/orders/{id}/suspend` - Suspend/hold an order
- `POST /api/tenant/orders/{id}/resume` - Resume a suspended order
- `GET /api/tenant/orders/suspended` - List all suspended orders
- Multiple cart support (in-memory or session-based)

#### 3. Split Payments
**Current Implementation:** Partial support exists
**Need to Enhance:**
- `POST /api/tenant/orders/[id]/payments` endpoint to:
  - Validate total payments don't exceed order total
  - Auto-update order.paymentStatus when fully paid
  - Support multiple payment methods per order

#### 4. Order Types
**Need to Create:**
- Update order creation to include `orderType`
- Table management for DINE_IN:
  - `GET /api/tenant/tables` - List tables
  - `POST /api/tenant/tables` - Create table
  - `GET /api/tenant/tables/{id}/orders` - Orders for a table
- Delivery integration hooks for DELIVERY orders

#### 5. Cash Drawer Management
**Need to Create:**
- `POST /api/tenant/cash-drawer-sessions` - Open shift
- `PUT /api/tenant/cash-drawer-sessions/{id}/close` - Close shift
- `POST /api/tenant/cash-drawer-sessions/{id}/actions` - Cash in/out
- `GET /api/tenant/cash-drawer-sessions/{id}/summary` - Shift summary
- `GET /api/tenant/reports/z-report` - Z-report (end-of-day)
- `GET /api/tenant/reports/x-report` - X-report (mid-shift)

### Phase 3: Receipts & Printing

**Need to Create:**
- `POST /api/tenant/receipt-templates` - Create receipt template
- `GET /api/tenant/receipt-templates` - List templates
- `PUT /api/tenant/receipt-templates/{id}` - Update template
- `POST /api/tenant/orders/{id}/receipt` - Generate receipt
- `POST /api/tenant/orders/{id}/receipt/email` - Email receipt
- `POST /api/tenant/orders/{id}/receipt/sms` - SMS receipt
- Thermal printer integration (ESC/POS commands)
- Kitchen printer routing logic

### Phase 4: Refunds & Returns

**Need to Create:**
- `POST /api/tenant/refunds` - Create refund
- `GET /api/tenant/refunds` - List refunds
- `GET /api/tenant/refunds/{id}` - Get refund details
- `POST /api/tenant/refunds/{id}/authorize` - Authorize refund (manager)
- `POST /api/tenant/refunds/{id}/restock` - Restock items
- `POST /api/tenant/refunds/{id}/payments` - Process refund payment
- Credit note generation
- Exchange processing logic

### Phase 5: Advanced Inventory

**Need to Create:**
- `POST /api/tenant/inventory-batches` - Create batch
- `GET /api/tenant/inventory-batches` - List batches
- `GET /api/tenant/inventory-batches/expiring` - Expiring batches
- `POST /api/tenant/serial-numbers` - Register serial numbers
- `GET /api/tenant/serial-numbers/search?serial={number}` - Search serial
- `POST /api/tenant/inventory/transfer` - Inter-store transfer
- `POST /api/tenant/inventory/adjust` - Stock adjustment
- `GET /api/tenant/inventory/low-stock` - Low stock alerts
- Reorder rules and purchase order creation

### Phase 6: Pricing & Promotions

**Need to Enhance:**
- Member pricing logic in order calculation
- Wholesale pricing tiers
- Scheduled pricing (time-based pricing changes)
- Promotion engine integration in order creation
- Bundle pricing support
- BOGO (Buy One Get One) implementation

### Phase 7: Gift Cards & Coupons

**Need to Create:**
- `POST /api/tenant/gift-cards` - Create/issue gift card
- `GET /api/tenant/gift-cards/{cardNumber}/balance` - Check balance
- `POST /api/tenant/gift-cards/{cardNumber}/redeem` - Redeem gift card
- `GET /api/tenant/gift-cards/{cardNumber}/transactions` - Transaction history
- `POST /api/tenant/coupons` - Create coupon
- `GET /api/tenant/coupons` - List coupons
- `POST /api/tenant/coupons/{code}/validate` - Validate coupon
- `POST /api/tenant/coupons/{code}/apply` - Apply coupon to order
- Coupon usage tracking

### Phase 8: Indonesia-Specific Features

**Need to Create:**
- PPN (Value Added Tax) configuration
- PPh (Income Tax) mappings
- QRIS payment integration:
  - `POST /api/tenant/payments/qris/generate` - Generate QR code
  - `GET /api/tenant/payments/qris/{id}/status` - Check payment status
- E-receipt delivery:
  - SMS integration (Twilio/local provider)
  - Email integration (existing?)
  - WhatsApp integration (optional)
- Fiscal printer support (if required by regulation)
- Invoice numbering compliance

### Phase 9: Payment Gateway Integration

**Need to Create:**
- `POST /api/tenant/payment-gateways` - Configure gateway
- `GET /api/tenant/payment-gateways` - List gateways
- `PUT /api/tenant/payment-gateways/{id}` - Update gateway
- Integration implementations:
  - Stripe integration
  - PayPal integration
  - Xendit (Indonesia)
  - Midtrans (Indonesia)
  - Card terminal integration (Verifone/Ingenico)
  - E-wallet integrations (GoPay, OVO, Dana, etc.)

### Phase 10: Offline & Sync

**Need to Create:**
- `POST /api/tenant/sync/queue` - Queue sync item
- `GET /api/tenant/sync/queue` - Get sync queue
- `POST /api/tenant/sync/process` - Process sync queue
- `PUT /api/tenant/sync/{id}/resolve-conflict` - Resolve conflict
- Service worker for offline support
- IndexedDB/PouchDB integration
- Idempotency key handling
- Conflict resolution UI

### Phase 11: Multi-store & Multi-currency

**Current:** Multi-store support exists via Store model
**Need to Enhance:**
- Store opening hours management
- Staff roster per store
- Currency model:
  - `POST /api/tenant/currencies` - Add currency
  - `GET /api/tenant/currencies` - List currencies
  - `PUT /api/tenant/currencies/{code}/rate` - Update exchange rate
- Multi-currency display in POS
- Multi-currency accounting entries

### Phase 12: Kitchen & Fulfillment

**Need to Create:**
- `POST /api/tenant/kitchen-tickets` - Create kitchen ticket
- `GET /api/tenant/kitchen-tickets` - List tickets
- `PUT /api/tenant/kitchen-tickets/{id}/status` - Update ticket status
- `GET /api/tenant/kitchen-tickets/station/{station}` - Station-specific tickets
- Kitchen Display System (KDS) UI
- Printer routing by station/kitchen
- `POST /api/tenant/delivery-orders` - Create delivery order
- `GET /api/tenant/delivery-orders` - List deliveries
- `PUT /api/tenant/delivery-orders/{id}/assign` - Assign driver
- `PUT /api/tenant/delivery-orders/{id}/location` - Update location
- Delivery partner integration hooks

### Phase 13: Reporting & Analytics

**Need to Create:**
- `GET /api/tenant/reports/day-close` - Day close report
- `GET /api/tenant/reports/z-report` - Z-report (cash reconciliation)
- `GET /api/tenant/reports/x-report` - X-report (mid-day)
- `GET /api/tenant/reports/cashier-performance` - Cashier metrics
- `GET /api/tenant/reports/sales-by-hour` - Hourly sales
- `GET /api/tenant/reports/top-products` - Top selling products
- `GET /api/tenant/reports/margin-analysis` - Profit margin analysis
- `GET /api/tenant/reports/tax-summary` - Tax summary
- `GET /api/tenant/reports/inventory-aging` - Inventory aging
- Export functionality:
  - CSV export
  - XLSX export
  - PDF export
- Scheduled reports via email

### Phase 14: Accounting Integration

**Current:** JournalEntry model exists
**Need to Create:**
- Auto journal entry generation:
  - On order completion (Debit: Cash/Card, Credit: Sales Revenue)
  - On tax collection (Debit: Cash, Credit: Tax Payable)
  - On refund (Debit: Sales Returns, Credit: Cash)
  - On COGS (Debit: COGS, Credit: Inventory)
- `POST /api/tenant/accounting/reconcile` - Payment reconciliation
- External integration webhooks:
  - Order created webhook
  - Payment received webhook
  - Stock changed webhook
- ERP integration connectors (Odoo, Xero, QuickBooks)

### Phase 15: CRM & Customer Management

**Current:** Basic Customer model exists
**Need to Enhance:**
- `POST /api/tenant/customers/{id}/tags` - Add tags
- `GET /api/tenant/customers/group/{group}` - Get by group
- `GET /api/tenant/customers/{id}/purchase-history` - Purchase history
- `GET /api/tenant/customers/{id}/rfm-score` - RFM analysis
- `GET /api/tenant/customers/{id}/lifetime-value` - CLV calculation
- `PUT /api/tenant/customers/{id}/credit-limit` - Set credit limit
- `GET /api/tenant/customers/{id}/receivables` - Outstanding balance
- `POST /api/tenant/customers/{id}/payment` - Record payment

### Phase 16: Security & Audit

**Need to Create:**
- `GET /api/tenant/audit-logs` - Query audit logs
- `GET /api/tenant/audit-logs/entity/{type}/{id}` - Entity-specific logs
- Audit logging middleware (auto-log all changes)
- Enhanced permissions:
  - `POST /api/tenant/permissions/discount-limit` - Set discount limits
  - `POST /api/tenant/permissions/refund-authorization` - Refund auth rules
- PIN/biometric authentication for sensitive operations
- 2FA for shift close and high-value transactions

## Summary of Improvements Needed

### Database Schema ✅ (COMPLETED)
All necessary models and enums have been added to support the complete POS feature set.

### API Endpoints 🔄 (NEXT PRIORITY)
Need to create approximately **150+ API endpoints** across 16 phases to support all features.

### Frontend Components 🔄 (AFTER API)
- POS interface redesign
- Kitchen Display System (KDS)
- Cash drawer management UI
- Reporting dashboards
- Mobile-optimized screens
- Offline support

### Integration & Testing 🔄 (ONGOING)
- Payment gateway integrations
- Printer integrations
- SMS/Email providers
- Webhook system
- API testing suite

## Recommended Implementation Priority

### High Priority (Immediate - Next 2 weeks)
1. ✅ Database schema enhancements (DONE)
2. Barcode scanning API
3. Cart management (suspend/resume)
4. Enhanced split payments
5. Cash drawer management
6. Receipt generation
7. Basic refund system

### Medium Priority (Weeks 3-6)
1. Gift cards and coupons
2. Loyalty tiers and transactions
3. Kitchen ticket system
4. Delivery order management
5. Batch/lot tracking
6. Payment gateway integration
7. Basic reporting (day close, Z-report)

### Lower Priority (Weeks 7-12)
1. Serial number tracking
2. Advanced promotions
3. Multi-currency support
4. Offline sync
5. Advanced analytics
6. External integrations
7. Mobile app enhancements

## Technology Stack Recommendations

### Backend
- ✅ Next.js API Routes (existing)
- ✅ Prisma ORM (existing)
- ✅ PostgreSQL (existing)
- 📦 Redis (recommended for caching & sessions)
- 📦 Bull/BullMQ (recommended for job queues)

### Frontend
- ✅ Next.js + React (existing)
- ✅ TypeScript (existing)
- 📦 React Query (for data fetching)
- 📦 Zustand (for state management)
- 📦 TailwindCSS (existing?)

### Integrations
- 📦 Stripe SDK (for card payments)
- 📦 Twilio (for SMS)
- 📦 SendGrid/Resend (for email)
- 📦 Socket.io (for real-time updates - KDS)
- 📦 IndexedDB/Dexie.js (for offline storage)

### Printing
- 📦 electron-pos-printer (for desktop POS)
- 📦 escpos (ESC/POS thermal printers)
- 📦 jsPDF (for PDF generation)

## Conclusion

The database foundation is now complete with all necessary models and relationships. The next critical step is implementing the API endpoints and business logic, followed by frontend components and integrations.

The implementation is divided into 16 phases, with Phase 1 (Database Schema) already completed. Each subsequent phase builds on the previous ones, creating a comprehensive POS system that supports:

- Multiple order types (walk-in, delivery, dine-in, wholesale)
- Advanced inventory management (batch/lot tracking, serial numbers)
- Gift cards, coupons, and loyalty programs
- Cash drawer management and shift reconciliation
- Kitchen operations and delivery tracking
- Comprehensive refund and return handling
- Multi-store and multi-currency support
- Offline operation with sync
- Complete audit trail
- Indonesia-specific compliance features

The system is designed to be scalable, flexible, and suitable for retail, F&B, and B2B operations.
