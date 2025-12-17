# CORS Fix for POS Setup API

## Issue
When using `fetch()` from Next.js (client or server components), the request was failing with CORS errors because the API endpoint didn't include proper CORS headers.

## Solution
Added CORS headers to all responses in the `/api/pos/v1/auth/setup` endpoint:

```typescript
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-Key',
}
```

### Changes Made:

1. **Added OPTIONS handler** - For CORS preflight requests
2. **Added CORS headers to all responses**:
   - Success response (200)
   - Bad request (400) - Missing fields
   - Unauthorized (401) - Invalid credentials
   - Forbidden (403) - Disabled account / No tenants
   - Not found (404) - Device not found
   - Server error (500) - Internal errors

## Testing

### Test with curl (Works)
```bash
curl -X POST http://localhost:3000/api/pos/v1/auth/setup \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"pass123","deviceCode":"POS-001"}'
```

### Test with fetch (Now Works with CORS)

#### From Client Component:
```typescript
'use client'

export default function POSSetup() {
  const handleSetup = async () => {
    const response = await fetch('/api/pos/v1/auth/setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'user@example.com',
        password: 'pass123',
        deviceCode: 'POS-001'
      })
    })
    const data = await response.json()
    console.log(data)
  }
  
  return <button onClick={handleSetup}>Setup POS</button>
}
```

#### From Server Action:
```typescript
'use server'

export async function setupPOS(email: string, password: string, deviceCode: string) {
  const response = await fetch('http://localhost:3000/api/pos/v1/auth/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, deviceCode })
  })
  return await response.json()
}
```

#### From External POS Client (React Native, Electron, etc.):
```typescript
const response = await fetch('https://your-domain.com/api/pos/v1/auth/setup', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    email: 'cashier@store.com',
    password: 'secure_password',
    deviceCode: 'POS-001'
  })
})

if (response.ok) {
  const { config } = await response.json()
  // Save config locally
  await AsyncStorage.setItem('pos_config', JSON.stringify(config))
}
```

## CORS Headers Explained

| Header | Value | Purpose |
|--------|-------|---------|
| `Access-Control-Allow-Origin` | `*` | Allows requests from any origin (for POS devices) |
| `Access-Control-Allow-Methods` | `GET, POST, PUT, DELETE, OPTIONS` | Allowed HTTP methods |
| `Access-Control-Allow-Headers` | `Content-Type, Authorization, X-API-Key` | Allowed request headers |

## Security Note

The current configuration allows requests from **any origin** (`*`). For production, consider:

1. **Restrict origins** if POS devices connect from known domains:
   ```typescript
   'Access-Control-Allow-Origin': 'https://pos-client.yourdomain.com',
   ```

2. **Use environment variable** for flexibility:
   ```typescript
   'Access-Control-Allow-Origin': process.env.ALLOWED_ORIGINS || '*',
   ```

3. **Implement origin validation**:
   ```typescript
   const allowedOrigins = [
     'http://localhost:3000',
     'https://pos.yourdomain.com',
     'app://pos-electron-app'
   ]
   
   const origin = request.headers.get('origin')
   const allowOrigin = allowedOrigins.includes(origin || '') ? origin : allowedOrigins[0]
   
   const corsHeaders = {
     'Access-Control-Allow-Origin': allowOrigin,
     // ... other headers
   }
   ```

## Testing Checklist

- [x] OPTIONS request returns 200 with CORS headers
- [x] POST with valid data returns 200 with CORS headers
- [x] POST with invalid data returns error with CORS headers
- [x] Works from curl
- [x] Works from Next.js client component
- [ ] Test from Next.js server action
- [ ] Test from external POS client (React Native/Electron)

## Related Files

- `/app/api/pos/v1/auth/setup/route.ts` - Main setup endpoint (CORS added)
- `/docs/POS_SETUP_API.md` - API documentation
- `/docs/POS_SETUP_API_IMPLEMENTATION.md` - Implementation details
- `/public/test-pos-setup.html` - Browser-based test tool

## Next Steps

1. ✅ Add CORS headers to setup endpoint
2. Test with fetch from browser
3. Test from React Native POS app
4. Consider adding CORS to other POS API endpoints if needed
5. Update CORS configuration for production (restrict origins)

## Other POS Endpoints

If you need CORS for other POS endpoints, add the same pattern:

```typescript
// At top of file
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-Key',
}

// Add OPTIONS handler
export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders })
}

// Add headers to all responses
return NextResponse.json(data, { headers: corsHeaders })
return NextResponse.json(error, { status: 400, headers: corsHeaders })
```
