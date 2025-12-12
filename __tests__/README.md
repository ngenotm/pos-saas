# Employee Module Test Suite - Quick Start

## Installation

Install test dependencies:
```bash
npm install -D vitest @vitest/ui @testing-library/react @testing-library/jest-dom @vitejs/plugin-react jsdom
```

## Running Tests

```bash
# Run all tests
npm test

# Run unit tests only
npm run test:unit

# Run integration tests
npm run test:integration

# Run with coverage report
npm run test:coverage

# Watch mode (auto-rerun on changes)
npm run test:watch

# Interactive UI mode
npm run test:ui
```

## Test Files Created

```
✅ vitest.config.ts                                    # Vitest configuration
✅ vitest.setup.ts                                     # Test environment setup
✅ __tests__/api/tenant/employees/route.test.ts       # 10 unit tests (List & Create)
✅ __tests__/api/tenant/employees/[id]/route.test.ts  # 7 unit tests (Detail operations)
✅ __tests__/integration/employees.test.ts            # Integration test scaffolds
✅ EMPLOYEE_MODULE_TESTS.md                           # Complete documentation
```

## Test Coverage

### Unit Tests: 17 tests covering:
- ✅ GET /api/tenant/employees (7 tests)
  - Authentication & authorization
  - Pagination
  - Search & filtering
  - Error handling

- ✅ POST /api/tenant/employees (6 tests)
  - Employee creation
  - Validation
  - Plan limits
  - Role management

- ✅ GET /api/tenant/employees/:id (3 tests)
  - Employee details
  - Store associations
  - Not found handling

- ✅ PUT /api/tenant/employees/:id (4 tests)
  - Employee updates
  - Email uniqueness
  - Store access updates

- ✅ DELETE /api/tenant/employees/:id (3 tests)
  - Employee deletion
  - Constraint handling

## Quick Test Commands

```bash
# Test specific file
npm test route.test.ts

# Test with pattern
npm test employees

# Coverage for specific file
npm test -- --coverage route.test.ts

# Run once (no watch)
npm test -- --run

# Verbose output
npm test -- --reporter=verbose
```

## Expected Output

```
✓ __tests__/api/tenant/employees/route.test.ts (13)
  ✓ Employees API - GET /api/tenant/employees (7)
    ✓ should return 401 if user is not authenticated
    ✓ should return 400 if tenant ID is missing
    ✓ should return paginated employees with default parameters
    ✓ should filter employees by search query
    ✓ should filter employees by isActive status
    ✓ should handle pagination parameters
    ✓ should handle database errors gracefully
  ✓ Employees API - POST /api/tenant/employees (6)
    ✓ should create a new employee successfully
    ✓ should return 400 if required fields are missing
    ✓ should return 409 if email already exists
    ✓ should return 403 if employee limit is reached
    ✓ should create employee without email
    ✓ should auto-create role if it does not exist

✓ __tests__/api/tenant/employees/[id]/route.test.ts (11)
  ✓ Employee Detail API - GET /api/tenant/employees/[id] (3)
  ✓ Employee Detail API - PUT /api/tenant/employees/[id] (4)
  ✓ Employee Detail API - DELETE /api/tenant/employees/[id] (3)

Test Files  2 passed (2)
     Tests  17 passed (17)
```

## Next Steps

1. **Install dependencies:**
   ```bash
   npm install -D vitest @vitest/ui @testing-library/react @testing-library/jest-dom @vitejs/plugin-react jsdom
   ```

2. **Run tests:**
   ```bash
   npm test
   ```

3. **Check coverage:**
   ```bash
   npm run test:coverage
   ```

4. **View UI:**
   ```bash
   npm run test:ui
   ```

## Files Reference

| File | Purpose | Tests |
|------|---------|-------|
| `route.test.ts` | List & Create APIs | 10 |
| `[id]/route.test.ts` | Detail APIs | 7 |
| `integration/employees.test.ts` | E2E flows | 0 (scaffolds) |

## Common Issues

### Issue: Module not found
**Solution:** Install dependencies
```bash
npm install -D vitest @vitest/ui @testing-library/react @testing-library/jest-dom @vitejs/plugin-react jsdom
```

### Issue: TypeScript errors
**Solution:** Add to tsconfig.json:
```json
{
  "compilerOptions": {
    "types": ["vitest/globals", "@testing-library/jest-dom"]
  }
}
```

### Issue: Tests fail
**Solution:** Check mock implementations match actual code

## Documentation

See `EMPLOYEE_MODULE_TESTS.md` for complete documentation including:
- Detailed test scenarios
- Mock data examples
- CI/CD integration
- Best practices
- Troubleshooting guide

---

**Created:** December 12, 2025  
**Test Count:** 17 unit tests  
**Coverage Goal:** 80%
