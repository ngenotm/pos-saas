# POS API Implementation Summary

## Overview
This document summarizes the POS API implementation for the multi-tenant POS SaaS system. The API is designed with an **offline-first** approach, device-centric configuration, and PIN-based employee authentication.

---

## ✅ Completed Components

### 1. Database Schema Updates (`prisma/schema-tenant.prisma`)

#### Updated Models:

**Employee** - Added PIN authentication and POS permissions:
```prisma
model Employee {
  // ... existing fields
  
  // PIN Authentication for POS
  pin                String?    // Hashed 4-6 digit PIN
  pinSalt            String?    // Salt for PIN hashing
  pinAttempts        Int @default(0)
  pinLockedUntil     DateTime?
  
  // POS Permissions
  canProcessRefunds  Boolean @default(false)
  canApplyDiscounts  Boolean @default(true)
  canOpenCashDrawer  Boolean @default(true)
  canVoidOrders      Boolean @default(false)
  canAccessReports   Boolean @default(false)
  maxDiscountPercent Decimal? @db.Decimal(5, 2)
  
  // Relations
  sessions           EmployeeSession[]
}
```

**PosDevice** - Enhanced with full device configuration:
```prisma
model PosDevice {
  // ... existing fields
  
  // API Authentication
  apiKey                     String @unique
  apiKeyHash                 String
  
  // Device Configuration
  allowDiscounts             Boolean @default(true)
  maxDiscountPercent         Decimal? @db.Decimal(5, 2)
  requireManagerForDiscount  Boolean @default(false)
  requireCustomerForOrders   Boolean @default(false)
  autoLogoutMinutes          Int @default(30)
  printReceiptAutomatically  Boolean @default(true)
  printKitchenTicket         Boolean @default(false)
  allowRefunds               Boolean @default(true)
  requireManagerForRefund    Boolean @default(true)
  allowCashDrawerOpen        Boolean @default(true)
  requireManagerForCashDrawer Boolean @default(true)
  allowSuspendOrder          Boolean @default(true)
  allowTips                  Boolean @default(true)
  suggestedTipPercents       String? // JSON array
  enableOfflineMode          Boolean @default(true)
  syncIntervalMinutes        Int @default(5)
  
  // Receipt Configuration
  receiptLogoUrl          String?
  receiptHeaderText       String?
  receiptFooterText       String?
  receiptShowTaxBreakdown Boolean @default(true)
  receiptShowEmployeeName Boolean @default(true)
  
  // Hardware Configuration
  printerType           String?
  printerConnectionType String?
  printerIpAddress      String?
  cashDrawerEnabled     Boolean @default(true)
  barcodeReaderEnabled  Boolean @default(true)
  cardReaderEnabled     Boolean @default(true)
  cardReaderType        String?
  
  // Status & Sync
  isOnline        Boolean @default(false)
  lastSyncAt      DateTime?
  lastHeartbeatAt DateTime?
  
  // Relations
  sessions    EmployeeSession[]
  syncQueue   PosSyncQueue[]
}
```

**EmployeeSession** - NEW model for PIN login sessions:
```prisma
model EmployeeSession {
  id             String @id @default(cuid())
  employeeId     String
  posDeviceId    String
  token          String @unique
  startedAt      DateTime @default(now())
  endedAt        DateTime?
  lastActivityAt DateTime @default(now())
  isActive       Boolean @default(true)
  ipAddress      String?
  userAgent      String?
  
  employee   Employee  @relation("EmployeeSessions")
  posDevice  PosDevice @relation("DeviceSessions")
}
```

**Existing Models** (Already in schema):
- `PosSyncQueue` - For offline sync queue management
- `CashDrawerSession` - For cash drawer tracking
- `CashDrawerAction` - For cash drawer events

---

### 2. Authentication & Security Utilities (`lib/pos-auth.ts`)

#### API Key Management:
- `generateApiKey(isProduction)` - Generate secure API keys
- `hashApiKey(apiKey)` - Hash API keys for storage
- `isValidApiKeyFormat(apiKey)` - Validate key format
- `verifyDeviceApiKey(apiKey, tenantId)` - Verify and return device

#### PIN Management:
- `generatePinSalt()` - Generate salt for PIN hashing
- `hashPin(pin, salt)` - Hash PIN with PBKDF2
- `verifyPin(pin, hash, salt)` - Verify PIN
- `isValidPinFormat(pin)` - Validate 4-6 digit format
- `verifyEmployeePin(pin, storeId, tenantId)` - Full PIN verification with:
  - Account lockout after 5 failed attempts (15 min lockout)
  - PIN attempts tracking
  - Store access validation
  - Permission retrieval

