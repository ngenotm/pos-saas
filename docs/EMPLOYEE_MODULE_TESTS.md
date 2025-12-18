# Employee Module - Test Documentation

## Overview
Comprehensive test suite for the Employee Management module including unit tests, integration tests, and end-to-end test scenarios.

## Installation

### Install Test Dependencies
```bash
npm install -D vitest @vitest/ui @testing-library/react @testing-library/jest-dom @vitejs/plugin-react jsdom
```

### Verify Installation
```bash
npx vitest --version
```

## Test Structure

```
__tests__/
├── api/
│   └── tenant/
│       └── employees/
│           ├── route.test.ts              # List & Create tests
│           └── [id]/
│               └── route.test.ts          # Detail, Update, Delete tests
├── integration/
│   └── employees.test.ts                  # End-to-end integration tests
└── ...
```

## Test Coverage

### Unit Tests - List & Create (`route.test.ts`)

#### ✅ GET /api/tenant/employees
| Test Case | Description | Status |
|-----------|-------------|--------|
| Unauthorized Access | Returns 401 without session | ✅ |
| Missing Tenant | Returns 400 without tenant ID | ✅ |
| Basic Pagination | Returns paginated employees with defaults | ✅ |
| Search Filter | Filters by firstName, lastName, email, role | ✅ |
| Status Filter | Filters by isActive status | ✅ |
| Custom Pagination | Handles page and limit parameters | ✅ |
| Error Handling | Handles database errors gracefully | ✅ |

#### ✅ POST /api/tenant/employees
| Test Case | Description | Status |
|-----------|-------------|--------|
| Successful Creation | Creates employee with all fields | ✅ |
| Required Fields | Validates firstName, lastName, role | ✅ |
| Duplicate Email | Returns 409 for existing email | ✅ |
| Plan Limits | Enforces employee limit by plan | ✅ |
| Optional Email | Creates employee without email | ✅ |
| Auto-create Role | Creates role if doesn't exist | ✅ |

### Unit Tests - Detail Operations (`[id]/route.test.ts`)

#### ✅ GET /api/tenant/employees/:id
| Test Case | Description | Status |
|-----------|-------------|--------|
| Employee Details | Returns full employee with relations | ✅ |
| Allowed Stores | Fetches and includes store details | ✅ |
| Not Found | Returns 404 for invalid ID | ✅ |
| Empty Stores | Handles empty allowedStoreIds | ✅ |

#### ✅ PUT /api/tenant/employees/:id
| Test Case | Description | Status |
|-----------|-------------|--------|
| Successful Update | Updates employee fields | ✅ |
| Not Found | Returns 404 for invalid ID | ✅ |
| Email Conflict | Returns 409 for duplicate email | ✅ |
| Store Updates | Updates allowed stores array | ✅ |

#### ✅ DELETE /api/tenant/employees/:id
| Test Case | Description | Status |
|-----------|-------------|--------|
| Successful Delete | Removes employee successfully | ✅ |
| Not Found | Returns 404 for invalid ID | ✅ |
| Foreign Key Error | Handles constraint violations | ✅ |

### Integration Tests (`integration/employees.test.ts`)

#### 🚧 CRUD Flow
- Full lifecycle: Create → Read → Update → Delete
- Field validation
- Duplicate prevention

#### 🚧 Search & Filtering
- Search by name, email
- Filter by status
- Combined filters

#### 🚧 Plan Limits
- FREE plan: 3 employees
- STARTER plan: 10 employees
- PRO plan: Unlimited

#### 🚧 Role Management
- Auto-create roles
- Role associations
- Role updates

#### 🚧 Store Access
- Set allowed stores
- Update store access
- Fetch store details

## Running Tests

### Run All Tests
```bash
npm test
```

### Run Specific Test File
```bash
npm test route.test.ts
```

### Run Unit Tests Only
```bash
npm test -- __tests__/api
```

### Run Integration Tests
```bash
npm test -- __tests__/integration
```

### Run with Coverage
```bash
npm test -- --coverage
```

### Watch Mode (Development)
```bash
npm test -- --watch
```

### UI Mode (Interactive)
```bash
npm test -- --ui
```

## Test Data & Mocks

### Mock Session
```typescript
{
  user: {
    id: 'user-123',
    tenantId: 'tenant-123',
    email: 'test@example.com'
  }
}
```

### Mock Employee
```typescript
{
  id: 'emp-1',
  firstName: 'John',
  lastName: 'Doe',
  email: 'john@example.com',
  phone: '+1234567890',
  role: 'Manager',
  hourlyRate: 25.00,
  hiredAt: '2024-01-01',
  isActive: true,
  allowedStoreIds: ['store-1', 'store-2'],
  roleRef: {
    id: 'role-1',
    name: 'Manager',
    description: 'Store Manager'
  }
}
```

### Mock Tenant
```typescript
{
  id: 'tenant-123',
  plan: 'PRO' // or 'FREE', 'STARTER'
}
```

## Mocked Dependencies

| Module | Mock Function | Purpose |
|--------|---------------|---------|
| `next-auth` | `getServerSession` | Authentication |
| `@/lib/tenant-context` | `getTenantClient` | Database client |
| `@/lib/prisma-main` | `mainPrisma.tenant` | Tenant data |
| `@/lib/plan-limits` | `canAddEmployee` | Plan validation |

