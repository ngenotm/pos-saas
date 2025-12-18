# POS Setup API - Simple Authentication

## Overview

Get complete POS device configuration with just username, password, and device code in **one API call**.

## Endpoint

**POST** `/api/pos/v1/auth/setup`

## Request

### Headers

```
Content-Type: application/json
```

### Body

```json
{
  "email": "user@example.com",
  "password": "password123",
  "deviceCode": "POS01"
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `email` | string | Yes | User's email address |
| `password` | string | Yes | User's password |
| `deviceCode` | string | Yes | POS device code (e.g., "POS01") |

## Response

### Success Response (200)

```json
{
  "success": true,
  "config": {
    "tenantId": "cmj9t03s7000d80uusxhhr92u",
    "apiKey": "pos_d8e8c0e7124b669f5a81e0c6d18480d5d09c291f83dbe6421d25894eb0d1af8e",
    "tenant": {
      "id": "cmj9t03s7000d80uusxhhr92u",
      "name": "My Restaurant",
      "slug": "my-restaurant",
      "status": "ACTIVE"
    },
    "device": {
      "id": "device_123",
      "code": "POS01",
      "name": "Front Counter POS",
      "isOnline": true,
      "lastHeartbeatAt": "2024-12-17T10:30:00Z"
    },
    "store": {
      "id": "store_456",
      "name": "Main Store",
      "address": "123 Main Street",
      "city": "New York",
      "state": "NY",
      "zipCode": "10001",
      "country": "USA",
      "phone": "+1234567890",
      "email": "store@example.com",
      "taxRate": 0.08,
      "currency": "USD",
      "timezone": "America/New_York"
    },
    "employee": {
      "id": "emp_789",
      "firstName": "John",
      "lastName": "Doe",
      "name": "John Doe",
      "roleId": "role_111",
      "pin": "1234"
    },
    "permissions": {
      "allowPayment": true,
      "allowRefund": false,
      "allowDiscount": true,
      "allowVoid": false,
      "canProcessRefunds": false,
      "canApplyDiscounts": true,
      "canOpenCashDrawer": true,
      "canVoidOrders": false
    }
  },
  "message": "POS configuration retrieved successfully"
}
```

### Error Responses

**400 - Missing Required Fields**
```json
{
  "error": "Email, password, and device code are required"
}
```

**401 - Invalid Credentials**
```json
{
  "error": "Invalid email or password"
}
```

**403 - Account Disabled**
```json
{
  "error": "Account is disabled"
}
```

**403 - No Active Tenants**
```json
{
  "error": "No active tenants found for this user"
}
```

**404 - Device Not Found**
```json
{
  "error": "Device not found or you don't have access to it"
}
```

**500 - Server Error**
```json
{
  "error": "Failed to get POS configuration",
  "details": "Error message"
}
```

## Configuration Structure

### What to Save on POS Client

Save the entire `config` object from the response:

```typescript
interface POSConfig {
  // Authentication (use these for all API calls)
  tenantId: string        // Required in all POS API calls
  apiKey: string          // Required in X-API-Key header
  
  // Tenant info
  tenant: {
    id: string
    name: string
    slug: string
    status: string
  }
  
  // Device info
  device: {
    id: string
    code: string
    name: string
    isOnline: boolean
    lastHeartbeatAt: string | null
  }
  
  // Store info (for receipts, tax calculation)
  store: {
    id: string
    name: string
    address: string | null
    city: string | null
    state: string | null
    zipCode: string | null
    country: string | null
    phone: string | null
    email: string | null
    taxRate: number        // Use for calculating tax
    currency: string       // Use for formatting prices
    timezone: string | null
  }
  
  // Employee info (for tracking who made the sale)
  employee: {
    id: string
    firstName: string
    lastName: string
    name: string
    roleId: string
    pin: string | null     // For quick login
  }
  
  // Permissions (what this device/employee can do)
  permissions: {
    // Device level
    allowPayment: boolean
    allowRefund: boolean
    allowDiscount: boolean
    allowVoid: boolean
    
    // Employee level
    canProcessRefunds: boolean
    canApplyDiscounts: boolean
    canOpenCashDrawer: boolean
    canVoidOrders: boolean
  }
}
```

## Usage Examples

### 1. cURL Example

```bash
curl -X POST http://localhost:3000/api/pos/v1/auth/setup \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "password123",
    "deviceCode": "POS01"
  }'
