# API Documentation Index

Welcome to the POS SaaS API documentation! 📚

## 🎯 Quick Links

- **[Quick Reference](./swagger/QUICK_REFERENCE.md)** - Fast API lookup and examples
- **[Full Documentation](./swagger/README.md)** - Complete API documentation guide
- **[Implementation Summary](./swagger/IMPLEMENTATION_SUMMARY.md)** - Setup details and completion status
- **[OpenAPI Specification](./swagger/openapi-complete.json)** - Complete API spec file

## 📖 Documentation Files

### Primary Documentation
| File | Description |
|------|-------------|
| `swagger/openapi-complete.json` | Complete OpenAPI 3.0 specification (ready to use) |
| `swagger/QUICK_REFERENCE.md` | Quick API reference with examples |
| `swagger/README.md` | Comprehensive documentation guide |

### Modular Source Files
| File | Description |
|------|-------------|
| `swagger/openapi.json` | Base OpenAPI config (servers, security, tags) |
| `swagger/paths.json` | API endpoint definitions |
| `swagger/schemas.json` | Data model schemas |

### Utilities
| File | Description |
|------|-------------|
| `../scripts/merge-swagger.js` | Script to merge modular docs |
| `swagger/IMPLEMENTATION_SUMMARY.md` | Implementation details |

## 🚀 Getting Started

### 1. View Documentation
```bash
# Merge the documentation files
npm run docs:merge

# Then open in Swagger Editor
# Visit: https://editor.swagger.io/
# Paste: docs/swagger/openapi-complete.json
```

### 2. Test APIs
```bash
# Get user permissions
curl http://localhost:3000/api/auth/permissions \
  -H "Authorization: Bearer {token}"

# List employees  
curl http://localhost:3000/api/tenant/employees?page=1&limit=10 \
  -H "Authorization: Bearer {token}"
```

### 3. Validate Specification
```bash
npm run docs:validate
```

## 📊 API Coverage

### Authentication & Permissions ✅
- `GET /api/auth/permissions` - Get role-based permissions

### Tenant Management ✅
- `GET /api/tenant/current` - Current tenant information

### Employee Management ✅
- `GET /api/tenant/employees` - List employees (paginated)
- `POST /api/tenant/employees` - Create employee
- `GET /api/tenant/employees/{id}` - Get employee
- `PATCH /api/tenant/employees/{id}` - Update employee
- `DELETE /api/tenant/employees/{id}` - Delete employee

### Role Management ✅
- `GET /api/tenant/roles` - List all roles

### Store Management ✅
- `GET /api/tenant/stores` - List stores

### Customer Management ✅
- `GET /api/tenant/customers` - List customers (paginated)

## 🔧 npm Scripts

```bash
# Merge documentation files
npm run docs:merge

# Validate OpenAPI specification
npm run docs:validate

# View documentation instructions
npm run docs:view
```

## 📚 Additional Documentation

### System Documentation
- [Multi-Tenant Guide](./MULTI_TENANT_GUIDE.md)
- [RBAC System](./MASTER_VARIANTS_SYSTEM.md)
- [Permission System](./DATABASE_DRIVEN_IMPLEMENTATION.md)

### Setup Guides
- [Email OTP Setup](./EMAIL_OTP_VERIFICATION.md)
- [Midtrans Integration](./MIDTRANS_SETUP.md)
- [Database Setup](./FIX_DATABASE_SERVER_FK.md)

### Migration Guides
- [Migration System](./migration-system-guide.md)
- [RBAC Migration](./migrate-rbac.ts)

## 🎨 Using the Documentation

### For Backend Developers
1. Reference `swagger/paths.json` for endpoint definitions
2. Use `swagger/schemas.json` for data models
3. Follow patterns in existing endpoints
4. Run `npm run docs:merge` after changes

### For Frontend Developers
1. Use `swagger/QUICK_REFERENCE.md` for quick lookup
2. Import `openapi-complete.json` into tools
3. Generate TypeScript types if needed
4. Use examples for API integration

### For API Consumers
1. View in Swagger UI for interactive docs
2. Use cURL examples from Quick Reference
3. Check response codes and error handling
4. Understand authentication requirements

## 🔐 Authentication

All APIs require authentication via:

**Bearer Token:**
```http
Authorization: Bearer {jwt-token}
```

**Session Cookie:**
```http
Cookie: next-auth.session-token={session-id}
```

**Test Credentials:**
- Email: `admin@possaas.com`
- Password: `admin123`

## 🆘 Support

- **API Issues**: Check Quick Reference troubleshooting section
- **Documentation Issues**: See Implementation Summary
- **General Support**: support@possaas.com

## 📈 Stats

- **Total Endpoints**: 7+ documented
- **Data Models**: 10 schemas
- **Categories**: 10 API tags
- **OpenAPI Version**: 3.0.0
- **Last Updated**: December 6, 2025

---

**💡 Tip**: Start with the [Quick Reference](./swagger/QUICK_REFERENCE.md) for common use cases!
