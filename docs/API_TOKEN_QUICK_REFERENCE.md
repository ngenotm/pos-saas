# API Token Quick Reference

## Generate Token (One-time)

```bash
curl -X POST https://your-domain.com/api/tenant/tokens \
  -H "Content-Type: application/json" \
  -H "Cookie: session-token" \
  -d '{"name":"POS-1","scope":"sync:read","expiresInDays":365}'
```

**Save the returned token - you won't see it again!**

## Use Token

```bash
curl https://your-domain.com/api/v1/sync/master \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

## Common Scopes

- `sync:read` - Read master data ✅ Most common
- `sync:write` - Write sync data
- `orders:read` - Read orders
- `orders:create` - Create orders
- `*` - Full access ⚠️ Use carefully

## Endpoints

| Method | Endpoint | Purpose |
|--------|----------|---------|
| POST | `/api/tenant/tokens` | Generate new token |
| GET | `/api/tenant/tokens` | List all tokens |
| DELETE | `/api/tenant/tokens/{id}` | Revoke token |
| GET | `/api/v1/sync/master` | Sync master data (supports token auth) |

## Token Management

```bash
# List tokens
curl https://your-domain.com/api/tenant/tokens \
  -H "Cookie: session-token"

# Revoke token
curl -X DELETE https://your-domain.com/api/tenant/tokens/{id} \
  -H "Cookie: session-token"
```

## Security Tips

✅ DO:
- Store tokens in environment variables
- Set expiration dates
- Use minimum required scope
- Revoke unused tokens
- Monitor lastUsedAt

❌ DON'T:
- Commit tokens to git
- Log tokens in application
- Use `*` scope unless necessary
- Share tokens between devices
- Keep expired tokens

## Testing

```javascript
// Test token
const token = process.env.API_TOKEN

fetch('/api/v1/sync/master', {
  headers: { Authorization: `Bearer ${token}` }
})
.then(r => r.json())
.then(data => console.log(data))
```

## Troubleshooting

| Error | Cause | Solution |
|-------|-------|----------|
| 401 Invalid token | Token wrong/expired | Generate new token |
| 403 Insufficient permissions | Wrong scope | Use correct scope |
| 403 Tenant not active | Subscription expired | Renew subscription |
| 401 Unauthorized | Missing header | Add Authorization header |
