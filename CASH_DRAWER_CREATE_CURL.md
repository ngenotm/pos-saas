# Cash Drawer Session - Create API cURL Examples

## Endpoint
```
POST /api/tenant/cash-drawer-sessions
```

## Authentication Methods

### Method 1: POS API Key (Recommended for POS Devices)
Use `X-API-Key` header with tenant ID as query parameter

### Method 2: Session Token (For Web Dashboard)
Use browser session cookie

---

## Required Fields
- `storeId` (string) - The ID of the store
- `employeeId` (string) - The ID of the employee opening the session
- `openingFloat` (number) - The starting cash amount in the drawer

## Optional Fields
- `posDeviceId` (string, optional) - The POS device ID
- `notes` (string, optional) - Any notes about the session

---

## Example 1: Basic Session (POS API Key Authentication)

```bash
curl -X POST "http://localhost:3000/api/tenant/cash-drawer-sessions?tenantId=cmj9t03s7000d80uusxhhr92u" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: pos_d8e8c0e7124b669f5a81e0c6d18480d5d09c291f83dbe6421d25894eb0d1af8e" \
  -d '{
    "storeId": "store-uuid-here",
    "employeeId": "employee-uuid-here",
    "openingFloat": 200.00
  }'
```

## Example 2: With POS Device (API Key)

```bash
curl -X POST "http://localhost:3000/api/tenant/cash-drawer-sessions?tenantId=cmj9t03s7000d80uusxhhr92u" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: pos_d8e8c0e7124b669f5a81e0c6d18480d5d09c291f83dbe6421d25894eb0d1af8e" \
  -d '{
    "storeId": "store-uuid-here",
    "employeeId": "employee-uuid-here",
    "posDeviceId": "pos-device-uuid-here",
    "openingFloat": 200.00
  }'
```

## Example 3: With Notes (API Key)

```bash
curl -X POST "http://localhost:3000/api/tenant/cash-drawer-sessions?tenantId=cmj9t03s7000d80uusxhhr92u" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: pos_d8e8c0e7124b669f5a81e0c6d18480d5d09c291f83dbe6421d25894eb0d1af8e" \
  -d '{
    "storeId": "store-uuid-here",
    "employeeId": "employee-uuid-here",
    "posDeviceId": "pos-device-uuid-here",
    "openingFloat": 250.00,
    "notes": "Morning shift - extra change needed for weekend"
  }'
```

## Example 4: Web Dashboard (Session Token)

```bash
curl -X POST http://localhost:3000/api/tenant/cash-drawer-sessions \
  -H "Content-Type: application/json" \
  -H "Cookie: next-auth.session-token=YOUR_SESSION_TOKEN" \
  -d '{
    "storeId": "store-uuid-here",
    "employeeId": "employee-uuid-here",
    "openingFloat": 200.00
  }'
```

## Example 5: PowerShell with API Key (Windows)

```powershell
$headers = @{
    "Content-Type" = "application/json"
    "X-API-Key" = "pos_d8e8c0e7124b669f5a81e0c6d18480d5d09c291f83dbe6421d25894eb0d1af8e"
}

$body = @{
    storeId = "store-uuid-here"
    employeeId = "employee-uuid-here"
    posDeviceId = "pos-device-uuid-here"
    openingFloat = 200.00
    notes = "Morning shift"
} | ConvertTo-Json

$tenantId = "cmj9t03s7000d80uusxhhr92u"
Invoke-RestMethod -Uri "http://localhost:3000/api/tenant/cash-drawer-sessions?tenantId=$tenantId" `
    -Method Post `
    -Headers $headers `
    -Body $body
```

## Example 6: PowerShell with Session Token (Windows)

```powershell
$headers = @{
    "Content-Type" = "application/json"
    "Cookie" = "next-auth.session-token=YOUR_SESSION_TOKEN"
}

$body = @{
    storeId = "store-uuid-here"
    employeeId = "employee-uuid-here"
    openingFloat = 200.00
} | ConvertTo-Json

Invoke-RestMethod -Uri "http://localhost:3000/api/tenant/cash-drawer-sessions" `
    -Method Post `
    -Headers $headers `
    -Body $body
```

## Example 7: JavaScript/Fetch (POS Device)

```javascript
const tenantId = 'cmj9t03s7000d80uusxhhr92u'
const apiKey = 'pos_d8e8c0e7124b669f5a81e0c6d18480d5d09c291f83dbe6421d25894eb0d1af8e'

const response = await fetch(`/api/tenant/cash-drawer-sessions?tenantId=${tenantId}`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-API-Key': apiKey
  },
  body: JSON.stringify({
    storeId: 'store-uuid-here',
    employeeId: 'employee-uuid-here',
    posDeviceId: 'pos-device-uuid-here',
    openingFloat: 200.00,
    notes: 'Morning shift'
  })
})

const data = await response.json()
console.log(data)
```

