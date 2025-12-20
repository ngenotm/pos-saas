# Cash Drawer Sessions - API Response Structure Fix

## Issue
```
TypeError: employees.map is not a function
```

This error occurred when rendering the Cash Drawer Sessions page because the `employees` and `stores` state variables were not properly initialized as arrays.

## Root Cause
The fetch functions were using incorrect response property names:
- Employees API returns: `{ employees: [...], pagination: {...}, employeesWithLogin: number }`
- Stores API returns: `{ stores: [...], pagination: {...} }`

However, the code was trying to access `data.data` which doesn't exist in these API responses.

## Solution

### Fixed fetchEmployees Function
**Before:**
```tsx
const fetchEmployees = async () => {
  try {
    const response = await fetch(`/api/tenant/employees`)
    if (response.ok) {
      const data = await response.json()
      setEmployees(data.data || data)
    }
  } catch (error) {
    console.error("Failed to fetch employees:", error)
  }
}
```

**After:**
```tsx
const fetchEmployees = async () => {
  try {
    const response = await fetch(`/api/tenant/employees`)
    if (response.ok) {
      const data = await response.json()
      // API returns { employees: [...], pagination: {...} }
      setEmployees(Array.isArray(data.employees) ? data.employees : [])
    }
  } catch (error) {
    console.error("Failed to fetch employees:", error)
    setEmployees([]) // Ensure employees is always an array
  }
}
```

### Fixed fetchStores Function
**Before:**
```tsx
const fetchStores = async () => {
  try {
    const response = await fetch(`/api/tenant/stores`)
    if (response.ok) {
      const data = await response.json()
      setStores(data.data || data)
    }
  } catch (error) {
    console.error("Failed to fetch stores:", error)
  }
}
```

**After:**
```tsx
const fetchStores = async () => {
  try {
    const response = await fetch(`/api/tenant/stores`)
    if (response.ok) {
      const data = await response.json()
      // API returns { stores: [...], pagination: {...} }
      setStores(Array.isArray(data.stores) ? data.stores : [])
    }
  } catch (error) {
    console.error("Failed to fetch stores:", error)
    setStores([]) // Ensure stores is always an array
  }
}
```

## Key Improvements

1. **Correct Property Access**: Now accessing `data.employees` and `data.stores` instead of `data.data`
2. **Array Validation**: Using `Array.isArray()` check before setting state
3. **Error Handling**: Setting empty array `[]` in catch block to prevent map errors
4. **Type Safety**: Ensures state is always an array, even if API returns unexpected data

## API Response Structures

### Employees API (`/api/tenant/employees`)
```json
{
  "employees": [
    {
      "id": "string",
      "firstName": "string",
      "lastName": "string",
      "email": "string",
      "phone": "string",
      "roleId": "string",
      "role": "string",
      "isActive": boolean,
      ...
    }
  ],
  "pagination": {
    "page": number,
    "limit": number,
    "total": number,
    "totalPages": number
  },
  "employeesWithLogin": number
}
```

### Stores API (`/api/tenant/stores`)
```json
{
  "stores": [
    {
      "id": "string",
      "name": "string",
      "address": "string",
      "phone": "string",
      "isActive": boolean,
      ...
    }
  ],
  "pagination": {
    "page": number,
    "limit": number,
    "total": number,
    "totalPages": number
  }
}
```

## Files Modified
- `app/dashboard/cash-drawer-sessions/page.tsx`

## Testing
✅ No TypeScript errors
✅ Both fetch functions properly handle API responses
✅ State is always initialized as array (no map errors)
✅ Error cases handled gracefully

## Related Issues Fixed
- Select component empty value warnings (fixed in `SELECT_COMPONENT_FIX.md`)
- API response structure alignment with actual endpoint implementations
