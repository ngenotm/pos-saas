# POS API Quick Reference

## Base URL
```
https://your-domain.com/api/pos/v1
```

## Authentication

### Headers Required

| Endpoint | X-API-Key | X-Device-ID | X-Employee-Token |
|----------|-----------|-------------|------------------|
| `/devices/register` | ❌ (JWT Auth) | ❌ | ❌ |
| `/devices/heartbeat` | ✅ | ✅ | ❌ |
| `/auth/device` | ✅ | ✅ | ❌ |
| `/auth/employee/login` | ✅ | ✅ | ❌ |
| `/auth/employee/logout` | ✅ | ✅ | ✅ |
| `/products` | ✅ | ✅ | ❌ |
| `/orders` | ✅ | ✅ | ✅ |

---

## API Endpoints

### 1. Register Device

```http
POST /api/pos/v1/devices/register
Authorization: Bearer {admin_jwt_token}
Content-Type: application/json

{
  "tenantId": "tenant-123",
  "storeId": "store-456",
  "deviceName": "POS Terminal 1",
  "deviceType": "TABLET",
  "macAddress": "00:1B:44:11:3A:B7",
  "configuration": {
    "allowDiscounts": true,
    "maxDiscountPercent": 20,
    "autoLogoutMinutes": 30,
    "printReceiptAutomatically": true
  }
}
```

**Response:**
```json
{
  "success": true,
  "device": {
    "id": "device-789",
    "name": "POS Terminal 1",
    "apiKey": "pos_live_abc123...", // ⚠️ Save this!
    "storeId": "store-456",
    "configuration": { /* full config */ }
  }
}
```

---

### 2. Device Heartbeat

```http
POST /api/pos/v1/devices/heartbeat
X-API-Key: pos_live_abc123...
X-Device-ID: device-789

{
  "timestamp": "2024-01-15T10:15:00Z",
  "isOnline": true,
  "pendingSyncCount": 5
}
```

**Response:**
```json
{
  "success": true,
  "serverTime": "2024-01-15T10:15:01Z",
  "configurationChanged": false,
  "forceSync": false
}
```

---

### 3. Authenticate Device

```http
POST /api/pos/v1/auth/device
X-API-Key: pos_live_abc123...

{
  "deviceId": "device-789",
  "macAddress": "00:1B:44:11:3A:B7",
  "ipAddress": "192.168.1.100"
}
```

**Response:**
```json
{
  "success": true,
  "device": {
    "id": "device-789",
    "name": "POS Terminal 1",
    "storeId": "store-456",
    "tenantId": "tenant-123",
    "configuration": {
      "allowDiscounts": true,
      "maxDiscountPercent": 20,
      "requireManagerForDiscount": false,
      "autoLogoutMinutes": 30,
      "suggestedTipPercents": [15, 18, 20],
      "receipt": {
        "logoUrl": "https://...",
        "headerText": "Thank you!",
        "showTaxBreakdown": true
      }
    },
    "store": {
      "id": "store-456",
      "name": "Downtown Store",
      "taxRate": 8.5,
      "currency": "USD"
    }
  },
  "syncToken": "sync_token_xyz",
  "serverTime": "2024-01-15T10:00:00Z"
}
```

---

### 4. Employee PIN Login

```http
POST /api/pos/v1/auth/employee/login
X-API-Key: pos_live_abc123...
X-Device-ID: device-789

{
  "pin": "1234",
  "storeId": "store-456"
}
```

**Response (Success):**
```json
{
  "success": true,
  "session": {
    "sessionId": "session-abc",
    "token": "emp_session_xyz...", // Use for authenticated requests
    "employee": {
      "id": "emp-123",
      "firstName": "John",
      "lastName": "Doe",
      "role": "Cashier",
      "permissions": {
        "canProcessRefunds": false,
        "canApplyDiscounts": true,
        "canOpenCashDrawer": true,
        "canVoidOrders": false,
        "maxDiscountPercent": 10
      }
    },
    "startedAt": "2024-01-15T10:05:00Z",
    "expiresAt": "2024-01-15T18:05:00Z"
  },
  "cashDrawer": {
    "isOpen": false,
    "requiresOpening": true,
    "lastSessionId": null
  }
}
```

**Response (Failed - Invalid PIN):**
```json
{
  "success": false,
  "error": {
    "code": "INVALID_PIN",
    "message": "Invalid PIN entered",
    "timestamp": "2024-01-15T10:05:00Z"
  }
}
```

**Response (Failed - Account Locked):**
```json
{
  "success": false,
  "error": {
    "code": "ACCOUNT_LOCKED",
    "message": "Account is locked. Try again in 12 minutes.",
    "timestamp": "2024-01-15T10:05:00Z"
  }
}
```

---

### 5. Employee Logout

```http
POST /api/pos/v1/auth/employee/logout
X-API-Key: pos_live_abc123...
X-Device-ID: device-789
X-Employee-Token: emp_session_xyz...
```

**Response:**
```json
{
  "success": true,
  "session": {
    "sessionId": "session-abc",
    "startedAt": "2024-01-15T10:05:00Z",
    "endedAt": "2024-01-15T16:30:00Z",
    "duration": "6h 25m"
  },
  "message": "Logged out successfully"
}
```