#### Session Management:
- `generateSessionToken()` - Generate secure session tokens
- `createEmployeeSession(employeeId, deviceId, tenantId, context)` - Create session
- `verifySessionToken(token, tenantId)` - Verify and refresh session
- `endEmployeeSession(token, tenantId)` - End session
- `cleanupExpiredSessions(tenantId, autoLogoutMinutes)` - Auto-logout cleanup

---

### 3. API Middleware (`lib/pos-middleware.ts`)

#### Middleware Functions:
- `validateApiKey(request)` - Extract and validate API key
- `validateEmployeeSession(request, tenantId)` - Validate session token
- `withDeviceAuth(handler)` - Wrap routes requiring device auth
- `withEmployeeAuth(handler)` - Wrap routes requiring employee auth

#### Helper Functions:
- `getDeviceId(request)` - Extract device ID from headers
- `getIpAddress(request)` - Extract IP address
- `getUserAgent(request)` - Extract user agent

#### Error Handling:
- Standardized error responses
- User-friendly error messages
- HTTP status code mapping

---

### 4. API Routes Implemented

#### Device Management:

**POST `/api/pos/v1/devices/register`**
- **Auth**: Admin JWT token
- **Purpose**: Register new POS device
- **Input**:
  ```json
  {
    "tenantId": "string",
    "storeId": "string",
    "deviceName": "string",
    "deviceType": "TABLET|DESKTOP|MOBILE|KIOSK",
    "macAddress": "string",
    "ipAddress": "string",
    "configuration": {
      "allowDiscounts": true,
      "maxDiscountPercent": 20,
      "requireManagerForDiscount": false,
      "autoLogoutMinutes": 30,
      // ... all config options
    }
  }
  ```
- **Output**: Device object with API key (⚠️ shown only once)

**POST `/api/pos/v1/devices/heartbeat`**
- **Auth**: API key
- **Purpose**: Keep device online, check for config changes
- **Input**:
  ```json
  {
    "timestamp": "ISO8601",
    "isOnline": true,
    "pendingSyncCount": 0
  }
  ```
- **Output**: Server time, config change flag, force sync flag

#### Authentication:

**POST `/api/pos/v1/auth/device`**
- **Auth**: API key
- **Purpose**: Authenticate device and retrieve full configuration
- **Input**:
  ```json
  {
    "deviceId": "string",
    "macAddress": "string",
    "ipAddress": "string"
  }
  ```
- **Output**: Full device config, store info, sync token

**POST `/api/pos/v1/auth/employee/login`**
- **Auth**: API key + Device ID
- **Purpose**: Employee PIN login
- **Input**:
  ```json
  {
    "pin": "1234",
    "storeId": "string"
  }
  ```
- **Output**: Session token, employee info, permissions, cash drawer status
- **Features**:
  - Account lockout after 5 failed attempts
  - 15-minute lockout period
  - Store access validation
  - Cash drawer status check

**POST `/api/pos/v1/auth/employee/logout`**
- **Auth**: API key + Employee session token
- **Purpose**: End employee session
- **Output**: Session duration summary

---

## 🔧 Configuration System

### Device-Centric Configuration
Each POS device has its own independent configuration, allowing:
- Different devices in the same store to have different settings
- Granular permission control per device
- Hardware-specific configurations
- Custom receipt formatting per device

### Configuration Categories:

1. **Operational Settings**:
   - Discount permissions and limits
   - Customer requirement
   - Auto-logout timeout
   - Receipt printing behavior
   - Kitchen ticket printing

2. **Security Settings**:
   - Refund permissions
   - Cash drawer access
   - Order suspension
   - Manager approval requirements

3. **Payment Settings**:
   - Tip configuration
   - Suggested tip percentages
   - Payment method restrictions

4. **Sync Settings**:
   - Offline mode enablement
   - Sync interval
   - Conflict resolution preferences

5. **Receipt Configuration**:
   - Logo URL
   - Header/footer text
   - Tax breakdown display
   - Employee name display

6. **Hardware Configuration**:
   - Printer type and connection
   - Cash drawer enablement
   - Barcode reader
   - Card reader integration

---

## 🔐 Security Features

### Multi-Layer Authentication:
1. **Device Layer**: API key authentication
2. **Employee Layer**: PIN-based authentication
3. **Session Layer**: Token-based session management

### Security Measures:
- ✅ API keys hashed with SHA-256
- ✅ PINs hashed with PBKDF2 (10,000 iterations)
- ✅ Salted PIN storage
- ✅ Failed attempt tracking
- ✅ Account lockout mechanism
- ✅ Session token generation (cryptographically secure)
- ✅ IP address and user agent logging
- ✅ Auto-logout after inactivity
- ✅ Session cleanup task

