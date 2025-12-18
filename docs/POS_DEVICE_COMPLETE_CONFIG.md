# POS Device Configuration - Complete Fields Reference

## Overview
The `/api/pos/v1/auth/setup` endpoint now returns **ALL** POS device fields in the response. This allows the POS client to have complete device configuration for offline operation.

## Response Structure

```json
{
  "success": true,
  "config": {
    "tenantId": "tenant_abc123",
    "apiKey": "sha256_hashed_key",
    
    "device": {
      // Core Information
      "id": "device_xyz789",
      "storeId": "store_123",
      "deviceName": "Front Counter Register",
      "deviceCode": "POS-001",
      "deviceType": "TABLET",
      "macAddress": "00:1B:44:11:3A:B7",
      "ipAddress": "192.168.1.100",
      
      // API Authentication
      "apiKey": "sha256_hashed_key",
      "apiKeyHash": "double_hashed_for_security",
      
      // Device Configuration
      "allowedUserIds": ["emp_123", "emp_456"],
      "allowDiscounts": true,
      "maxDiscountPercent": 20.00,
      "requireManagerForDiscount": false,
      "requireCustomerForOrders": false,
      "autoLogoutMinutes": 30,
      "printReceiptAutomatically": true,
      "printKitchenTicket": false,
      "allowRefunds": true,
      "requireManagerForRefund": true,
      "allowCashDrawerOpen": true,
      "requireManagerForCashDrawer": true,
      "allowSuspendOrder": true,
      "allowTips": true,
      "suggestedTipPercents": "[15,18,20]",
      "enableOfflineMode": true,
      "syncIntervalMinutes": 5,
      
      // Legacy Fields (backward compatibility)
      "allowPayment": true,
      "allowRefund": false,
      "allowDiscount": true,
      "allowVoid": false,
      "requirePin": false,
      "pin": "1234",
      
      // Receipt Configuration
      "receiptLogoUrl": "https://cdn.example.com/logo.png",
      "receiptHeaderText": "Thank you for shopping with us!",
      "receiptFooterText": "Visit us online at example.com",
      "receiptShowTaxBreakdown": true,
      "receiptShowEmployeeName": true,
      
      // Hardware Configuration
      "printerType": "THERMAL",
      "printerConnectionType": "USB",
      "printerIpAddress": null,
      "cashDrawerEnabled": true,
      "barcodeReaderEnabled": true,
      "cardReaderEnabled": true,
      "cardReaderType": "STRIPE_TERMINAL",
      
      // Status & Sync
      "isActive": true,
      "isOnline": true,
      "lastSyncAt": "2024-01-15T10:30:00Z",
      "lastHeartbeatAt": "2024-01-15T10:35:00Z",
      "lastActiveAt": "2024-01-15T10:35:00Z",
      
      // Metadata
      "notes": "Main checkout counter",
      "createdAt": "2024-01-01T00:00:00Z",
      "updatedAt": "2024-01-15T10:35:00Z"
    }
  }
}
```

## Field Descriptions

### Core Information
| Field | Type | Description |
|-------|------|-------------|
| `id` | String | Unique device identifier |
| `storeId` | String | Store this device belongs to |
| `deviceName` | String | Human-readable device name |
| `deviceCode` | String | Unique device code (e.g., "POS-001") |
| `deviceType` | String? | Type: TABLET, DESKTOP, MOBILE, KIOSK |
| `macAddress` | String? | Physical device MAC address |
| `ipAddress` | String? | Current IP address |

### API Authentication
| Field | Type | Description |
|-------|------|-------------|
| `apiKey` | String | API key for device authentication |
| `apiKeyHash` | String | Hashed version for additional security |

