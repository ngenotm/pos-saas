# Cash Drawer Sessions API Documentation

## Overview

The Cash Drawer Sessions API provides endpoints for managing cash drawer operations in a Point of Sale (POS) system. This includes opening/closing shifts, tracking cash movements, recording transactions, and generating reports.

## Base URL

```
/api/tenant/cash-drawer-sessions
```

## Authentication

All endpoints require authentication via NextAuth session. Include the session cookie in your requests.

---

## Endpoints

### 1. List Cash Drawer Sessions

**GET** `/api/tenant/cash-drawer-sessions`

Get a paginated list of cash drawer sessions with filters.

#### Query Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| page | number | No | Page number (default: 1) |
| limit | number | No | Items per page (default: 10) |
| storeId | string | No | Filter by store ID |
| employeeId | string | No | Filter by employee ID |
| posDeviceId | string | No | Filter by POS device ID |
| isOpen | boolean | No | Filter by open/closed status |
| dateFrom | string | No | Filter by opening date (ISO 8601) |
| dateTo | string | No | Filter by opening date (ISO 8601) |
| tenantId | string | No | Tenant ID (defaults to session tenant) |

#### Response

```json
{
  "success": true,
  "data": [
    {
      "id": "session_123",
      "sessionNumber": "CDS-2025-001",
      "storeId": "store_456",
      "posDeviceId": "device_789",
      "employeeId": "emp_012",
      "openingFloat": 200.00,
      "closingFloat": 1850.50,
      "expectedFloat": 1850.00,
      "totalCashSales": 1500.00,
      "totalCashIn": 200.00,
      "totalCashOut": 50.00,
      "totalRefunds": 0.00,
      "totalCardSales": 800.00,
      "totalOtherSales": 150.00,
      "cashVariance": 0.50,
      "isOpen": false,
      "openedAt": "2025-12-19T08:00:00.000Z",
      "closedAt": "2025-12-19T20:00:00.000Z",
      "notes": "Normal shift",
      "store": {
        "id": "store_456",
        "name": "Main Store"
      },
      "posDevice": {
        "id": "device_789",
        "deviceCode": "POS-001",
        "deviceName": "Counter 1"
      },
      "employee": {
        "id": "emp_012",
        "firstName": "John",
        "lastName": "Doe"
      },
      "actions": [
        {
          "id": "action_345",
          "actionType": "SALE",
          "amount": 45.50,
          "createdAt": "2025-12-19T19:45:00.000Z"
        }
      ]
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 25,
    "totalPages": 3
  }
}
```

---

### 2. Create Cash Drawer Session (Open Shift)

**POST** `/api/tenant/cash-drawer-sessions`

Open a new cash drawer session.

#### Request Body

```json
{
  "storeId": "store_456",
  "posDeviceId": "device_789",
  "employeeId": "emp_012",
  "openingFloat": 200.00,
  "notes": "Morning shift"
}
```

#### Validation

- `storeId` (required): Store where the session is opened
- `employeeId` (required): Employee opening the session
- `openingFloat` (required): Starting cash amount
- `posDeviceId` (optional): POS device for the session
- `notes` (optional): Additional notes

#### Response

```json
{
  "success": true,
  "data": {
    "id": "session_123",
    "sessionNumber": "CDS-2025-001",
    "storeId": "store_456",
    "posDeviceId": "device_789",
    "employeeId": "emp_012",
    "openingFloat": 200.00,
    "closingFloat": null,
    "expectedFloat": null,
    "totalCashSales": 0.00,
    "totalCashIn": 0.00,
    "totalCashOut": 0.00,
    "totalRefunds": 0.00,
    "totalCardSales": 0.00,
    "totalOtherSales": 0.00,
    "cashVariance": null,
    "isOpen": true,
    "openedAt": "2025-12-19T08:00:00.000Z",
    "closedAt": null,
    "notes": "Morning shift",
    "store": { "id": "store_456", "name": "Main Store" },
    "posDevice": { "id": "device_789", "deviceCode": "POS-001", "deviceName": "Counter 1" },
    "employee": { "id": "emp_012", "firstName": "John", "lastName": "Doe" }
  },
  "message": "Cash drawer session opened successfully"
}
```

