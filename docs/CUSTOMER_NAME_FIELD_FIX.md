# Customer Name Field Fix

## Issue
Error: `Unknown field 'name' for select statement on model 'Customer'`

The API was trying to select a `name` field from the Customer model, but the schema only has `firstName` and `lastName` fields.

## Root Cause
The Customer model in the database schema uses separate `firstName` and `lastName` fields instead of a single `name` field:

```prisma
model Customer {
  id        String  @id @default(cuid())
  firstName String
  lastName  String
  email     String? @unique
  phone     String?
  // ...
}
```

## Files Fixed

### 1. API Route - Project Detail
**File:** `app/api/tenant/projects/[id]/route.ts`

**Changed:**
```typescript
// Before
client: {
  select: {
    id: true,
    name: true,        // ❌ Doesn't exist
    firstName: true,
    lastName: true,
    email: true,
    phone: true,
  },
}

// After
client: {
  select: {
    id: true,
    firstName: true,   // ✅ Correct
    lastName: true,
    email: true,
    phone: true,
  },
}
```

### 2. UI - Project Detail Page
**File:** `app/dashboard/projects/[id]/page.tsx`

**TypeScript Interface:**
```typescript
// Before
client?: {
  id: string
  name: string       // ❌ Wrong
}

// After
client?: {
  id: string
  firstName: string  // ✅ Correct
  lastName: string
}
```

**Display Code:**
```typescript
// Before
<p className="text-sm">{project.client?.name || "Not assigned"}</p>

// After
<p className="text-sm">
  {project.client
    ? `${project.client.firstName} ${project.client.lastName}`
    : "Not assigned"}
</p>
```

### 3. UI - Project Form Component
**File:** `components/tenant/projects/project-form.tsx`

**Changed:**
```typescript
// Before
{clients.map((client) => (
  <SelectItem key={client.id} value={client.id}>
    {client.name}
  </SelectItem>
))}

// After
{clients.map((client) => (
  <SelectItem key={client.id} value={client.id}>
    {client.firstName} {client.lastName}
  </SelectItem>
))}
```

## Verification

All files now correctly use `firstName` and `lastName` instead of `name`:

✅ **API Route:** Returns `firstName` and `lastName` from database  
✅ **TypeScript:** Interfaces updated to match  
✅ **UI Display:** Concatenates first and last name  
✅ **Dropdowns:** Shows full name in client selection  

## Related Files (Already Correct)

These files were already using the correct field names:
- `app/api/tenant/projects/route.ts` - Project list API
- `app/api/tenant/customers/route.ts` - Customers API

## Testing

To verify the fix works:
1. Visit a project detail page
2. Check that client name displays correctly (e.g., "John Doe")
3. Edit a project and verify client dropdown shows full names
4. Create a new project and select a client
5. No more "Unknown field 'name'" errors

## Conclusion

The issue is now completely resolved. All references to `client.name` have been replaced with proper `firstName` and `lastName` handling throughout the project module.