## Example 8: JavaScript/Fetch (Web Dashboard)

```javascript
const response = await fetch('/api/tenant/cash-drawer-sessions', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    storeId: 'store-uuid-here',
    employeeId: 'employee-uuid-here',
    openingFloat: 200.00
  })
})

const data = await response.json()
console.log(data)
```

---

## Success Response (201 Created)

```json
{
  "success": true,
  "data": {
    "id": "session-uuid",
    "sessionNumber": "CDS-2025-001",
    "storeId": "store-uuid",
    "posDeviceId": "pos-device-uuid",
    "employeeId": "employee-uuid",
    "openingFloat": 200.00,
    "closingFloat": null,
    "totalCashSales": 0,
    "totalCashIn": 0,
    "totalCashOut": 0,
    "totalRefunds": 0,
    "totalCardSales": 0,
    "totalOtherSales": 0,
    "cashVariance": null,
    "expectedFloat": null,
    "isOpen": true,
    "openedAt": "2025-12-19T10:30:00.000Z",
    "closedAt": null,
    "notes": "Morning shift",
    "createdAt": "2025-12-19T10:30:00.000Z",
    "updatedAt": "2025-12-19T10:30:00.000Z",
    "store": {
      "id": "store-uuid",
      "name": "Main Store"
    },
    "posDevice": {
      "id": "pos-device-uuid",
      "deviceCode": "POS-001",
      "deviceName": "Main Register"
    },
    "employee": {
      "id": "employee-uuid",
      "firstName": "John",
      "lastName": "Doe"
    },
    "actions": [
      {
        "id": "action-uuid",
        "actionType": "OPEN_SHIFT",
        "amount": 200.00,
        "notes": "Session opened",
        "createdAt": "2025-12-19T10:30:00.000Z"
      }
    ]
  }
}
```

## Error Responses

### 400 - Missing Required Fields
```json
{
  "error": "Missing required fields: storeId, employeeId, openingFloat"
}
```

### 401 - Unauthorized
```json
{
  "error": "Unauthorized"
}
```

### 409 - Conflict (Employee/Device Already Has Open Session)
```json
{
  "error": "Employee or device already has an open cash drawer session",
  "existingSession": {
    "id": "existing-session-uuid",
    "sessionNumber": "CDS-2025-001",
    "isOpen": true,
    "openedAt": "2025-12-19T08:00:00.000Z"
  }
}
```

### 500 - Internal Server Error
```json
{
  "error": "Failed to create cash drawer session"
}
```

---

## How to Get Required IDs

### Using API Key (POS Devices)

#### 1. Get Store ID
```bash
curl -X GET "http://localhost:3000/api/tenant/stores?tenantId=cmj9t03s7000d80uusxhhr92u" \
  -H "X-API-Key: pos_d8e8c0e7124b669f5a81e0c6d18480d5d09c291f83dbe6421d25894eb0d1af8e"
```

#### 2. Get Employee ID
```bash
curl -X GET "http://localhost:3000/api/tenant/employees?tenantId=cmj9t03s7000d80uusxhhr92u" \
  -H "X-API-Key: pos_d8e8c0e7124b669f5a81e0c6d18480d5d09c291f83dbe6421d25894eb0d1af8e"
```

#### 3. Get POS Device ID
```bash
curl -X GET "http://localhost:3000/api/pos/v1/devices?tenantId=cmj9t03s7000d80uusxhhr92u" \
  -H "X-API-Key: pos_d8e8c0e7124b669f5a81e0c6d18480d5d09c291f83dbe6421d25894eb0d1af8e"
```

### Using Session Token (Web Dashboard)

#### 1. Get Store ID
```bash
curl http://localhost:3000/api/tenant/stores \
  -H "Cookie: next-auth.session-token=YOUR_SESSION_TOKEN"
```

#### 2. Get Employee ID
```bash
curl http://localhost:3000/api/tenant/employees \
  -H "Cookie: next-auth.session-token=YOUR_SESSION_TOKEN"
```

#### 3. Get POS Device ID
```bash
curl http://localhost:3000/api/tenant/pos-devices \
  -H "Cookie: next-auth.session-token=YOUR_SESSION_TOKEN"
```

---

## How to Get API Key & Tenant ID

### Get API Key (for POS devices)
1. Login to dashboard
2. Go to Settings > API Tokens
3. Generate new POS API token
4. Copy the `pos_` prefixed key
5. Store securely in your POS device configuration

### Get Tenant ID
1. Login to dashboard
2. Check URL: `/dashboard?tenantId=YOUR_TENANT_ID`
3. Or get from API response in user session
4. Format: UUID (e.g., `cmj9t03s7000d80uusxhhr92u`)

---

## How to Get Session Token

### Method 1: From Browser DevTools
1. Open your browser DevTools (F12)
2. Go to Application/Storage tab
3. Click on Cookies
4. Find `next-auth.session-token`
5. Copy the value

