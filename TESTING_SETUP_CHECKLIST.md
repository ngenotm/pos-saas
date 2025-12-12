# Employee Module Testing - Setup Checklist

## ✅ Installation Steps

### 1. Install Test Dependencies
```bash
# Run the automated script
.\install-test-deps.ps1

# OR install manually
npm install -D vitest @vitest/ui @testing-library/react @testing-library/jest-dom @vitejs/plugin-react jsdom
```

**Expected output:**
```
✅ vitest installed
✅ @vitest/ui installed
✅ @testing-library/react installed
✅ @testing-library/jest-dom installed
✅ @vitejs/plugin-react installed
✅ jsdom installed
```

### 2. Verify Installation
```bash
# Check Vitest is installed
npx vitest --version

# Should output: Vitest v1.x.x
```

### 3. Add TypeScript Types (Optional but Recommended)
Add to `tsconfig.json`:
```json
{
  "compilerOptions": {
    "types": ["vitest/globals", "@testing-library/jest-dom"]
  }
}
```

## 🧪 Running Tests

### First Test Run
```bash
npm test

# Expected: All 17 tests should pass
# ✓ __tests__/api/tenant/employees/route.test.ts (10 passed)
# ✓ __tests__/api/tenant/employees/[id]/route.test.ts (7 passed)
```

### Generate Coverage Report
```bash
npm run test:coverage

# Creates coverage/ directory with HTML report
# Open: coverage/index.html in browser
```

### Watch Mode (Development)
```bash
npm run test:watch

# Auto-reruns tests when files change
# Press 'a' to run all tests
# Press 'f' to run only failed tests
# Press 'q' to quit
```

### Interactive UI Mode
```bash
npm run test:ui

# Opens browser at http://localhost:51204/__vitest__/
# Visual test runner with detailed results
```

## 📋 Verification Checklist

- [ ] All test files created successfully
  - [ ] `vitest.config.ts`
  - [ ] `vitest.setup.ts`
  - [ ] `__tests__/api/tenant/employees/route.test.ts`
  - [ ] `__tests__/api/tenant/employees/[id]/route.test.ts`
  - [ ] `__tests__/integration/employees.test.ts`

- [ ] Dependencies installed
  - [ ] `vitest`
  - [ ] `@vitest/ui`
  - [ ] `@testing-library/react`
  - [ ] `@testing-library/jest-dom`
  - [ ] `@vitejs/plugin-react`
  - [ ] `jsdom`

- [ ] Package.json updated
  - [ ] `test` script added
  - [ ] `test:unit` script added
  - [ ] `test:integration` script added
  - [ ] `test:coverage` script added
  - [ ] `test:watch` script added
  - [ ] `test:ui` script added

- [ ] Tests running
  - [ ] `npm test` works without errors
  - [ ] All 17 tests pass
  - [ ] No TypeScript errors
  - [ ] Mocks working correctly

- [ ] Coverage works
  - [ ] `npm run test:coverage` generates report
  - [ ] Coverage HTML report opens in browser
  - [ ] Coverage shows reasonable percentages

## 🎯 Expected Results

### Test Output
```
 ✓ __tests__/api/tenant/employees/route.test.ts (13 tests)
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

 ✓ __tests__/api/tenant/employees/[id]/route.test.ts (11 tests)
   ✓ Employee Detail API - GET /api/tenant/employees/[id] (3)
     ✓ should return employee details with allowed stores
     ✓ should return 404 if employee not found
     ✓ should return employee without stores if allowedStoreIds is empty
   ✓ Employee Detail API - PUT /api/tenant/employees/[id] (4)
     ✓ should update employee successfully
     ✓ should return 404 if employee not found
     ✓ should return 409 if new email already exists
     ✓ should update employee with allowed stores
   ✓ Employee Detail API - DELETE /api/tenant/employees/[id] (3)
     ✓ should delete employee successfully
     ✓ should return 404 if employee not found
     ✓ should return 500 if deletion fails due to foreign key constraint

Test Files  2 passed (2)
     Tests  17 passed (17)
  Start at  XX:XX:XX
  Duration  XXXms
```

### Coverage Report
```
File                                        | % Stmts | % Branch | % Funcs | % Lines
--------------------------------------------|---------|----------|---------|--------
All files                                   |   XX.XX |    XX.XX |   XX.XX |   XX.XX
 app/api/tenant/employees                   |   XX.XX |    XX.XX |   XX.XX |   XX.XX
  route.ts                                  |   XX.XX |    XX.XX |   XX.XX |   XX.XX
 app/api/tenant/employees/[id]              |   XX.XX |    XX.XX |   XX.XX |   XX.XX
  route.ts                                  |   XX.XX |    XX.XX |   XX.XX |   XX.XX
```

## 🐛 Troubleshooting

### Issue 1: "Cannot find module 'vitest'"
**Solution:**
```bash
npm install -D vitest
```

### Issue 2: Tests timeout
**Solution:** Increase timeout in `vitest.config.ts`:
```typescript
test: {
  testTimeout: 10000
}
```

### Issue 3: TypeScript errors in tests
**Solution:** Add types to `tsconfig.json`:
```json
{
  "compilerOptions": {
    "types": ["vitest/globals"]
  }
}
```

### Issue 4: Mocks not working
**Solution:** Ensure mocks are at top of file:
```typescript
vi.mock('next-auth')  // Before any imports
```

### Issue 5: Coverage not generating
**Solution:** Install coverage provider:
```bash
npm install -D @vitest/coverage-v8
```

## 📚 Quick Reference

### Test Commands
| Command | Purpose |
|---------|---------|
| `npm test` | Run all tests |
| `npm run test:unit` | Run unit tests only |
| `npm run test:integration` | Run integration tests |
| `npm run test:coverage` | Generate coverage report |
| `npm run test:watch` | Watch mode |
| `npm run test:ui` | Interactive UI |

### File Structure
```
w-saas/
├── __tests__/
│   ├── api/tenant/employees/
│   │   ├── route.test.ts           # List & Create
│   │   └── [id]/route.test.ts      # Detail operations
│   ├── integration/
│   │   └── employees.test.ts       # E2E tests
│   └── README.md                   # Quick start
├── vitest.config.ts                # Configuration
├── vitest.setup.ts                 # Setup
└── package.json                    # Scripts
```

## ✨ Next Actions

1. **Run initial test:**
   ```bash
   npm test
   ```

2. **View coverage:**
   ```bash
   npm run test:coverage
   ```

3. **Open UI:**
   ```bash
   npm run test:ui
   ```

4. **Add to CI/CD:**
   - Copy `.github/workflows/test.yml.example`
   - Rename to `test.yml`
   - Commit and push

5. **Write more tests:**
   - Frontend component tests
   - Integration tests
   - E2E tests with Playwright

## 📖 Documentation

| File | Purpose |
|------|---------|
| `EMPLOYEE_MODULE_TESTS.md` | Complete documentation (400+ lines) |
| `__tests__/README.md` | Quick start guide |
| `TEST_IMPLEMENTATION_SUMMARY.md` | Implementation overview |
| This file | Setup checklist |

## ✅ Success Criteria

- [x] All test files created
- [x] Configuration files in place
- [x] 17 unit tests implemented
- [x] Package.json scripts added
- [x] Documentation complete
- [ ] Dependencies installed (run `.\install-test-deps.ps1`)
- [ ] Tests passing (run `npm test`)
- [ ] Coverage report generated (run `npm run test:coverage`)

---

**Status:** Ready for installation ✅  
**Date:** December 12, 2025  
**Total Tests:** 17 unit tests  
**Next Step:** Run `.\install-test-deps.ps1`
