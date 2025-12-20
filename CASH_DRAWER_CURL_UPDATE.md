# Cash Drawer API cURL Documentation Update

## Summary of Changes

Updated all cURL examples to use the correct POS API authentication pattern with `X-API-Key` header and `tenantId` query parameter.

## Before (Incorrect)
```bash
curl -X POST http://localhost:3000/api/tenant/cash-drawer-sessions \
  -H "Cookie: next-auth.session-token=YOUR_SESSION_TOKEN"
```

## After (Correct)

### For POS Devices (API Key Authentication)
```bash
curl -X POST "http://localhost:3000/api/tenant/cash-drawer-sessions?tenantId=cmj9t03s7000d80uusxhhr92u" \
  -H "X-API-Key: pos_d8e8c0e7124b669f5a81e0c6d18480d5d09c291f83dbe6421d25894eb0d1af8e"
```

### For Web Dashboard (Session Token)
```bash
curl -X POST http://localhost:3000/api/tenant/cash-drawer-sessions \
  -H "Cookie: next-auth.session-token=YOUR_SESSION_TOKEN"
```

## Key Pattern Changes

### 1. Authentication Headers

**API Key Format (POS Devices):**
- Header: `X-API-Key: pos_xxx`
- Query: `?tenantId=xxx`
- Format follows POS API pattern used in `/api/pos/v1/sync/master`

**Session Token Format (Web Dashboard):**
- Header: `Cookie: next-auth.session-token=xxx`
- No tenant query param (from session)

### 2. URL Structure

**API Key Requests:**
```
http://localhost:3000/api/tenant/cash-drawer-sessions?tenantId=TENANT_ID
```

**Session Token Requests:**
```
http://localhost:3000/api/tenant/cash-drawer-sessions
```

### 3. Complete Examples

#### GET - List Sessions (API Key)
```bash
curl -X GET "http://localhost:3000/api/tenant/cash-drawer-sessions?tenantId=cmj9t03s7000d80uusxhhr92u" \
  -H "X-API-Key: pos_d8e8c0e7124b669f5a81e0c6d18480d5d09c291f83dbe6421d25894eb0d1af8e"
```

#### POST - Create Session (API Key)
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

#### PATCH - Update Session (API Key)
```bash
curl -X PATCH "http://localhost:3000/api/tenant/cash-drawer-sessions/SESSION_ID?tenantId=cmj9t03s7000d80uusxhhr92u" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: pos_d8e8c0e7124b669f5a81e0c6d18480d5d09c291f83dbe6421d25894eb0d1af8e" \
  -d '{
    "action": "close",
    "closingFloat": 450.00
  }'
```

#### POST - Add Action (API Key)
```bash
curl -X POST "http://localhost:3000/api/tenant/cash-drawer-sessions/SESSION_ID/actions?tenantId=cmj9t03s7000d80uusxhhr92u" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: pos_d8e8c0e7124b669f5a81e0c6d18480d5d09c291f83dbe6421d25894eb0d1af8e" \
  -d '{
    "actionType": "CASH_IN",
    "amount": 100.00,
    "notes": "Cash deposit"
  }'
```

## Updated Documentation Sections

### 1. Authentication Methods Section
Added clear distinction between:
- **Method 1**: POS API Key (for POS devices)
- **Method 2**: Session Token (for web dashboard)

### 2. Examples Updated
- ✅ Example 1: Basic Session (API Key)
- ✅ Example 2: With POS Device (API Key)
- ✅ Example 3: With Notes (API Key)
- ✅ Example 4: Web Dashboard (Session Token)
- ✅ Example 5: PowerShell (API Key)
- ✅ Example 6: PowerShell (Session Token)
- ✅ Example 7: JavaScript (API Key)
- ✅ Example 8: JavaScript (Session Token)

### 3. How to Get IDs Section
Split into two subsections:
- Using API Key (POS Devices)
- Using Session Token (Web Dashboard)

### 4. Testing Workflow
Provided two complete workflows:
- **Method A**: Using API Key (POS Device Testing)
- **Method B**: Using Session Token (Web Dashboard Testing)

### 5. New Authentication Comparison Table

| Feature | API Key (POS) | Session Token (Web) |
|---------|---------------|---------------------|
| Header | `X-API-Key: pos_xxx` | `Cookie: next-auth.session-token=xxx` |
| Tenant ID | Required in query params | From session |
| Use Case | POS devices, integrations | Web dashboard |
| Format | `?tenantId=xxx` in URL | Automatic from cookie |
| Security | Long-lived token | Session-based |

## Files Updated
- `CASH_DRAWER_CREATE_CURL.md` - Complete cURL examples guide

## Pattern Consistency

This update ensures Cash Drawer Session API follows the same authentication pattern as other POS APIs:

### POS Sync API (Reference Pattern)
```bash
curl -X GET "http://localhost:3000/api/pos/v1/sync/master?tenantId=cmj9t03s7000d80uusxhhr92u" \
  -H "X-API-Key: pos_d8e8c0e7124b669f5a81e0c6d18480d5d09c291f83dbe6421d25894eb0d1af8e"
```

### Cash Drawer API (Updated Pattern)
```bash
curl -X GET "http://localhost:3000/api/tenant/cash-drawer-sessions?tenantId=cmj9t03s7000d80uusxhhr92u" \
  -H "X-API-Key: pos_d8e8c0e7124b669f5a81e0c6d18480d5d09c291f83dbe6421d25894eb0d1af8e"
```

Both now use:
- ✅ `X-API-Key` header
- ✅ `tenantId` query parameter
- ✅ Same token format (`pos_` prefix)
- ✅ Consistent URL structure

## Benefits

1. **Consistency**: Matches existing POS API patterns
2. **Clarity**: Clear distinction between API key and session auth
3. **Completeness**: Examples for both authentication methods
4. **Usability**: Copy-paste ready cURL commands
5. **Documentation**: Comprehensive with all scenarios covered

## Testing

To test the updated patterns:

```bash
# Set your credentials
API_KEY="pos_d8e8c0e7124b669f5a81e0c6d18480d5d09c291f83dbe6421d25894eb0d1af8e"
TENANT_ID="cmj9t03s7000d80uusxhhr92u"

# Test GET endpoint
curl -X GET "http://localhost:3000/api/tenant/cash-drawer-sessions?tenantId=$TENANT_ID" \
  -H "X-API-Key: $API_KEY"

# Test POST endpoint
curl -X POST "http://localhost:3000/api/tenant/cash-drawer-sessions?tenantId=$TENANT_ID" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: $API_KEY" \
  -d '{
    "storeId": "your-store-id",
    "employeeId": "your-employee-id",
    "openingFloat": 200.00
  }'
```

## Related Documentation
- `CASH_DRAWER_CREATE_CURL.md` - Updated cURL examples
- `CASH_DRAWER_SESSIONS_API.md` - Complete API reference
- `POS_API_QUICK_REFERENCE.md` - POS API overview
