# API Token Authentication

This system provides token-based authentication for API integrations, allowing external systems (POS devices, mobile apps, etc.) to access your APIs without user sessions.

## Overview

- **Token-based authentication** for machine-to-machine communication
- **Scope-based permissions** to control access levels
- **Optional expiration dates** for security
- **Token usage tracking** with last used timestamps
- **Works alongside session authentication** - endpoints support both methods

## Token Scopes

Tokens can have different scopes to control access:

- `sync:read` - Read master data (categories, products, customers, inventory)
- `sync:write` - Write sync data back to the system
- `orders:read` - Read orders
- `orders:create` - Create orders
- `*` - Full access (use with caution)

## How to Generate a Token

### 1. Using the API

**Endpoint:** `POST /api/tenant/tokens`

**Authentication:** Requires active session (logged in user)

**Request Body:**
```json
{
  "name": "POS Terminal 1",
  "scope": "sync:read",
  "expiresInDays": 365
}
```

**Parameters:**
- `name` (required) - Descriptive name for the token
- `scope` (optional) - Permissions scope, defaults to `sync:read`
- `expiresInDays` (optional) - Number of days until expiration, omit for no expiration

**Response:**
```json
{
  "id": "clxxx...",
  "name": "POS Terminal 1",
  "token": "abc123def456...",
  "scope": "sync:read",
  "expiresAt": "2025-11-28T00:00:00.000Z",
  "createdAt": "2024-11-28T03:14:45.000Z",
  "createdBy": {
    "name": "John Doe",
    "email": "john@example.com"
  }
}
```

**⚠️ Important:** The `token` value is only shown once! Save it securely. You cannot retrieve it again.

### 2. Example using cURL

```bash
curl -X POST https://your-domain.com/api/tenant/tokens \
  -H "Content-Type: application/json" \
  -H "Cookie: next-auth.session-token=your-session-token" \
  -d '{
    "name": "POS Terminal 1",
    "scope": "sync:read",
    "expiresInDays": 365
  }'
```

### 3. Example using JavaScript

```javascript
const response = await fetch('/api/tenant/tokens', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    name: 'Mobile App - Store 1',
    scope: 'sync:read',
    expiresInDays: 90,
  }),
  credentials: 'include', // Include session cookie
})

const data = await response.json()
console.log('Your API Token:', data.token) // Save this!
```

## How to Use a Token

### Making Authenticated Requests

Include the token in the `Authorization` header as a Bearer token:

```bash
curl -X GET https://your-domain.com/api/v1/sync/master \
  -H "Authorization: Bearer your-token-here"
```

### Example: Sync Master Data

```javascript
const token = 'your-saved-token-here'

const response = await fetch('/api/v1/sync/master?lastSync=2024-11-27T00:00:00Z', {
  headers: {
    'Authorization': `Bearer ${token}`,
  },
})

const data = await response.json()
console.log('Categories:', data.categories)
console.log('Products:', data.products)
console.log('Customers:', data.customers)
```

### Response

```json
{
  "categories": [...],
  "products": [...],
  "variantTemplates": [...],
  "customers": [...],
  "inventory": [...],
  "lastSync": "2024-11-28T03:14:45.123Z",
  "authMethod": "token"
}
```

## Managing Tokens

### List All Tokens

**Endpoint:** `GET /api/tenant/tokens`

```bash
curl https://your-domain.com/api/tenant/tokens \
  -H "Cookie: next-auth.session-token=your-session-token"
```

**Response:**
```json
{
  "tokens": [
    {
      "id": "clxxx...",
      "name": "POS Terminal 1",
      "scope": "sync:read",
      "expiresAt": "2025-11-28T00:00:00.000Z",
      "lastUsedAt": "2024-11-28T02:30:15.000Z",
      "createdAt": "2024-11-28T03:14:45.000Z",
      "createdBy": {
        "name": "John Doe",
        "email": "john@example.com"
      },
      "isExpired": false
    }
  ]
}
```

### Revoke a Token

**Endpoint:** `DELETE /api/tenant/tokens/{id}`

```bash
curl -X DELETE https://your-domain.com/api/tenant/tokens/clxxx... \
  -H "Cookie: next-auth.session-token=your-session-token"
```

**Response:**
```json
{
  "message": "Token revoked successfully"
}
```

## Security Best Practices

1. **Store tokens securely** - Treat them like passwords
   - Never commit tokens to version control
   - Use environment variables or secure vaults
   - Don't log tokens in application logs

2. **Use appropriate scopes** - Grant minimum required permissions
   - Use `sync:read` for read-only access
   - Avoid using `*` (full access) unless absolutely necessary

3. **Set expiration dates** - Tokens should expire periodically
   - Recommended: 90-365 days for POS devices
   - Recommended: 30-90 days for development/testing
   - Rotate tokens regularly

4. **Revoke unused tokens** - Clean up old or compromised tokens
   - Revoke tokens when devices are decommissioned
   - Revoke immediately if a token is compromised

5. **Monitor usage** - Check `lastUsedAt` timestamps
   - Identify unused tokens
   - Detect suspicious activity

## Error Responses

### 401 Unauthorized
```json
{
  "error": "Invalid or expired API token"
}
```
Token is invalid, expired, or not found.

### 403 Forbidden
```json
{
  "error": "Insufficient permissions. Token requires sync:read scope."
}
```
Token doesn't have the required scope for this operation.

```json
{
  "error": "Tenant account is not active"
}
```
The tenant associated with the token is suspended or inactive.

### 400 Bad Request
```json
{
  "error": "Token name is required"
}
```
Missing required fields when creating a token.

## Token Format

- Tokens are 64-character hexadecimal strings
- Example: `a1b2c3d4e5f6...` (64 chars)
- Tokens are hashed (SHA-256) before storage
- Only the hash is stored in the database

## Compatibility

- ✅ Works with session authentication
- ✅ Can use both methods simultaneously
- ✅ Backward compatible - existing session-based apps continue working
- ✅ POS systems, mobile apps, scripts, integrations

## Support

If you have questions or issues:
1. Check token is not expired
2. Verify scope matches endpoint requirements
3. Ensure tenant account is active
4. Check Authorization header format: `Bearer {token}`
