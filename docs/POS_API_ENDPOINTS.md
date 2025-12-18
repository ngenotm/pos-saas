# POS API Endpoint Reference

## Setup Endpoint

### ✅ Correct URL
```
POST /api/pos/v1/auth/setup
```

### ❌ Common Mistakes

```
POST /api/pos/v1/auth/setup/   ❌ Trailing slash causes 404
POST /api/pos/v1/auth/setup.   ❌ Extra dot
POST /api/pos/v1/auth/setups   ❌ Typo
```

## Usage Examples

### JavaScript/TypeScript
```typescript
const response = await fetch('/api/pos/v1/auth/setup', {  // ✅ No trailing slash
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    email: 'user@example.com',
    password: 'password123',
    deviceCode: 'POS-001'
  })
})
```

### curl (PowerShell)
```powershell
curl -X POST http://localhost:3000/api/pos/v1/auth/setup `
  -H "Content-Type: application/json" `
  -d "{`"email`":`"user@example.com`",`"password`":`"pass123`",`"deviceCode`":`"POS-001`"}"
```

### Invoke-RestMethod (PowerShell)
```powershell
$body = @{
    email = "user@example.com"
    password = "password123"
    deviceCode = "POS-001"
} | ConvertTo-Json

Invoke-RestMethod `
    -Uri "http://localhost:3000/api/pos/v1/auth/setup" `
    -Method Post `
    -ContentType "application/json" `
    -Body $body
```

## All POS API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/pos/v1/auth/setup` | Initial device setup |
| POST | `/api/pos/v1/auth/device` | Device authentication |
| POST | `/api/pos/v1/auth/employee/login` | Employee login |

### Products
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/pos/v1/products` | List all products |
| GET | `/api/pos/v1/products/barcode/{code}` | Get product by barcode |

### Orders
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/pos/v1/orders` | List orders |
| POST | `/api/pos/v1/orders` | Create order |
| GET | `/api/pos/v1/orders/{id}` | Get order details |
| POST | `/api/pos/v1/orders/{id}/void` | Void an order |

### Device Management
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/pos/v1/devices/heartbeat` | Update device status |

### Sync
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/pos/v1/sync/orders` | Sync offline orders |

## Next.js Trailing Slash Configuration

The project is configured with `trailingSlash: false`, which means:
- ✅ `/api/pos/v1/auth/setup` works
- ❌ `/api/pos/v1/auth/setup/` redirects or returns 404

To change this behavior, update `next.config.ts`:

```typescript
const nextConfig: NextConfig = {
  trailingSlash: false, // Default - no trailing slash
  // OR
  trailingSlash: true,  // Require trailing slash on all routes
}
```

## Troubleshooting

### 404 Error
**Problem:** `POST /api/pos/v1/auth/setup/ 404`

**Causes:**
1. ❌ Trailing slash in URL
2. ❌ Wrong HTTP method (GET instead of POST)
3. ❌ Typo in endpoint path
4. ❌ Dev server not running

**Solutions:**
1. ✅ Remove trailing slash: `/api/pos/v1/auth/setup`
2. ✅ Verify HTTP method is POST
3. ✅ Check spelling carefully
4. ✅ Restart dev server: `npm run dev`

### CORS Error
**Problem:** "CORS policy: No 'Access-Control-Allow-Origin' header"

**Solution:** The endpoint has CORS headers configured. Make sure:
1. ✅ Request includes `Content-Type: application/json` header
2. ✅ OPTIONS preflight request succeeds first
3. ✅ Using correct URL (no trailing slash)

### 400 Bad Request
**Problem:** Missing required fields

**Solution:** Ensure all three fields are present:
```json
{
  "email": "required",
  "password": "required", 
  "deviceCode": "required"
}
```

The API will now return which fields are missing:
```json
{
  "error": "Email, password, and device code are required",
  "missing": ["email"],
  "received": {
    "email": false,
    "password": true,
    "deviceCode": true
  }
}
```

### 401 Unauthorized
**Problem:** Invalid credentials

**Causes:**
- ❌ Wrong email or password
- ❌ User doesn't exist
- ❌ Password mismatch

**Solution:** Verify credentials in database

### 403 Forbidden
**Problem:** Access denied

**Causes:**
- ❌ User account is disabled (`isActive = false`)
- ❌ User has no active tenant memberships

**Solution:** Activate account or add tenant membership

### 404 Device Not Found
**Problem:** "Device not found or you don't have access to it"

**Causes:**
- ❌ Device code doesn't exist in any tenant
- ❌ Device is inactive (`isActive = false`)
- ❌ Employee not authorized for device (check `allowedUserIds`)

**Solution:** 
1. Check device exists: `SELECT * FROM "PosDevice" WHERE "deviceCode" = 'POS-001'`
2. Check employee access
3. Verify device is active

## Testing Tools

### 1. Browser Test Page
```
http://localhost:3000/test-pos-setup.html
```
Interactive form to test the endpoint

### 2. PowerShell Test Script
```powershell
.\test-pos-setup.ps1
```
Edit the script first with your test data

### 3. curl Command
Quick test from terminal:
```bash
curl -X POST http://localhost:3000/api/pos/v1/auth/setup \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"pass123","deviceCode":"POS-001"}'
```

## Response Format

### Success (200)
```json
{
  "success": true,
  "config": {
    "tenantId": "tenant_123",
    "apiKey": "pos_abc123...",
    "tenant": { /* tenant info */ },
    "device": { /* complete device config */ },
    "store": { /* store info */ },
    "employee": { /* employee info */ },
    "permissions": { /* combined permissions */ }
  },
  "message": "POS configuration retrieved successfully"
}
```

### Error (4xx/5xx)
```json
{
  "error": "Error message here",
  "details": "Additional error details",
  "missing": ["field1", "field2"]  // Only for 400 errors
}
```

## Related Documentation
- [POS Setup API Documentation](./POS_SETUP_API.md)
- [POS Setup API Implementation](./POS_SETUP_API_IMPLEMENTATION.md)
- [POS Device Complete Config](./POS_DEVICE_COMPLETE_CONFIG.md)
- [POS Setup API Test Guide](./POS_SETUP_API_TEST_GUIDE.md)
- [POS Setup API CORS Fix](./POS_SETUP_API_CORS_FIX.md)
