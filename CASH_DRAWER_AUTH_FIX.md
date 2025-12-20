# Cash Drawer Sessions API - Authentication Fix

## Issue
When attempting to create a cash drawer session using POS API key authentication with cURL, the API returned:
```json
{
  "error": "Unauthorized"
}
```

## Root Cause
The Cash Drawer Sessions API (`/api/tenant/cash-drawer-sessions`) was only supporting browser session-based authentication (`getServerSession`), but not API key authentication (`X-API-Key` header) which is used by POS devices.

## Solution
Updated both GET and POST endpoints to support dual authentication methods:
1. **POS API Key** (for POS devices and integrations)
2. **Session Token** (for web dashboard)

## Changes Made

### 1. Updated Imports

**File:** `app/api/tenant/cash-drawer-sessions/route.ts`

```typescript
// Added NextRequest type and POS authentication helpers
import { NextResponse, NextRequest } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"
import { authenticatePosDevice } from "@/lib/pos-api-auth"        // ✅ Added
import { getTenantClientForPOS } from "@/lib/tenant-context"      // ✅ Added
```

### 2. Updated GET Function Signature

```typescript
// Changed from Request to NextRequest
export async function GET(req: NextRequest) {  // ✅ Changed
```

### 3. Added Dual Authentication to GET

**Before:**
```typescript
export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(req.url)
    // ... rest of code
```

**After:**
```typescript
export async function GET(req: NextRequest) {
  try {
    let tenantId: string | null = null
    let userId: string | null = null
    let tenantDb: any = null

    // Get query parameters
    const { searchParams } = new URL(req.url)
    
    // Check for POS API key authentication
    const apiKey = req.headers.get('x-api-key')
    const queryTenantId = searchParams.get('tenantId')

    if (apiKey && apiKey.startsWith('pos_')) {
      // POS Device Authentication
      if (!queryTenantId) {
        return NextResponse.json(
          { error: 'tenantId query parameter is required for POS API key authentication' },
          { status: 400 }
        )
      }

      const auth = await authenticatePosDevice(req, queryTenantId)
      
      if (!auth.success) {
        return NextResponse.json(
          { error: auth.error || 'POS authentication failed' },
          { status: auth.statusCode || 401 }
        )
      }

      tenantId = queryTenantId
      tenantDb = await getTenantClientForPOS(tenantId)
    } else {
      // Session authentication
      const session = await getServerSession(authOptions)
      
      if (!session?.user?.id) {
        return NextResponse.json(
          { error: "Unauthorized" },
          { status: 401 }
        )
      }

      userId = session.user.id
      tenantId = session.user.tenantId || null
      
      if (!tenantId) {
        return NextResponse.json(
          { error: "No tenant selected" },
          { status: 400 }
        )
      }

      tenantDb = await getTenantClient(userId, tenantId)
    }

    // ... rest of code uses tenantDb
```

### 4. Updated POST Function

Same dual authentication pattern applied to the POST endpoint:

```typescript
export async function POST(req: NextRequest) {
  try {
    let tenantId: string | null = null
    let userId: string | null = null
    let tenantDb: any = null

    // Check for POS API key authentication
    const apiKey = req.headers.get('x-api-key')
    const { searchParams } = new URL(req.url)
    const queryTenantId = searchParams.get('tenantId')

    if (apiKey && apiKey.startsWith('pos_')) {
      // POS Device Authentication
      if (!queryTenantId) {
        return NextResponse.json(
          { error: 'tenantId query parameter is required for POS API key authentication' },
          { status: 400 }
        )
      }

      const auth = await authenticatePosDevice(req, queryTenantId)
      
      if (!auth.success) {
        return NextResponse.json(
          { error: auth.error || 'POS authentication failed' },
          { status: auth.statusCode || 401 }
        )
      }

      tenantId = queryTenantId
      tenantDb = await getTenantClientForPOS(tenantId)
    } else {
      // Session authentication
      const session = await getServerSession(authOptions)
      
      if (!session?.user?.id) {
        return NextResponse.json(
          { error: "Unauthorized" },
          { status: 401 }
        )
      }

      userId = session.user.id
      tenantId = session.user.tenantId || null
      
      if (!tenantId) {
        return NextResponse.json(
          { error: "No tenant selected" },
          { status: 400 }
        )
      }

      tenantDb = await getTenantClient(userId, tenantId)
    }

    // ... rest of POST logic
```

## Authentication Flow

### POS API Key Authentication (New)
```
1. Check for X-API-Key header with pos_ prefix
2. Require tenantId query parameter
3. Call authenticatePosDevice(req, tenantId)
4. If auth succeeds, use getTenantClientForPOS(tenantId)
5. Proceed with database operations
```

