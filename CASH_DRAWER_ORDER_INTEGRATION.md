# Cash Drawer Session - Order Integration

## Overview
Added cash drawer session tracking to orders, allowing orders to be linked to specific cash drawer sessions. This helps with cash reconciliation and audit trails.

## Changes Made

### 1. Schema Updates (`prisma/schema-tenant.prisma`)

#### Order Model
- **Added field**: `cashDrawerSessionId String?` - Optional link to cash drawer session
- **Added relation**: `cashDrawerSession CashDrawerSession?` - Relation to CashDrawerSession model
- **Added index**: `@@index([cashDrawerSessionId])` - For query performance

#### CashDrawerSession Model
- **Added relation**: `orders Order[]` - Back-reference to all orders in this session

```prisma
model Order {
  id                  String  @id @default(cuid())
  storeId             String
  customerId          String?
  employeeId          String?
  posDeviceId         String?
  cashDrawerSessionId String? // NEW: Link to cash drawer session
  orderNumber         String  @unique
  // ... other fields
  
  cashDrawerSession CashDrawerSession? @relation(fields: [cashDrawerSessionId], references: [id], onDelete: SetNull)
  
  @@index([cashDrawerSessionId]) // NEW: Index for performance
}

model CashDrawerSession {
  // ... other fields
  orders    Order[] // NEW: Back-reference to orders
}
```

### 2. Orders List Page (`app/dashboard/orders/page.tsx`)

#### Interface Updates
- Added `cashDrawerSessionId?: string` to Order interface
- Added `cashDrawerSession` object with session details:
  ```typescript
  cashDrawerSession?: {
    id: string
    sessionNumber: string
    isOpen: boolean
  }
  ```

#### UI Changes
- **New Column**: "Cash Drawer" column added to orders table
- **Display Logic**:
  - Shows session number as clickable link to session detail page
  - Shows session status badge (Open/Closed)
  - Shows "-" if no session linked
- **Updated colspan**: Changed from 8 to 9 for loading/empty states

#### Visual Example
```
| Order # | Customer | Items | Total | Status | Payment | Cash Drawer | Date | Actions |
|---------|----------|-------|-------|--------|---------|-------------|------|---------|
| ORD-001 | John Doe | 3     | $50   | COMP   | PAID    | CDS-2024-001 (Open) | ... | ... |
```

### 3. Order Detail Page (`app/dashboard/orders/[id]/page.tsx`)

#### Interface Updates
- Added `cashDrawerSessionId: string | null` to Order interface
- Added `cashDrawerSession` object with full session details:
  ```typescript
  cashDrawerSession: {
    id: string
    sessionNumber: string
    isOpen: boolean
    openedAt: string
    closedAt: string | null
  } | null
  ```

#### UI Changes
- **New Card**: "Cash Drawer Session" card added to right sidebar
- **Card Position**: Placed after POS Device card, before Timeline card
- **Card Contents**:
  - Session number (clickable link to session detail)
  - Status badge (Open/Closed)
  - Opened timestamp
  - Closed timestamp (if closed)

#### Visual Example
```
┌─────────────────────────────────┐
│ 💵 Cash Drawer Session         │
├─────────────────────────────────┤
│ CDS-2024-001 (link)            │
│ Status: [Open]                  │
│ Opened: 12/20/25, 9:00 AM      │
└─────────────────────────────────┘
```

## Benefits

### 1. Cash Reconciliation
- Track which orders belong to which cash drawer session
- Easy to verify cash totals match order totals
- Better audit trail for accounting

### 2. Employee Accountability
- Link orders to specific employee shifts via cash drawer sessions
- Track sales performance per session
- Identify discrepancies quickly

### 3. Reporting
- Generate session-based sales reports
- Compare performance across different sessions
- Analyze peak times and staffing needs

### 4. POS Integration
- POS devices can automatically link orders to active session
- Prevents orders from being processed without open session
- Maintains data integrity

## Database Migration Required

After these schema changes, you need to run:

```bash
# Generate Prisma Client
npx prisma generate

# Create and apply migration
npx prisma migrate dev --name add_cash_drawer_session_to_orders
```

## API Integration Notes

### When Creating Orders
The order creation API should:
1. Check if there's an active cash drawer session for the POS device/employee
2. Automatically link the order to that session via `cashDrawerSessionId`
3. Update the session's cash totals based on payment methods used

### When Fetching Orders
The order list/detail APIs should include:
```typescript
include: {
  cashDrawerSession: {
    select: {
      id: true,
      sessionNumber: true,
      isOpen: true,
      openedAt: true,
      closedAt: true,
    }
  }
}
```

## Future Enhancements

### Potential Features
1. **Session Filter**: Add filter to view orders by cash drawer session
2. **Session Summary**: Show total orders count on session detail page
3. **Bulk Assignment**: Allow assigning multiple orders to a session
4. **Session Validation**: Prevent closing session with pending orders
5. **Cash Flow Report**: Generate report of all orders in a session

### Validation Rules
- Orders with cash payments should require an active session
- Prevent linking orders to closed sessions
- Warn when creating orders without a session

## Testing Checklist

- [ ] Orders list shows cash drawer session column
- [ ] Session number is clickable link
- [ ] Session status badge displays correctly
- [ ] Order detail shows cash drawer session card
- [ ] Card only appears when session is linked
- [ ] Timestamps format correctly
- [ ] Link navigates to correct session detail page
- [ ] Works with orders that have no session (shows "-")
- [ ] Database migration runs successfully
- [ ] No TypeScript errors

## Files Modified

1. `prisma/schema-tenant.prisma` - Schema updates
2. `app/dashboard/orders/page.tsx` - Orders list page
3. `app/dashboard/orders/[id]/page.tsx` - Order detail page

## Date Completed
December 20, 2025
