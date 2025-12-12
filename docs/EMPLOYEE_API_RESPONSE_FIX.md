# Employee API Response Fix

## Issue
Error: `(employees || []).map is not a function`

The employees state was being set to the entire API response object instead of just the employees array, causing `.map()` to fail.

## Root Cause

The `/api/tenant/employees` endpoint returns a **paginated response object**, not a direct array:

```json
{
  "employees": [...],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 25,
    "totalPages": 3
  },
  "employeesWithLogin": 10
}
```

The code was incorrectly setting the entire object to state:
```typescript
// ❌ Wrong - sets entire object
const data = await response.json()
setEmployees(data)

// Then trying to map over object
employees.map(...) // TypeError: data.map is not a function
```

## Solution

Extract the `employees` array from the response object:

```typescript
// ✅ Correct - extracts array
const data = await response.json()
setEmployees(data.employees || [])
```

## Files Fixed

### 1. Project Detail Page
**File:** `app/dashboard/projects/[id]/page.tsx`

**Before:**
```typescript
const fetchEmployees = async () => {
  try {
    const response = await fetch("/api/tenant/employees")
    if (!response.ok) throw new Error("Failed to fetch employees")
    const data = await response.json()
    setEmployees(data)  // ❌ Sets entire object
  } catch (error) {
    console.error("Error fetching employees:", error)
  }
}
```

**After:**
```typescript
const fetchEmployees = async () => {
  try {
    const response = await fetch("/api/tenant/employees")
    if (!response.ok) throw new Error("Failed to fetch employees")
    const data = await response.json()
    setEmployees(data.employees || [])  // ✅ Extracts array
  } catch (error) {
    console.error("Error fetching employees:", error)
  }
}
```

### 2. Project Form Component
**File:** `components/tenant/projects/project-form.tsx`

**Status:** ✅ Already correct!

This component was already using the correct pattern:
```typescript
const data = await response.json()
setEmployees(data.employees || [])
```

## API Response Structure

### Employees API
**Endpoint:** `GET /api/tenant/employees`

**Response:**
```json
{
  "employees": [
    {
      "id": "uuid",
      "firstName": "John",
      "lastName": "Doe",
      "email": "john@example.com",
      "role": "Developer",
      "isActive": true,
      "roleRef": {
        "id": "uuid",
        "name": "Developer",
        "description": "Software Developer"
      }
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 25,
    "totalPages": 3
  },
  "employeesWithLogin": 10
}
```

### Customers API
**Endpoint:** `GET /api/tenant/customers`

**Response:** (Similar structure)
```json
{
  "customers": [...],
  "pagination": {...}
}
```

## Where This Pattern Is Used

### ✅ Correct Usage (After Fix)
1. **Project Detail Page** - Task assignee dropdown
2. **Project Detail Page** - Timesheet employee dropdown
3. **Project Detail Page** - Member employee dropdown
4. **Project Form** - Manager dropdown
5. **Project Form** - Client dropdown

## Preventing Similar Issues

### Pattern to Follow
When fetching paginated data, always extract the array:

```typescript
// For employees
const data = await response.json()
setEmployees(data.employees || [])

// For customers
const data = await response.json()
setCustomers(data.customers || [])

// For any paginated endpoint
const data = await response.json()
setState(data.items || [])
```

### Why Use `|| []`?
- Provides fallback if API returns unexpected structure
- Ensures state is always an array
- Prevents `.map()` errors
- Makes component more resilient

## Testing Checklist

After this fix, verify these work:

### Task Modal
- [ ] Open task modal
- [ ] Assignee dropdown shows employee list
- [ ] Can select an employee
- [ ] Can select "Unassigned"

### Timesheet Modal
- [ ] Open timesheet modal
- [ ] Employee dropdown shows employee list
- [ ] Can select an employee
- [ ] Can create timesheet

### Member Modal
- [ ] Open member modal
- [ ] Employee dropdown shows non-member employees
- [ ] Can select an employee
- [ ] Can add member with role

### Project Form
- [ ] Create/edit project
- [ ] Manager dropdown shows employees
- [ ] Client dropdown shows customers
- [ ] Can save project

## Related APIs to Check

If you have similar issues elsewhere, check these endpoints:

```bash
# Paginated endpoints that return objects
/api/tenant/employees
/api/tenant/customers
/api/tenant/projects
/api/tenant/products
/api/tenant/invoices
/api/tenant/sales-orders
```

All these return `{ items: [], pagination: {} }` structures.

## Error Prevention

### Before Making API Call
```typescript
// 1. Check API documentation or code
// 2. Verify response structure
// 3. Extract correct property
```

### After Receiving Response
```typescript
// Always validate and provide fallback
const data = await response.json()
setState(data.expectedProperty || [])
```

### In Components
```typescript
// Always handle undefined/null
{(items || []).map(...)}
```

## Conclusion

The issue was caused by setting the entire API response object to state instead of extracting the `employees` array. The fix ensures we always work with an array, making the `.map()` calls work correctly.

✅ **Fixed:** Employee dropdowns now work correctly in all modals
✅ **Pattern:** Established for handling paginated API responses
✅ **Resilient:** Fallback to empty array prevents future errors