#### Error Responses

**409 Conflict** - Employee or device already has an open session
```json
{
  "error": "Employee or device already has an open cash drawer session",
  "existingSession": { /* session details */ }
}
```

---

### 3. Get Cash Drawer Session

**GET** `/api/tenant/cash-drawer-sessions/{id}`

Get detailed information about a specific cash drawer session.

#### Response

```json
{
  "success": true,
  "data": {
    "id": "session_123",
    "sessionNumber": "CDS-2025-001",
    "storeId": "store_456",
    "posDeviceId": "device_789",
    "employeeId": "emp_012",
    "openingFloat": 200.00,
    "closingFloat": 1850.50,
    "expectedFloat": 1850.00,
    "totalCashSales": 1500.00,
    "totalCashIn": 200.00,
    "totalCashOut": 50.00,
    "totalRefunds": 0.00,
    "totalCardSales": 800.00,
    "totalOtherSales": 150.00,
    "cashVariance": 0.50,
    "isOpen": false,
    "openedAt": "2025-12-19T08:00:00.000Z",
    "closedAt": "2025-12-19T20:00:00.000Z",
    "notes": "Normal shift",
    "store": { /* store details */ },
    "posDevice": { /* device details */ },
    "employee": { /* employee details */ },
    "actions": [ /* all actions */ ]
  }
}
```

---

### 4. Update/Close Cash Drawer Session

**PATCH** `/api/tenant/cash-drawer-sessions/{id}`

Update session details or close the session.

#### Close Session Request

```json
{
  "action": "close",
  "closingFloat": 1850.50,
  "employeeId": "emp_012",
  "notes": "End of shift"
}
```

#### General Update Request

```json
{
  "notes": "Updated notes"
}
```

#### Response (Close Action)

```json
{
  "success": true,
  "data": { /* updated session */ },
  "message": "Cash drawer session closed successfully",
  "variance": 0.50
}
```

#### Calculations

When closing a session:

```javascript
expectedFloat = openingFloat + totalCashSales + totalCashIn - totalCashOut - totalRefunds
cashVariance = closingFloat - expectedFloat
```

#### Error Responses

**400 Bad Request** - Session already closed
```json
{
  "error": "Cash drawer session is already closed"
}
```

**400 Bad Request** - Cannot update closed session
```json
{
  "error": "Cannot update closed cash drawer session"
}
```

---

### 5. Delete Cash Drawer Session

**DELETE** `/api/tenant/cash-drawer-sessions/{id}`

Delete a cash drawer session (only closed sessions).

#### Response

```json
{
  "success": true,
  "message": "Cash drawer session deleted successfully"
}
```

#### Error Responses

**400 Bad Request** - Session is still open
```json
{
  "error": "Cannot delete an open cash drawer session. Close it first."
}
```

---

### 6. List Cash Drawer Actions

**GET** `/api/tenant/cash-drawer-sessions/{id}/actions`

Get all actions for a specific cash drawer session.

#### Query Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| actionType | string | No | Filter by action type |

#### Response

```json
{
  "success": true,
  "data": [
    {
      "id": "action_123",
      "cashDrawerSessionId": "session_456",
      "actionType": "SALE",
      "amount": 45.50,
      "orderId": "order_789",
      "paymentId": "payment_012",
      "reason": null,
      "notes": "Cash payment",
      "performedBy": "emp_345",
      "createdAt": "2025-12-19T10:30:00.000Z"
    }
  ]
}
```

---

### 7. Add Cash Drawer Action

**POST** `/api/tenant/cash-drawer-sessions/{id}/actions`

