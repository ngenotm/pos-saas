# POS SaaS API Quick Reference

## 🔑 Authentication

All API requests require authentication using NextAuth session:

```http
Authorization: Bearer {jwt-token}
```

or via session cookie:

```http
Cookie: next-auth.session-token={session-id}
```

## 📋 Common Endpoints

### Permissions

```http
GET /api/auth/permissions
```
Get current user's role-based permissions for all modules.

**Response:**
```json
{
  "success": true,
  "permissions": {
    "roleId": "cm123abc",
    "roleName": "Admin",
    "permissions": {
      "employees": {
        "canView": true,
        "canCreate": true,
        "canUpdate": true,
        "canDelete": true
      }
    }
  }
}
```

### Tenant

```http
GET /api/tenant/current
```
Get current tenant information.

### Employees

```http
GET /api/tenant/employees?page=1&limit=10&search=john
POST /api/tenant/employees
GET /api/tenant/employees/{id}
PATCH /api/tenant/employees/{id}
DELETE /api/tenant/employees/{id}
```

### Roles

```http
GET /api/tenant/roles
```

### Stores

```http
GET /api/tenant/stores?tenantId={id}&limit=100
```

### Customers

```http
GET /api/tenant/customers?page=1&limit=10&search=&tenantId={id}
```

## 📊 Response Codes

| Code | Meaning |
|------|---------|
| 200 | OK - Request successful |
| 201 | Created - Resource created |
| 204 | No Content - Successful deletion |
| 400 | Bad Request - Invalid parameters |
| 401 | Unauthorized - Authentication required |
| 403 | Forbidden - Insufficient permissions |
| 404 | Not Found - Resource doesn't exist |
| 500 | Server Error - Internal error |

## 🔧 Request Examples

### Create Employee

```bash
curl -X POST http://localhost:3000/api/tenant/employees \
  -H "Authorization: Bearer {token}" \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "John",
    "lastName": "Doe",
    "email": "john@example.com",
    "roleId": "cm123abc",
    "hourlyRate": 25.50
  }'
```

### Update Employee

```bash
curl -X PATCH http://localhost:3000/api/tenant/employees/cm456def \
  -H "Authorization: Bearer {token}" \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "Jane",
    "isActive": true
  }'
```

### List with Pagination

```bash
curl -X GET "http://localhost:3000/api/tenant/employees?page=2&limit=20&search=john" \
  -H "Authorization: Bearer {token}"
```

## 🎯 Module Permissions

Each module has four permission levels:

- **canView** - Read access to view data
- **canCreate** - Create new records
- **canUpdate** - Modify existing records
- **canDelete** - Delete records

Common modules:
- `employees` - Employee management
- `products` - Product catalog
- `orders` - Order processing
- `customers` - Customer management
- `stores` - Store locations
- `inventory` - Inventory management
- `reports` - Reporting and analytics
- `settings` - System settings
- `roles` - Role management
- `users` - User accounts
- `payments` - Payment processing
- `dashboard` - Dashboard access

## 📝 Data Models

### Employee
```typescript
{
  id: string (uuid)
  userId: string (uuid)
  firstName: string
  lastName: string
  email: string (email)
  phone?: string
  roleId?: string (uuid)
  role?: string
  hourlyRate?: number (decimal)
  isActive: boolean
  hiredAt?: datetime
  createdAt: datetime
  updatedAt: datetime
}
```

### Role
```typescript
{
  id: string (uuid)
  name: string
  description?: string
  isActive: boolean
  isDefault: boolean
  createdAt: datetime
  updatedAt: datetime
}
```

### Tenant
```typescript
{
  id: string (uuid)
  name: string
  slug: string
  domain?: string
  logo?: string
  plan: "FREE" | "STARTER" | "PROFESSIONAL" | "ENTERPRISE"
  status: "ACTIVE" | "SUSPENDED" | "CANCELLED"
  maxUsers: number
  maxStores: number
  maxProducts: number
  createdAt: datetime
  updatedAt: datetime
}
```

## 🔍 Testing

### Test Credentials
```
Email: admin@possaas.com
Password: admin123
```

### Quick Test
```bash
# Get session token (login first)
# Then test permissions API
curl http://localhost:3000/api/auth/permissions \
  -H "Cookie: next-auth.session-token=YOUR_SESSION_TOKEN"
```

## 📚 Full Documentation

For complete API documentation:
1. Run: `npm run docs:merge`
2. Open: `docs/swagger/openapi-complete.json`
3. View in: https://editor.swagger.io/

## 🆘 Common Issues

### 401 Unauthorized
- Check authentication token is valid
- Ensure session hasn't expired
- Verify cookie is being sent

### 403 Forbidden
- Check user has required module permission
- Verify role assignment is correct
- Ensure employee record exists

### 404 Employee Not Found
- User must have employee record in tenant database
- Check userId matches session user
- Verify tenant context is correct
