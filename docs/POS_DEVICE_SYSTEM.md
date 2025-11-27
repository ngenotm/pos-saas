# POS Device Management System

## Overview
The POS Device table allows you to track and manage physical POS devices/terminals in each store with granular permission controls.

## Database Schema

### Table: `pos_devices`

```sql
CREATE TABLE pos_devices (
  id TEXT PRIMARY KEY,
  storeId TEXT NOT NULL,              -- FK to stores table
  deviceName TEXT NOT NULL,           -- e.g., "Counter 1", "Register A"
  deviceCode TEXT UNIQUE NOT NULL,    -- Unique identifier code
  deviceType TEXT,                    -- e.g., "TABLET", "DESKTOP", "MOBILE"
  macAddress TEXT,                    -- Physical MAC address
  ipAddress TEXT,                     -- Current IP address
  allowedUserIds TEXT[],              -- Array of employee IDs allowed to use device
  allowPayment BOOLEAN DEFAULT true,  -- Can process payments
  allowRefund BOOLEAN DEFAULT false,  -- Can process refunds
  allowDiscount BOOLEAN DEFAULT true, -- Can apply discounts
  allowVoid BOOLEAN DEFAULT false,    -- Can void orders
  requirePin BOOLEAN DEFAULT false,   -- Require PIN authentication
  pin TEXT,                           -- Optional PIN code
  isActive BOOLEAN DEFAULT true,      -- Device active status
  lastActiveAt TIMESTAMP,             -- Last usage timestamp
  notes TEXT,                         -- Additional notes
  createdAt TIMESTAMP DEFAULT NOW(),
  updatedAt TIMESTAMP DEFAULT NOW(),
  
  CONSTRAINT pos_devices_storeId_fkey 
    FOREIGN KEY (storeId) REFERENCES stores(id) ON DELETE CASCADE
);

CREATE INDEX pos_devices_storeId_idx ON pos_devices(storeId);
CREATE INDEX pos_devices_deviceCode_idx ON pos_devices(deviceCode);
CREATE INDEX pos_devices_isActive_idx ON pos_devices(isActive);
```

## Fields Description

### Identification Fields
- **id**: Unique identifier (cuid)
- **storeId**: Store this device belongs to
- **deviceName**: Friendly name for the device (e.g., "Main Counter", "Drive-Thru Terminal")
- **deviceCode**: Unique code for device identification (e.g., "POS-001", "REG-A")
- **deviceType**: Type of device - TABLET, DESKTOP, MOBILE, etc.

### Network Information
- **macAddress**: Physical MAC address for hardware identification
- **ipAddress**: Current IP address (can be updated dynamically)

### Access Control
- **allowedUserIds**: Array of employee/user IDs who can use this device
  - Empty array = any user can access
  - With IDs = only specified users can access
- **requirePin**: If true, requires PIN entry to access device
- **pin**: PIN code for device access (optional, hashed in production)

### Permission Flags
- **allowPayment**: Can this device process payment transactions
- **allowRefund**: Can this device process refunds
- **allowDiscount**: Can this device apply discounts to orders
- **allowVoid**: Can this device void/cancel orders

### Status & Activity
- **isActive**: Is device currently active/enabled
- **lastActiveAt**: Timestamp of last usage (updated on each transaction)
- **notes**: Additional information about the device

## Use Cases

### 1. Restrict Payment Processing
```typescript
// Only main registers can process payments
const mainRegister = {
  deviceName: "Main Counter",
  deviceCode: "POS-001",
  allowPayment: true,    // ✅ Can accept payments
  allowRefund: true,     // ✅ Can process refunds
  allowVoid: true        // ✅ Can void orders
}

const displayKiosk = {
  deviceName: "Display Kiosk",
  deviceCode: "KIOSK-001",
  allowPayment: false,   // ❌ Cannot accept payments
  allowRefund: false,    // ❌ Cannot refund
  allowDiscount: false   // ❌ Cannot apply discounts
}
```