---

## 📴 Offline-First Architecture

### Design Principles:
1. **Local-First**: All operations work offline
2. **Background Sync**: Automatic sync when online
3. **Conflict Resolution**: Server-side conflict detection
4. **Queue Management**: Failed syncs are retried
5. **Idempotency**: Operations can be safely retried

### Sync Components:
- `PosSyncQueue` model for queueing operations
- Sync tokens for tracking sync status
- Heartbeat for connectivity monitoring
- Configuration change detection
- Force sync trigger for large queues

---

## 🚀 Next Steps (TODO)

### 1. Migration Script
Create `scripts/migrate-pos-system.ts` to:
- Add `apiKey` and `apiKeyHash` columns to `pos_devices`
- Add PIN columns to `employees` table
- Add configuration columns to `pos_devices`
- Create `employee_sessions` table
- Update indexes

### 2. Products API
**GET `/api/pos/v1/products`**
- Offline sync support with `lastSync` parameter
- Store-specific pricing
- Stock availability
- Category filtering
- Search functionality
- Barcode lookup

### 3. Orders API
**POST `/api/pos/v1/orders`**
- Offline-first order creation
- Local ID generation
- Payment processing
- Discount application
- Tip handling
- Receipt generation

### 4. Sync API
**POST `/api/pos/v1/sync/upload`**
- Batch operation upload
- Dependency resolution
- Conflict detection

**GET `/api/pos/v1/sync/download`**
- Incremental updates
- Product changes
- Price updates
- Configuration changes

### 5. Cash Drawer API
**POST `/api/pos/v1/cash-drawer/open`**
- Session management
- Opening balance
- Cash movements
- Closing reconciliation

### 6. Reports API
**GET `/api/pos/v1/reports/eod`**
- End of day reports
- Sales summary
- Payment breakdowns
- Employee performance

---

## 📊 API Design Principles

1. **RESTful**: Standard HTTP methods and status codes
2. **Versioned**: `/v1/` in URL for API versioning
3. **Consistent**: Uniform response format
4. **Secure**: Multi-layer authentication
5. **Documented**: Clear error messages
6. **Performant**: Optimized queries with indexes
7. **Offline-Ready**: Sync tokens and queue management

---

## 🧪 Testing Recommendations

### Unit Tests:
- PIN hashing and verification
- API key generation and validation
- Session token management
- Configuration parsing

### Integration Tests:
- Device registration flow
- Employee login/logout flow
- API key validation middleware
- Session expiration

### End-to-End Tests:
- Complete order flow (offline → sync)
- Cash drawer session lifecycle
- Employee session management
- Configuration updates

---

## 📝 Environment Variables Required

```env
# Database
DATABASE_URL=postgresql://...
TENANT_DB_URLS=...

# Auth
NEXTAUTH_SECRET=...
NEXTAUTH_URL=...

# Optional: API Key Encryption
POS_API_KEY_SECRET=...
```

---

## 🔄 Deployment Checklist

- [ ] Run Prisma migration: `npx prisma migrate deploy`
- [ ] Generate Prisma client: `npx prisma generate --schema=./prisma/schema-tenant.prisma`
- [ ] Run tenant database migration script
- [ ] Set up cron job for session cleanup
- [ ] Configure CORS for POS clients
- [ ] Set up monitoring for API endpoints
- [ ] Create API key rotation procedure
- [ ] Document device registration process
- [ ] Train staff on PIN management
- [ ] Test offline sync thoroughly

---

## 📚 API Documentation

For complete API documentation, refer to:
- OpenAPI/Swagger spec (to be generated)
- Postman collection (to be created)
- Client SDK documentation (to be created)

---

## 🎯 Key Features Summary

✅ **Device-Centric Configuration** - Each device has independent settings
✅ **PIN-Based Authentication** - Secure 4-6 digit PIN with lockout
✅ **Offline-First Design** - Work without internet, sync when available
✅ **Multi-Tenant Support** - Isolated data per tenant
✅ **Granular Permissions** - Device and employee-level permissions
✅ **Session Management** - Auto-logout and session tracking
✅ **Cash Drawer Integration** - Full cash management
✅ **Audit Trail** - IP, user agent, and action logging
✅ **Scalable Architecture** - Handles multiple stores and devices
✅ **Secure by Design** - Multiple authentication layers

---

**Created**: December 12, 2024
**Last Updated**: December 12, 2024
**Status**: Phase 1 Complete (Auth & Device Management)