### Device Configuration
| Field | Type | Description |
|-------|------|-------------|
| `allowedUserIds` | String[] | Employee IDs allowed to use device (empty = all) |
| `allowDiscounts` | Boolean | Can apply discounts |
| `maxDiscountPercent` | Number? | Maximum discount percentage |
| `requireManagerForDiscount` | Boolean | Manager approval needed for discounts |
| `requireCustomerForOrders` | Boolean | Customer required for all orders |
| `autoLogoutMinutes` | Number | Auto-logout after inactivity |
| `printReceiptAutomatically` | Boolean | Auto-print receipts |
| `printKitchenTicket` | Boolean | Auto-print kitchen tickets |
| `allowRefunds` | Boolean | Can process refunds |
| `requireManagerForRefund` | Boolean | Manager approval for refunds |
| `allowCashDrawerOpen` | Boolean | Can open cash drawer |
| `requireManagerForCashDrawer` | Boolean | Manager approval to open drawer |
| `allowSuspendOrder` | Boolean | Can suspend/park orders |
| `allowTips` | Boolean | Enable tip functionality |
| `suggestedTipPercents` | String? | JSON array: "[15,18,20]" |
| `enableOfflineMode` | Boolean | Allow offline operation |
| `syncIntervalMinutes` | Number | Sync frequency in minutes |

### Legacy Fields (Backward Compatibility)
| Field | Type | Description |
|-------|------|-------------|
| `allowPayment` | Boolean | Allow payment processing |
| `allowRefund` | Boolean | Allow refund processing |
| `allowDiscount` | Boolean | Allow discount application |
| `allowVoid` | Boolean | Allow order voids |
| `requirePin` | Boolean | Require PIN for device |
| `pin` | String? | Device PIN code |

### Receipt Configuration
| Field | Type | Description |
|-------|------|-------------|
| `receiptLogoUrl` | String? | Logo URL for receipt header |
| `receiptHeaderText` | String? | Custom header text |
| `receiptFooterText` | String? | Custom footer text |
| `receiptShowTaxBreakdown` | Boolean | Show tax details |
| `receiptShowEmployeeName` | Boolean | Show cashier name |

### Hardware Configuration
| Field | Type | Description |
|-------|------|-------------|
| `printerType` | String? | THERMAL, INKJET, LASER |
| `printerConnectionType` | String? | USB, NETWORK, BLUETOOTH |
| `printerIpAddress` | String? | Printer IP for network printers |
| `cashDrawerEnabled` | Boolean | Cash drawer connected |
| `barcodeReaderEnabled` | Boolean | Barcode scanner connected |
| `cardReaderEnabled` | Boolean | Card reader connected |
| `cardReaderType` | String? | STRIPE_TERMINAL, SQUARE, CLOVER |

### Status & Sync
| Field | Type | Description |
|-------|------|-------------|
| `isActive` | Boolean | Device is active |
| `isOnline` | Boolean | Device is currently online |
| `lastSyncAt` | DateTime? | Last successful sync |
| `lastHeartbeatAt` | DateTime? | Last heartbeat received |
| `lastActiveAt` | DateTime? | Last time device was used |

### Metadata
| Field | Type | Description |
|-------|------|-------------|
| `notes` | String? | Admin notes about device |
| `createdAt` | DateTime | Device registration time |
| `updatedAt` | DateTime | Last update time |

## Usage in POS Client

### Save Complete Configuration
```typescript
const response = await fetch('/api/pos/v1/auth/setup', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password, deviceCode })
})

const { config } = await response.json()

// Save entire config for offline use
await AsyncStorage.setItem('pos_config', JSON.stringify(config))
```

### Use Device Settings
```typescript
const config = JSON.parse(await AsyncStorage.getItem('pos_config'))
const device = config.device

// Auto-logout timer
if (device.autoLogoutMinutes > 0) {
  setupAutoLogout(device.autoLogoutMinutes)
}

// Receipt printing
if (device.printReceiptAutomatically) {
  printReceipt(order)
}

// Discount validation
if (discountPercent > device.maxDiscountPercent) {
  if (device.requireManagerForDiscount) {
    await requestManagerApproval()
  } else {
    showError('Discount exceeds maximum allowed')
  }
}

// Hardware setup
if (device.cardReaderEnabled) {
  initializeCardReader(device.cardReaderType)
}

if (device.printerType === 'THERMAL') {
  setupThermalPrinter(device.printerConnectionType, device.printerIpAddress)
}
```