### 2. User Assignment
```typescript
// Restrict device to specific employees
const managerTerminal = {
  deviceName: "Manager Terminal",
  deviceCode: "MGR-001",
  allowedUserIds: ["manager-123", "supervisor-456"],
  allowRefund: true,
  allowVoid: true,
  allowDiscount: true
}

// Check if user can access device
function canUserAccessDevice(userId: string, device: PosDevice): boolean {
  if (device.allowedUserIds.length === 0) return true
  return device.allowedUserIds.includes(userId)
}
```

### 3. PIN Protection
```typescript
const secureRegister = {
  deviceName: "Secure Register",
  deviceCode: "SEC-001",
  requirePin: true,
  pin: "1234", // In production, hash this!
  allowPayment: true,
  allowRefund: true
}

// Verify PIN before access
function verifyDevicePin(enteredPin: string, device: PosDevice): boolean {
  if (!device.requirePin) return true
  return enteredPin === device.pin // Use bcrypt in production
}
```

### 4. Track Device Activity
```typescript
// Update last activity on each transaction
async function recordDeviceActivity(deviceId: string) {
  await tenantDb.posDevice.update({
    where: { id: deviceId },
    data: { lastActiveAt: new Date() }
  })
}

// Find inactive devices
const inactiveDevices = await tenantDb.posDevice.findMany({
  where: {
    lastActiveAt: {
      lt: new Date(Date.now() - 24 * 60 * 60 * 1000) // > 24 hours ago
    }
  }
})
```

## API Examples

### Create POS Device
```typescript
POST /api/tenant/pos-devices

{
  "storeId": "store-123",
  "deviceName": "Counter 1",
  "deviceCode": "POS-001",
  "deviceType": "TABLET",
  "allowPayment": true,
  "allowRefund": false,
  "allowDiscount": true,
  "allowVoid": false,
  "requirePin": false
}
```

### Update Device Permissions
```typescript
PATCH /api/tenant/pos-devices/device-123

{
  "allowRefund": true,
  "allowedUserIds": ["user-1", "user-2"]
}
```

### Check Device Permissions
```typescript
GET /api/tenant/pos-devices/device-123/permissions

Response:
{
  "deviceCode": "POS-001",
  "canProcess": {
    "payment": true,
    "refund": false,
    "discount": true,
    "void": false
  },
  "requiresAuth": false,
  "isActive": true
}
```

### List Store Devices
```typescript
GET /api/tenant/pos-devices?storeId=store-123

Response:
{
  "devices": [
    {
      "id": "device-1",
      "deviceName": "Counter 1",
      "deviceCode": "POS-001",
      "isActive": true,
      "lastActiveAt": "2025-11-27T10:30:00Z"
    }
  ]
}
```

## Security Best Practices

1. **Hash PINs**: Never store plain text PINs
```typescript
import bcrypt from 'bcrypt'
const hashedPin = await bcrypt.hash(pin, 10)
```

2. **Validate MAC Address**: Verify device MAC matches registered device
```typescript
if (device.macAddress && device.macAddress !== requestMacAddress) {
  throw new Error('Device MAC address mismatch')
}
```

3. **Audit Logs**: Track who uses which device
```typescript
// Log device usage
await tenantDb.deviceAuditLog.create({
  data: {
    deviceId: device.id,
    userId: session.user.id,
    action: 'LOGIN',
    timestamp: new Date()
  }
})
```

4. **Session Management**: Link orders to devices
```typescript
// Add deviceId to orders
const order = await tenantDb.order.create({
  data: {
    ...orderData,
    deviceId: currentDevice.id  // Track which device created order
  }
})
```

## Future Enhancements

- [ ] Device groups (e.g., "Main Registers", "Kitchen Displays")
- [ ] Shift-based permissions (different permissions per shift)
- [ ] Device health monitoring
- [ ] Remote device lock/unlock
- [ ] Biometric authentication
- [ ] Device-specific receipt templates
- [ ] Offline mode capabilities
- [ ] Device performance metrics

## Migration

To add the `pos_devices` table to existing tenant databases:

```bash
npx tsx scripts/migrate-add-pos-devices.ts
```

This will create the table in all tenant databases without affecting existing data.