Record a cash drawer action (cash in, cash out, sale, refund, etc.).

#### Request Body

```json
{
  "actionType": "CASH_IN",
  "amount": 100.00,
  "orderId": "order_789",
  "paymentId": "payment_012",
  "reason": "Additional float",
  "notes": "Extra cash for busy period",
  "performedBy": "emp_012"
}
```

#### Action Types

| Type | Description | Updates |
|------|-------------|---------|
| `OPEN_SHIFT` | Opening shift with float | - |
| `CLOSE_SHIFT` | Closing shift | - |
| `CASH_IN` | Cash added to drawer | Increments `totalCashIn` |
| `CASH_OUT` | Cash removed from drawer | Increments `totalCashOut` |
| `PAYOUT` | Expense payout | Increments `totalCashOut` |
| `SALE` | Sale transaction | Increments `totalCashSales` |
| `REFUND` | Refund transaction | Increments `totalRefunds` |

#### Response

```json
{
  "success": true,
  "data": {
    "id": "action_123",
    "cashDrawerSessionId": "session_456",
    "actionType": "CASH_IN",
    "amount": 100.00,
    "orderId": null,
    "paymentId": null,
    "reason": "Additional float",
    "notes": "Extra cash for busy period",
    "performedBy": "emp_012",
    "createdAt": "2025-12-19T10:30:00.000Z"
  },
  "message": "Cash drawer action recorded successfully"
}
```

#### Error Responses

**400 Bad Request** - Session is closed
```json
{
  "error": "Cannot add action to closed cash drawer session"
}
```

---

### 8. Get Cash Drawer Summary/Report

**GET** `/api/tenant/cash-drawer-sessions/{id}/summary`

Get a comprehensive summary and report for a cash drawer session.

#### Response

```json
{
  "success": true,
  "data": {
    "session": {
      "id": "session_123",
      "sessionNumber": "CDS-2025-001",
      "isOpen": false,
      "openedAt": "2025-12-19T08:00:00.000Z",
      "closedAt": "2025-12-19T20:00:00.000Z",
      "duration": {
        "hours": 12,
        "minutes": 0,
        "totalMinutes": 720
      }
    },
    "store": {
      "id": "store_456",
      "name": "Main Store"
    },
    "posDevice": {
      "id": "device_789",
      "deviceCode": "POS-001",
      "deviceName": "Counter 1"
    },
    "employee": {
      "id": "emp_012",
      "firstName": "John",
      "lastName": "Doe"
    },
    "cash": {
      "openingFloat": 200.00,
      "closingFloat": 1850.50,
      "expectedFloat": 1850.00,
      "variance": 0.50,
      "totalCashSales": 1500.00,
      "totalCashIn": 200.00,
      "totalCashOut": 50.00,
      "totalRefunds": 0.00
    },
    "otherPayments": {
      "totalCardSales": 800.00,
      "totalOtherSales": 150.00
    },
    "totals": {
      "totalSales": 2450.00,
      "transactionCount": 45,
      "refundCount": 2
    },
    "actionsByType": {
      "OPEN_SHIFT": {
        "count": 1,
        "total": 200.00
      },
      "SALE": {
        "count": 45,
        "total": 1500.00
      },
      "CASH_IN": {
        "count": 2,
        "total": 200.00
      },
      "CASH_OUT": {
        "count": 1,
        "total": 50.00
      },
      "REFUND": {
        "count": 2,
        "total": 0.00
      },
      "CLOSE_SHIFT": {
        "count": 1,
        "total": 1850.50
      }
    },
    "recentActions": [
      {
        "id": "action_345",
        "actionType": "SALE",
        "amount": 45.50,
        "orderId": "order_789",
        "paymentId": "payment_012",
        "reason": null,
        "notes": "Cash payment",
        "performedBy": "emp_012",
        "createdAt": "2025-12-19T19:45:00.000Z"
      }
    ],
    "notes": "Normal shift"
  }
}
```