---

## Error Codes

| Code | Description | Status |
|------|-------------|--------|
| `MISSING_API_KEY` | API key header is missing | 401 |
| `INVALID_API_KEY` | API key is invalid or expired | 401 |
| `DEVICE_INACTIVE` | Device has been deactivated | 403 |
| `DEVICE_NOT_FOUND` | Device does not exist | 404 |
| `DEVICE_MISMATCH` | Device ID doesn't match API key | 403 |
| `INVALID_PIN` | Incorrect PIN entered | 401 |
| `INVALID_PIN_FORMAT` | PIN must be 4-6 digits | 400 |
| `ACCOUNT_LOCKED` | Too many failed attempts | 401 |
| `EMPLOYEE_INACTIVE` | Employee account is deactivated | 403 |
| `MISSING_SESSION_TOKEN` | Session token is required | 401 |
| `INVALID_SESSION_TOKEN` | Session token is invalid/expired | 401 |
| `STORE_MISMATCH` | Device not in specified store | 403 |
| `VALIDATION_ERROR` | Request validation failed | 400 |
| `UNAUTHORIZED` | Authentication required | 401 |

---

## Standard Error Response

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable error message",
    "timestamp": "2024-01-15T10:00:00Z"
  }
}
```

---

## Device Configuration Options

```typescript
interface DeviceConfiguration {
  // Operational Settings
  allowDiscounts: boolean
  maxDiscountPercent?: number
  requireManagerForDiscount: boolean
  requireCustomerForOrders: boolean
  autoLogoutMinutes: number
  printReceiptAutomatically: boolean
  printKitchenTicket: boolean
  
  // Security Settings
  allowRefunds: boolean
  requireManagerForRefund: boolean
  allowCashDrawerOpen: boolean
  requireManagerForCashDrawer: boolean
  allowSuspendOrder: boolean
  
  // Payment Settings
  allowTips: boolean
  suggestedTipPercents: number[]
  
  // Sync Settings
  enableOfflineMode: boolean
  syncIntervalMinutes: number
  
  // Receipt Configuration
  receipt: {
    logoUrl?: string
    headerText?: string
    footerText?: string
    showTaxBreakdown: boolean
    showEmployeeName: boolean
  }
  
  // Hardware Configuration
  hardware: {
    printerType?: 'THERMAL' | 'INKJET' | 'LASER'
    printerConnectionType?: 'USB' | 'NETWORK' | 'BLUETOOTH'
    printerIpAddress?: string
    cashDrawerEnabled: boolean
    barcodeReaderEnabled: boolean
    cardReaderEnabled: boolean
    cardReaderType?: 'STRIPE_TERMINAL' | 'SQUARE' | 'CLOVER'
  }
}
```

---

## Employee Permissions

```typescript
interface EmployeePermissions {
  canProcessRefunds: boolean
  canApplyDiscounts: boolean
  canOpenCashDrawer: boolean
  canVoidOrders: boolean
  canAccessReports: boolean
  maxDiscountPercent?: number // Override device limit
}
```

---

## Rate Limiting

| Endpoint | Rate Limit |
|----------|------------|
| `/devices/register` | 10/hour per tenant |
| `/devices/heartbeat` | 1/minute per device |
| `/auth/device` | 60/hour per device |
| `/auth/employee/login` | 5/minute per device |
| `/auth/employee/logout` | 60/hour per device |

---

## Security Best Practices

### API Key Management:
- ✅ Store API keys securely (encrypted storage)
- ✅ Never commit API keys to version control
- ✅ Rotate keys if compromised
- ✅ Use different keys for production and testing

### PIN Management:
- ✅ Use unique PINs per employee
- ✅ Enforce regular PIN changes
- ✅ Monitor failed login attempts
- ✅ Use 6-digit PINs for higher security

### Session Management:
- ✅ Store session tokens securely
- ✅ Clear tokens on logout
- ✅ Implement auto-logout
- ✅ Validate tokens on each request

---

## Testing with cURL

### Register Device:
```bash
curl -X POST https://api.yourdomain.com/api/pos/v1/devices/register \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "tenantId": "tenant-123",
    "storeId": "store-456",
    "deviceName": "Test Terminal",
    "deviceType": "TABLET"
  }'
```

### Device Auth:
```bash
curl -X POST https://api.yourdomain.com/api/pos/v1/auth/device \
  -H "X-API-Key: pos_live_abc123..." \
  -H "Content-Type: application/json" \
  -d '{
    "deviceId": "device-789",
    "macAddress": "00:1B:44:11:3A:B7"
  }'
```

### Employee Login:
```bash
curl -X POST https://api.yourdomain.com/api/pos/v1/auth/employee/login \
  -H "X-API-Key: pos_live_abc123..." \
  -H "X-Device-ID: device-789" \
  -H "Content-Type: application/json" \
  -d '{
    "pin": "1234",
    "storeId": "store-456"
  }'
```

---

## Support & Documentation

- **Full Documentation**: See `POS_API_IMPLEMENTATION.md`
- **API Status**: https://status.yourdomain.com
- **Support**: support@yourdomain.com

---

**Last Updated**: December 12, 2024