### Permission Checks
```typescript
// Check device-level permissions
const canProcessRefund = device.allowRefunds && !device.requireManagerForRefund
const canOpenDrawer = device.allowCashDrawerOpen && !device.requireManagerForCashDrawer

// Check if current employee is allowed
const isEmployeeAllowed = 
  device.allowedUserIds.length === 0 || 
  device.allowedUserIds.includes(currentEmployee.id)
```

### Offline Mode
```typescript
if (device.enableOfflineMode) {
  // Enable offline queue
  setupOfflineSync(device.syncIntervalMinutes)
  
  // Store transactions locally
  await saveOrderToLocalDB(order)
  
  // Sync when online
  if (isOnline) {
    await syncPendingOrders()
  }
}
```

### Receipt Customization
```typescript
function generateReceipt(order: Order) {
  const receipt = {
    logo: device.receiptLogoUrl,
    header: device.receiptHeaderText,
    footer: device.receiptFooterText,
    showTax: device.receiptShowTaxBreakdown,
    showCashier: device.receiptShowEmployeeName,
    // ... order details
  }
  
  return formatReceipt(receipt)
}
```

## Benefits of Complete Device Data

1. **✅ Offline Operation** - All settings available without network
2. **✅ Faster Performance** - No additional API calls for settings
3. **✅ UI Customization** - Configure UI based on device capabilities
4. **✅ Hardware Integration** - Know what peripherals are connected
5. **✅ Permission Enforcement** - Local validation of permissions
6. **✅ Receipt Customization** - Complete receipt configuration
7. **✅ Auto-sync Configuration** - Know sync intervals and offline mode

## Security Considerations

### Sensitive Fields
The following fields should be handled carefully:
- `apiKey` - Store in encrypted storage (KeyChain/KeyStore)
- `apiKeyHash` - Keep for verification only
- `pin` - Encrypt before storing locally
- `allowedUserIds` - Use for access control

### Best Practices
```typescript
// ✅ DO: Store in encrypted storage
await SecureStore.setItemAsync('device_config', JSON.stringify(config.device))

// ❌ DON'T: Store in plain local storage
localStorage.setItem('device_config', JSON.stringify(config.device))

// ✅ DO: Clear on logout
await SecureStore.deleteItemAsync('device_config')

// ✅ DO: Validate on each use
const stored = await SecureStore.getItemAsync('device_config')
if (!stored) {
  // Re-authenticate
  await setupDevice()
}
```

## Migration from Old Response

### Before (Limited Fields)
```typescript
device: {
  id: "...",
  code: "...",
  name: "...",
  isOnline: true,
  lastHeartbeatAt: "..."
}
```

### After (All Fields)
```typescript
device: {
  // All 50+ fields available
  id: "...",
  deviceCode: "...",
  deviceName: "...",
  deviceType: "TABLET",
  allowDiscounts: true,
  maxDiscountPercent: 20,
  // ... and more
}
```

### Update Your Code
```typescript
// Old
const deviceId = config.device.id
const deviceName = config.device.name

// New - use new field names
const deviceId = config.device.id
const deviceName = config.device.deviceName  // Changed from 'name'
const deviceCode = config.device.deviceCode  // Changed from 'code'

// New - access all configuration
const autoLogout = config.device.autoLogoutMinutes
const maxDiscount = config.device.maxDiscountPercent
const printerType = config.device.printerType
```

## Related Documentation
- [POS Setup API Documentation](./POS_SETUP_API.md)
- [POS Setup API Implementation](./POS_SETUP_API_IMPLEMENTATION.md)
- [POS Setup API Test Guide](./POS_SETUP_API_TEST_GUIDE.md)