---

## Usage Examples

### Opening a Shift

```javascript
const openShift = async (storeId, employeeId, openingFloat) => {
  const response = await fetch('/api/tenant/cash-drawer-sessions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      storeId,
      employeeId,
      openingFloat,
      notes: 'Morning shift',
    }),
  })
  
  const data = await response.json()
  return data.data
}
```

### Recording a Sale

```javascript
const recordSale = async (sessionId, amount, orderId, employeeId) => {
  const response = await fetch(`/api/tenant/cash-drawer-sessions/${sessionId}/actions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      actionType: 'SALE',
      amount,
      orderId,
      performedBy: employeeId,
      notes: 'Cash sale',
    }),
  })
  
  return await response.json()
}
```

### Closing a Shift

```javascript
const closeShift = async (sessionId, closingFloat, employeeId) => {
  const response = await fetch(`/api/tenant/cash-drawer-sessions/${sessionId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      action: 'close',
      closingFloat,
      employeeId,
      notes: 'End of shift',
    }),
  })
  
  const data = await response.json()
  return {
    session: data.data,
    variance: data.variance,
  }
}
```

### Getting Session Summary

```javascript
const getSessionSummary = async (sessionId) => {
  const response = await fetch(`/api/tenant/cash-drawer-sessions/${sessionId}/summary`)
  const data = await response.json()
  return data.data
}
```

---

## Database Schema

### CashDrawerSession Model

```prisma
model CashDrawerSession {
  id            String  @id @default(cuid())
  storeId       String
  posDeviceId   String?
  employeeId    String
  sessionNumber String  @unique // Auto-generated: CDS-YYYY-NNN

  // Float amounts
  openingFloat  Decimal  @db.Decimal(10, 2)
  closingFloat  Decimal? @db.Decimal(10, 2)
  expectedFloat Decimal? @db.Decimal(10, 2)

  // Cash summary
  totalCashSales Decimal @default(0) @db.Decimal(10, 2)
  totalCashIn    Decimal @default(0) @db.Decimal(10, 2)
  totalCashOut   Decimal @default(0) @db.Decimal(10, 2)
  totalRefunds   Decimal @default(0) @db.Decimal(10, 2)

  // Card/other payments summary
  totalCardSales  Decimal @default(0) @db.Decimal(10, 2)
  totalOtherSales Decimal @default(0) @db.Decimal(10, 2)

  // Variance
  cashVariance Decimal? @db.Decimal(10, 2)

  // Status
  isOpen Boolean @default(true)

  // Timestamps
  openedAt DateTime  @default(now())
  closedAt DateTime?

  notes     String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  // Relations
  store     Store
  posDevice PosDevice?
  employee  Employee
  actions   CashDrawerAction[]
}
```

### CashDrawerAction Model

```prisma
model CashDrawerAction {
  id                  String               @id @default(cuid())
  cashDrawerSessionId String
  actionType          CashDrawerActionType
  amount              Decimal              @db.Decimal(10, 2)

  // Reference
  orderId   String?
  paymentId String?

  reason      String?
  notes       String?
  performedBy String // Employee ID
  createdAt   DateTime @default(now())

  // Relations
  session CashDrawerSession
}
```

---

## Best Practices

1. **Opening Shifts**: Always verify no existing open session for the employee/device
2. **Recording Actions**: Record all cash movements immediately for accurate tracking
3. **Closing Shifts**: Count cash carefully and reconcile with expected amount
4. **Variance Handling**: Investigate and document any significant cash variance
5. **Security**: Only allow authorized employees to open/close sessions
6. **Audit Trail**: Keep all actions for audit and reporting purposes
7. **Session Numbers**: Automatically generated and unique for tracking

---

## Related Documentation

- [POS API Documentation](./POS_API_QUICK_REFERENCE.md)
- [POS Devices API](./POS_DEVICES_API.md)
- [Orders API](./ORDERS_API.md)