## Test Scenarios by Feature

### 1. Authentication & Authorization
```
✓ No session → 401 Unauthorized
✓ No tenant ID → 400 Bad Request
✓ Valid session + tenant → Success
```

### 2. Employee Creation
```
✓ All fields → Success (201)
✓ Missing required → 400 Error
✓ Duplicate email → 409 Conflict
✓ Plan limit reached → 403 Forbidden
✓ Email optional → Success
✓ Auto-create role → Success
```

### 3. Employee Search & Filtering
```
✓ No filters → All employees
✓ Search name → Filtered results
✓ Filter status → Active/inactive only
✓ Pagination → Correct page/limit
```

### 4. Employee Updates
```
✓ Update fields → Success
✓ Change email (unique) → Success
✓ Change email (duplicate) → 409 Error
✓ Update role → Role association updated
✓ Update stores → Store access updated
```

### 5. Employee Deletion
```
✓ No dependencies → Delete success
✓ Has dependencies → 500 Error (FK)
✓ Not found → 404 Error
```

## Coverage Goals

| Metric | Target | Current |
|--------|--------|---------|
| Statements | 80% | TBD |
| Branches | 75% | TBD |
| Functions | 80% | TBD |
| Lines | 80% | TBD |

## CI/CD Integration

### GitHub Actions Workflow
Create `.github/workflows/test.yml`:

```yaml
name: Test Suite

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main, develop]

jobs:
  test:
    runs-on: ubuntu-latest
    
    steps:
      - name: Checkout code
        uses: actions/checkout@v4
      
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run unit tests
        run: npm test -- --run
      
      - name: Generate coverage report
        run: npm test -- --coverage --run
      
      - name: Upload coverage to Codecov
        uses: codecov/codecov-action@v3
        with:
          files: ./coverage/coverage-final.json
          flags: unittests
          name: codecov-umbrella
```

## Best Practices

### 1. Test Naming
```typescript
// ✅ Good - Descriptive and specific
it('should return 401 if user is not authenticated', async () => {})

// ❌ Bad - Vague
it('should work', async () => {})
```

### 2. Arrange-Act-Assert Pattern
```typescript
it('should create employee successfully', async () => {
  // Arrange - Setup test data and mocks
  const newEmployee = { firstName: 'John', lastName: 'Doe', role: 'Manager' }
  mockTenantDb.employee.create.mockResolvedValue({ id: 'emp-1', ...newEmployee })
  
  // Act - Execute the function
  const response = await POST(request)
  const data = await response.json()
  
  // Assert - Verify results
  expect(response.status).toBe(201)
  expect(data.firstName).toBe('John')
})
```

### 3. Mock Cleanup
```typescript
beforeEach(() => {
  vi.clearAllMocks() // Clear call counts
})

afterEach(() => {
  vi.resetAllMocks() // Reset implementations
})
```

### 4. Test Isolation
- Each test should be independent
- Don't rely on test execution order
- Clean up after each test

## Troubleshooting

### Issue: "Cannot find module 'vitest'"
**Solution:**
```bash
npm install -D vitest @vitest/ui
```

### Issue: Tests timeout
**Solution:** Increase timeout in vitest.config.ts:
```typescript
test: {
  testTimeout: 10000
}
```

### Issue: Mocks not working
**Solution:** Ensure mocks are declared before imports:
```typescript
vi.mock('next-auth') // Must be before any imports
```

### Issue: Type errors in tests
**Solution:** Add vitest types to tsconfig.json:
```json
{
  "compilerOptions": {
    "types": ["vitest/globals"]
  }
}
```

## Next Steps

### TODO: Frontend Component Tests
- [ ] Employee list table component
- [ ] Employee form component
- [ ] Employee detail page component
- [ ] Search and filter UI

### TODO: E2E Tests (Playwright/Cypress)
- [ ] Full employee management flow
- [ ] Multi-tenant isolation
- [ ] Permission-based access
- [ ] Mobile responsive tests

### TODO: Performance Tests
- [ ] Load test with 1000+ employees
- [ ] Search performance benchmarks
- [ ] Pagination performance
- [ ] Concurrent user scenarios

### TODO: Accessibility Tests
- [ ] Screen reader compatibility
- [ ] Keyboard navigation
- [ ] ARIA labels
- [ ] Color contrast

## Maintenance Checklist

- [ ] Update tests when API changes
- [ ] Add tests for new features
- [ ] Review test coverage monthly
- [ ] Update mocks when dependencies change
- [ ] Refactor flaky tests
- [ ] Document test failures
- [ ] Monitor test execution time
- [ ] Keep test data realistic

## Additional Resources

- [Vitest Documentation](https://vitest.dev/)
- [Testing Library](https://testing-library.com/)
- [Next.js Testing Guide](https://nextjs.org/docs/testing)
- [Jest DOM Matchers](https://github.com/testing-library/jest-dom)

## Test Statistics

### Current Status
- **Total Tests**: 17 unit tests
- **Passing**: TBD (run tests to verify)
- **Coverage**: TBD (run with --coverage)
- **Last Updated**: December 12, 2025

### Test Execution Time
```
Run tests to see execution times
```

---

**Note**: Integration tests are placeholders and need implementation with actual database setup and API calls.