### Method 2: From Network Tab
1. Open DevTools (F12)
2. Go to Network tab
3. Make any authenticated request
4. Look at Request Headers
5. Copy the Cookie header value

---

## Testing Workflow

### Method A: Using API Key (POS Device Testing)

#### Step 1: Set Variables
```bash
API_KEY="pos_d8e8c0e7124b669f5a81e0c6d18480d5d09c291f83dbe6421d25894eb0d1af8e"
TENANT_ID="cmj9t03s7000d80uusxhhr92u"
```

#### Step 2: Get IDs
```bash
# Get store ID
STORE_ID=$(curl -s "http://localhost:3000/api/tenant/stores?tenantId=$TENANT_ID" \
  -H "X-API-Key: $API_KEY" | jq -r '.stores[0].id')

# Get employee ID
EMPLOYEE_ID=$(curl -s "http://localhost:3000/api/tenant/employees?tenantId=$TENANT_ID" \
  -H "X-API-Key: $API_KEY" | jq -r '.employees[0].id')

echo "Store ID: $STORE_ID"
echo "Employee ID: $EMPLOYEE_ID"
```

#### Step 3: Create Session
```bash
curl -X POST "http://localhost:3000/api/tenant/cash-drawer-sessions?tenantId=$TENANT_ID" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: $API_KEY" \
  -d "{
    \"storeId\": \"$STORE_ID\",
    \"employeeId\": \"$EMPLOYEE_ID\",
    \"openingFloat\": 200.00,
    \"notes\": \"Test session from POS cURL\"
  }" | jq
```

#### Step 4: Verify Session Created
```bash
curl -X GET "http://localhost:3000/api/tenant/cash-drawer-sessions?tenantId=$TENANT_ID" \
  -H "X-API-Key: $API_KEY" | jq '.data[0]'
```

---

### Method B: Using Session Token (Web Dashboard Testing)

#### Step 1: Get IDs
```bash
# Get store ID
STORE_ID=$(curl -s http://localhost:3000/api/tenant/stores \
  -H "Cookie: next-auth.session-token=YOUR_TOKEN" | jq -r '.stores[0].id')

# Get employee ID
EMPLOYEE_ID=$(curl -s http://localhost:3000/api/tenant/employees \
  -H "Cookie: next-auth.session-token=YOUR_TOKEN" | jq -r '.employees[0].id')

echo "Store ID: $STORE_ID"
echo "Employee ID: $EMPLOYEE_ID"
```

#### Step 2: Create Session
```bash
curl -X POST http://localhost:3000/api/tenant/cash-drawer-sessions \
  -H "Content-Type: application/json" \
  -H "Cookie: next-auth.session-token=YOUR_TOKEN" \
  -d "{
    \"storeId\": \"$STORE_ID\",
    \"employeeId\": \"$EMPLOYEE_ID\",
    \"openingFloat\": 200.00,
    \"notes\": \"Test session from cURL\"
  }" | jq
```

#### Step 3: Verify Session Created
```bash
curl http://localhost:3000/api/tenant/cash-drawer-sessions \
  -H "Cookie: next-auth.session-token=YOUR_TOKEN" | jq '.data[0]'
```

---

## Authentication Comparison

| Feature | API Key (POS) | Session Token (Web) |
|---------|---------------|---------------------|
| **Header** | `X-API-Key: pos_xxx` | `Cookie: next-auth.session-token=xxx` |
| **Tenant ID** | Required in query params | From session |
| **Use Case** | POS devices, integrations | Web dashboard |
| **Format** | `?tenantId=xxx` in URL | Automatic from cookie |
| **Security** | Long-lived token | Session-based |

### API Key Request Format
```bash
curl -X POST "http://localhost:3000/api/tenant/cash-drawer-sessions?tenantId=TENANT_ID" \
  -H "X-API-Key: pos_xxx"
```

### Session Token Request Format
```bash
curl -X POST http://localhost:3000/api/tenant/cash-drawer-sessions \
  -H "Cookie: next-auth.session-token=xxx"
```

---

## Notes

1. **Session Numbers**: Auto-generated in format `CDS-YYYY-NNN` (e.g., `CDS-2025-001`)
2. **Duplicate Prevention**: Cannot create multiple open sessions for same employee or device
3. **Auto Action**: Creating a session automatically creates an `OPEN_SHIFT` action
4. **Float Amount**: Opening float should be a positive number (typically 100-500)
5. **Authentication**: Supports both API Key (POS devices) and Session Token (web dashboard)
6. **Tenant Context**: Operations are scoped to the specified tenant ID

## Related Documentation
- `CASH_DRAWER_SESSIONS_API.md` - Complete API reference
- `POS_API_QUICK_REFERENCE.md` - POS system overview
- `CASH_DRAWER_DASHBOARD_PAGES.md` - Dashboard UI documentation
