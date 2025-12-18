# POS SaaS API Documentation

Complete OpenAPI/Swagger documentation for the POS SaaS multi-tenant system.

## 📚 Documentation Structure

```
docs/swagger/
├── openapi.json          # Main OpenAPI specification with configuration
├── paths.json            # All API endpoint definitions
├── schemas.json          # Data model schemas
└── README.md            # This file
```

## 🚀 Quick Start

### View Documentation

#### Option 1: Swagger UI (Recommended)
1. Install Swagger UI package:
```bash
npm install swagger-ui-react swagger-ui-dist
```

2. Create a documentation page at `app/api-docs/page.tsx`
3. Import and render Swagger UI with the OpenAPI spec

#### Option 2: Online Viewer
1. Visit [Swagger Editor](https://editor.swagger.io/)
2. Copy the content from `openapi.json`
3. Paste and view the documentation

#### Option 3: VS Code Extension
1. Install "OpenAPI (Swagger) Editor" extension
2. Open `openapi.json` in VS Code
3. Right-click and select "Preview Swagger"

## 📖 API Overview

### Authentication
- **Type**: NextAuth with JWT session tokens
- **Methods**: 
  - Bearer token in Authorization header
  - Session cookie (next-auth.session-token)

### Base URLs
- **Development**: `http://localhost:3000`
- **Production**: `https://api.possaas.com`

### API Categories

#### 1. Authentication & Permissions
- `GET /api/auth/permissions` - Get user's role-based permissions

#### 2. Tenant Management
- `GET /api/tenant/current` - Get current tenant information

#### 3. Employee Management
- `GET /api/tenant/employees` - List employees (paginated)
- `POST /api/tenant/employees` - Create employee
- `GET /api/tenant/employees/{id}` - Get employee details
- `PATCH /api/tenant/employees/{id}` - Update employee
- `DELETE /api/tenant/employees/{id}` - Delete employee

#### 4. Role Management
- `GET /api/tenant/roles` - List all roles

#### 5. Store Management
- `GET /api/tenant/stores` - List stores

#### 6. Customer Management
- `GET /api/tenant/customers` - List customers (paginated)

## 🔐 Security

### Authentication Required
All API endpoints require authentication via:
```http
Authorization: Bearer {token}
```
OR
```http
Cookie: next-auth.session-token={session}
```

### Permission-Based Access
Many endpoints require specific module permissions:
- **canView**: Read access to module data
- **canCreate**: Create new records
- **canUpdate**: Modify existing records  
- **canDelete**: Delete records

## 📝 Schema Definitions

### Core Models

#### UserPermissions
Complete permission set for authenticated user including:
- Role information (roleId, roleName)
- Module permissions map (canView, canCreate, canUpdate, canDelete)

#### Employee
Employee record with:
- Personal information (firstName, lastName, email, phone)
- Role assignment
- Employment details (hourlyRate, hiredAt, isActive)

#### Tenant
Organization/tenant with:
- Basic info (name, slug, domain)
- Plan and status
- Resource limits (maxUsers, maxStores, maxProducts)

#### Role
User role with:
- Basic info (name, description)
- Active status
- Default role flag

## 🔄 Common Response Codes

| Code | Description |
|------|-------------|
| 200  | Success |
| 201  | Created |
| 204  | Success (no content) |
| 400  | Bad request / Validation error |
| 401  | Unauthorized / Not authenticated |
| 403  | Forbidden / Insufficient permissions |
| 404  | Resource not found |
| 500  | Internal server error |

## 📊 Pagination

List endpoints support pagination with these parameters:
- `page`: Page number (default: 1)
- `limit`: Items per page (default: 10, max: 100)
- `search`: Optional search term

Response includes:
```json
{
  "items": [...],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 100,
    "totalPages": 10,
    "hasMore": true
  }
}
```

## 🧪 Testing APIs

### Using cURL
```bash
# Get permissions
curl -X GET "http://localhost:3000/api/auth/permissions" \
  -H "Authorization: Bearer {token}" \
  -H "Content-Type: application/json"

# List employees
curl -X GET "http://localhost:3000/api/tenant/employees?page=1&limit=10" \
  -H "Authorization: Bearer {token}"

# Create employee
curl -X POST "http://localhost:3000/api/tenant/employees" \
  -H "Authorization: Bearer {token}" \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "John",
    "lastName": "Doe",
    "email": "john.doe@example.com",
    "roleId": "cm123abc"
  }'
```

### Using Postman
1. Import the OpenAPI spec into Postman
2. Set up environment variables for base URL and auth token
3. Test endpoints directly from Postman

## 🛠️ Extending Documentation

### Adding New Endpoints

1. **Add path definition** in `paths.json`:
```json
"/api/your/endpoint": {
  "get": {
    "tags": ["YourTag"],
    "summary": "Your summary",
    "description": "Detailed description",
    "responses": {
      "200": {
        "description": "Success",
        "content": {
          "application/json": {
            "schema": {
              "$ref": "#/components/schemas/YourSchema"
            }
          }
        }
      }
    }
  }
}
```

2. **Add schema** in `schemas.json`:
```json
"YourSchema": {
  "type": "object",
  "properties": {
    "id": {
      "type": "string",
      "format": "uuid"
    },
    "name": {
      "type": "string"
    }
  }
}
```

3. **Update main spec** if needed (new tags, security schemes, etc.)

### Validation

Use swagger-cli to validate:
```bash
npx swagger-cli validate docs/swagger/openapi.json
```

## 📚 Additional Resources

- [OpenAPI Specification](https://swagger.io/specification/)
- [Swagger UI Documentation](https://swagger.io/tools/swagger-ui/)
- [API Design Best Practices](https://swagger.io/resources/articles/best-practices-in-api-design/)

## 🤝 Contributing

When adding new API endpoints:
1. Document the endpoint in `paths.json`
2. Add any new schemas to `schemas.json`
3. Update this README with examples
4. Validate the OpenAPI spec
5. Test the documentation rendering

## 📞 Support

For API support or documentation issues:
- Email: support@possaas.com
- Documentation: https://docs.possaas.com
- API Status: https://status.possaas.com