```

### 2. JavaScript/TypeScript Example

```typescript
async function setupPOS(email: string, password: string, deviceCode: string) {
  const response = await fetch('http://localhost:3000/api/pos/v1/auth/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, deviceCode })
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error)
  }

  const data = await response.json()
  
  // Save configuration securely
  await saveConfig(data.config)
  
  return data.config
}

// Save to secure storage
async function saveConfig(config: POSConfig) {
  // Mobile: Use SecureStore
  // await SecureStore.setItemAsync('pos_config', JSON.stringify(config))
  
  // Web: Use encrypted localStorage
  localStorage.setItem('pos_config', JSON.stringify(config))
  
  // Desktop: Use electron-store with encryption
  // store.set('pos_config', config)
}
```

### 3. React Component Example

```typescript
import React, { useState } from 'react'

export default function POSSetup() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [deviceCode, setDeviceCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      const response = await fetch('/api/pos/v1/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, deviceCode })
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error)
      }

      const { config } = await response.json()
      
      // Save configuration
      localStorage.setItem('pos_config', JSON.stringify(config))
      
      // Show success message
      alert(`Setup complete! Device: ${config.device.name}`)
      
      // Redirect to POS main screen
      window.location.href = '/pos'
      
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Setup failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSetup} className="space-y-4 p-8 max-w-md mx-auto">
      <h1 className="text-2xl font-bold">POS Setup</h1>
      
      <div>
        <label className="block text-sm font-medium mb-1">Email</label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full p-2 border rounded"
          placeholder="user@example.com"
          required
        />
      </div>
      
      <div>
        <label className="block text-sm font-medium mb-1">Password</label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full p-2 border rounded"
          placeholder="Enter password"
          required
        />
      </div>
      
      <div>
        <label className="block text-sm font-medium mb-1">Device Code</label>
        <input
          type="text"
          value={deviceCode}
          onChange={(e) => setDeviceCode(e.target.value.toUpperCase())}
          className="w-full p-2 border rounded"
          placeholder="POS01"
          required
        />
      </div>
      
      {error && (
        <div className="bg-red-50 text-red-600 p-3 rounded">
          {error}
        </div>
      )}
      
      <button
        type="submit"
        disabled={loading}
        className="w-full bg-blue-600 text-white p-2 rounded hover:bg-blue-700 disabled:opacity-50"
      >
        {loading ? 'Setting up...' : 'Setup POS'}
      </button>
    </form>
  )
}
```

### 4. Using Saved Config for API Calls

```typescript
// Load saved config
const configStr = localStorage.getItem('pos_config')
if (!configStr) {
  // Redirect to setup
  window.location.href = '/pos-setup'
  return
}

const config = JSON.parse(configStr)

// All POS API calls use tenantId and apiKey
const response = await fetch(
  `http://localhost:3000/api/pos/v1/sync/master?tenantId=${config.tenantId}`,
  {
    headers: {
      'X-API-Key': config.apiKey
    }
  }
)

const masterData = await response.json()
```

## How It Works

```
┌─────────────────────────────────────────────────────────────┐
│                      Setup Flow                              │
└─────────────────────────────────────────────────────────────┘

1. User Input:
   ├─ Email: user@example.com
   ├─ Password: password123
   └─ Device Code: POS01
   
2. API Validates:
   ├─ ✓ User credentials (bcrypt)
   ├─ ✓ User is active
   └─ ✓ User has active tenants
   
3. API Searches:
   ├─ Searches ALL user's tenants
   ├─ Finds device with matching code
   ├─ Finds employee record
   └─ Verifies access permissions
   
4. API Returns:
   ├─ ✓ Tenant ID
   ├─ ✓ API Key
   ├─ ✓ Device info
   ├─ ✓ Store settings
   ├─ ✓ Employee info
   └─ ✓ Permissions
   
5. Client Saves:
   ├─ Save entire config to secure storage
   ├─ Use tenantId + apiKey for all requests
   └─ No more username/password needed!