### Session Token Authentication (Existing)
```
1. If no API key, check for session
2. Extract tenantId from session.user.tenantId
3. Use getTenantClient(userId, tenantId)
4. Proceed with database operations
```

## Request Examples

### ✅ Correct: Using API Key (POS Devices)
```bash
curl -X POST "http://localhost:3000/api/tenant/cash-drawer-sessions?tenantId=cmj9t03s7000d80uusxhhr92u" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: pos_d8e8c0e7124b669f5a81e0c6d18480d5d09c291f83dbe6421d25894eb0d1af8e" \
  -d '{
    "storeId": "store-uuid",
    "employeeId": "employee-uuid",
    "openingFloat": 200.00
  }'
```

### ✅ Correct: Using Session Token (Web Dashboard)
```bash
curl -X POST http://localhost:3000/api/tenant/cash-drawer-sessions \
  -H "Content-Type: application/json" \
  -H "Cookie: next-auth.session-token=YOUR_SESSION_TOKEN" \
  -d '{
    "storeId": "store-uuid",
    "employeeId": "employee-uuid",
    "openingFloat": 200.00
  }'
```

### ❌ Wrong: Missing tenantId Query Parameter
```bash
curl -X POST http://localhost:3000/api/tenant/cash-drawer-sessions \
  -H "X-API-Key: pos_xxx"
# Returns: { "error": "tenantId query parameter is required for POS API key authentication" }
```

## Error Responses

### 400 - Missing tenantId (API Key Auth)
```json
{
  "error": "tenantId query parameter is required for POS API key authentication"
}
```

### 401 - Invalid API Key
```json
{
  "error": "POS authentication failed"
}
```

### 401 - No Authentication
```json
{
  "error": "Unauthorized"
}
```

### 400 - No Tenant Selected (Session Auth)
```json
{
  "error": "No tenant selected"
}
```

## Benefits

1. **POS Device Support**: POS devices can now create and manage cash drawer sessions
2. **Consistency**: Matches authentication pattern used in other POS APIs
3. **Backward Compatible**: Existing web dashboard sessions still work
4. **Secure**: Uses established `authenticatePosDevice` function with proper validation
5. **Flexible**: Automatically detects and handles appropriate auth method

## Testing

### Test with API Key
```bash
# Set variables
API_KEY="pos_d8e8c0e7124b669f5a81e0c6d18480d5d09c291f83dbe6421d25894eb0d1af8e"
TENANT_ID="cmj9t03s7000d80uusxhhr92u"

# Get store and employee IDs
STORE_ID=$(curl -s "http://localhost:3000/api/tenant/stores?tenantId=$TENANT_ID" \
  -H "X-API-Key: $API_KEY" | jq -r '.stores[0].id')

EMPLOYEE_ID=$(curl -s "http://localhost:3000/api/tenant/employees?tenantId=$TENANT_ID" \
  -H "X-API-Key: $API_KEY" | jq -r '.employees[0].id')

# Create session
curl -X POST "http://localhost:3000/api/tenant/cash-drawer-sessions?tenantId=$TENANT_ID" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: $API_KEY" \
  -d "{
    \"storeId\": \"$STORE_ID\",
    \"employeeId\": \"$EMPLOYEE_ID\",
    \"openingFloat\": 200.00
  }"
```

### Test with Session Token
```bash
# From browser console, get session token
# Then test with cURL

curl -X POST http://localhost:3000/api/tenant/cash-drawer-sessions \
  -H "Content-Type: application/json" \
  -H "Cookie: next-auth.session-token=YOUR_TOKEN" \
  -d '{
    "storeId": "store-uuid",
    "employeeId": "employee-uuid",
    "openingFloat": 200.00
  }'
```

## Files Modified
- `app/api/tenant/cash-drawer-sessions/route.ts` - Added dual authentication support to GET and POST endpoints

## Related Documentation
- `CASH_DRAWER_CREATE_CURL.md` - cURL examples (already updated)
- `CASH_DRAWER_CURL_UPDATE.md` - Authentication pattern documentation
- `CASH_DRAWER_SESSIONS_API.md` - Complete API reference
- `lib/pos-api-auth.ts` - POS authentication helper functions

## Validation
✅ No TypeScript errors
✅ Uses NextRequest type correctly
✅ Handles tenantId nullable type properly
✅ Follows same pattern as other POS APIs
✅ Backward compatible with existing sessions

## Next Steps
1. Test with actual POS device
2. Verify API key authentication works end-to-end
3. Test session authentication still works in web dashboard
4. Monitor for any authentication issues in production