```

## Security Considerations

### 1. Password Security
- ✅ Passwords hashed with bcrypt
- ✅ Plaintext passwords never stored
- ✅ Password validation on every request

### 2. API Key Security
- ✅ API keys hashed (SHA-256) in database
- ✅ API keys only returned during setup
- ✅ Use HTTPS in production

### 3. Access Control
- ✅ Multi-tenant isolation
- ✅ Device-level permissions
- ✅ Employee-level permissions
- ✅ Active status validation

### 4. Secure Storage

**Mobile (React Native)**:
```typescript
import * as SecureStore from 'expo-secure-store'

await SecureStore.setItemAsync('pos_config', JSON.stringify(config))
```

**Web (Production)**:
```typescript
import CryptoJS from 'crypto-js'

const encrypted = CryptoJS.AES.encrypt(
  JSON.stringify(config),
  process.env.ENCRYPTION_KEY!
).toString()

localStorage.setItem('pos_config', encrypted)
```

**Desktop (Electron)**:
```typescript
import Store from 'electron-store'

const store = new Store({
  encryptionKey: process.env.ENCRYPTION_KEY
})

store.set('pos_config', config)
```

## Testing

### Test Valid Credentials

```bash
curl -X POST http://localhost:3000/api/pos/v1/auth/setup \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "password123",
    "deviceCode": "POS01"
  }'
```

Expected: 200 OK with complete config

### Test Invalid Credentials

```bash
curl -X POST http://localhost:3000/api/pos/v1/auth/setup \
  -H "Content-Type: application/json" \
  -d '{
    "email": "wrong@example.com",
    "password": "wrong",
    "deviceCode": "POS01"
  }'
```

Expected: 401 Unauthorized

### Test Non-existent Device

```bash
curl -X POST http://localhost:3000/api/pos/v1/auth/setup \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "password123",
    "deviceCode": "INVALID"
  }'
```

Expected: 404 Not Found

### Test Missing Fields

```bash
curl -X POST http://localhost:3000/api/pos/v1/auth/setup \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com"
  }'
```

Expected: 400 Bad Request

## Permissions System

The saved configuration includes two levels of permissions:

### Device Permissions
- `allowPayment`: Can process payments
- `allowRefund`: Can process refunds
- `allowDiscount`: Can apply discounts
- `allowVoid`: Can void orders

### Employee Permissions
- `canProcessRefunds`: Employee can do refunds
- `canApplyDiscounts`: Employee can give discounts
- `canOpenCashDrawer`: Employee can open drawer
- `canVoidOrders`: Employee can void orders

**Combined Check Example**:
```typescript
const config = JSON.parse(localStorage.getItem('pos_config'))

// Check both device AND employee permissions
if (!config.permissions.allowRefund || !config.permissions.canProcessRefunds) {
  alert('Refunds not authorized for this device/employee')
  return
}

// Process refund...
```

## Common Issues

### Issue: "Device not found"

**Causes**:
- Device code doesn't exist
- Device is disabled
- Employee not assigned to device
- Device is in different tenant

**Solution**: Check device code and ask admin to verify device setup

### Issue: "Invalid credentials"

**Causes**:
- Wrong email/password
- User account disabled

**Solution**: Verify credentials or contact admin

### Issue: "No active tenants"

**Causes**:
- User not assigned to any tenant
- All tenants are inactive/suspended

**Solution**: Contact admin to assign user to tenant

## Summary

This endpoint provides **everything** needed for POS setup in **ONE API call**:

✅ **Simple Input**: Just email, password, device code  
✅ **Complete Output**: All config data in one response  
✅ **No Session Needed**: Returns API key for future requests  
✅ **Multi-Tenant**: Searches all user's tenants automatically  
✅ **Secure**: Bcrypt passwords, hashed API keys, permission checks  
✅ **Production Ready**: Error handling, validation, logging  
✅ **Auto Heartbeat**: Updates device status on successful auth  

**Workflow**: One request → Save config → Start using POS! 🎉

## Next Steps

After successful setup:

1. ✅ Save config to secure storage
2. ✅ Use `tenantId` + `apiKey` for all POS API calls
3. ✅ No more username/password needed
4. ✅ Start syncing master data
5. ✅ Begin processing orders

See [POS_API_AUTHENTICATION.md](./POS_API_AUTHENTICATION.md) for full API reference.
