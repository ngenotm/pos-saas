# Next.js 15 Dynamic Params Fix

## Issue
Error: `Route "/api/tenant/projects/[id]" used params.id. params should be awaited before using its properties.`

This is a breaking change in Next.js 15 where dynamic route parameters must be awaited before accessing their properties.

## Root Cause
In Next.js 15, the `params` object in API routes is now a Promise and must be awaited before accessing its properties. This change was made to support streaming and partial prerendering.

## Solution Pattern

### Before (Next.js 14 and earlier):
```typescript
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const projectId = params.id  // ❌ Direct access
  // ...
}
```

### After (Next.js 15):
```typescript
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params  // ✅ Await first
  // ...use id
}
```

## Files Fixed

### 1. Project Detail API
**File:** `app/api/tenant/projects/[id]/route.ts`

**Fixed Routes:**
- `GET /api/tenant/projects/[id]` - Get project details
- `PATCH /api/tenant/projects/[id]` - Update project
- `DELETE /api/tenant/projects/[id]` - Delete project

**Changes:**
```typescript
// Before
{ params }: { params: { id: string } }
const project = await prisma.project.findUnique({
  where: { id: params.id }
})

// After
{ params }: { params: Promise<{ id: string }> }
const { id } = await params
const project = await prisma.project.findUnique({
  where: { id }
})
```

### 2. Tasks API
**File:** `app/api/tenant/projects/[id]/tasks/route.ts`

**Fixed Routes:**
- `GET /api/tenant/projects/[id]/tasks` - Get all tasks
- `POST /api/tenant/projects/[id]/tasks` - Create task

**Changes:**
```typescript
// GET
const { id } = await params
const tasks = await prisma.task.findMany({
  where: { projectId: id }
})

// POST
const { id } = await params
const taskCount = await prisma.task.count({
  where: { projectId: id }
})
const task = await prisma.task.create({
  data: {
    projectId: id,
    // ...
  }
})
```

### 3. Timesheets API
**File:** `app/api/tenant/projects/[id]/timesheets/route.ts`

**Fixed Routes:**
- `GET /api/tenant/projects/[id]/timesheets` - Get all timesheets
- `POST /api/tenant/projects/[id]/timesheets` - Log time

**Changes:**
```typescript
// GET
const { id } = await params
const timesheets = await prisma.timesheet.findMany({
  where: { projectId: id }
})

// POST
const { id } = await params
const timesheet = await prisma.timesheet.create({
  data: {
    projectId: id,
    // ...
  }
})
```

### 4. Members API
**File:** `app/api/tenant/projects/[id]/members/route.ts`

**Fixed Routes:**
- `GET /api/tenant/projects/[id]/members` - Get team members
- `POST /api/tenant/projects/[id]/members` - Add member
- `DELETE /api/tenant/projects/[id]/members` - Remove member

**Changes:**
```typescript
// GET
const { id } = await params
const members = await prisma.projectMember.findMany({
  where: { projectId: id }
})

// POST
const { id } = await params
const existingMember = await prisma.projectMember.findFirst({
  where: {
    projectId: id,
    employeeId: body.employeeId
  }
})
const member = await prisma.projectMember.create({
  data: {
    projectId: id,
    // ...
  }
})

// DELETE
const { id } = await params
if (member.projectId !== id) {
  // validation
}
```

## Migration Pattern

For any dynamic route `[param]/route.ts`, follow this pattern:

### Step 1: Update Type
```typescript
// Before
{ params }: { params: { param: string } }

// After
{ params }: { params: Promise<{ param: string }> }
```

### Step 2: Await and Destructure
```typescript
// Add at the start of the function
const { param } = await params
```

### Step 3: Replace All References
```typescript
// Replace all instances of params.param with param
// Before: params.param
// After: param
```

## Benefits of This Change

1. **Streaming Support:** Allows Next.js to stream responses while params are being resolved
2. **Partial Prerendering:** Enables better performance with partial prerendering
3. **Better Error Handling:** Params resolution errors can be caught and handled
4. **Type Safety:** Clearer types showing that params are async

## Testing Checklist

After fixing, verify these routes work:

### Project Routes
- [ ] GET `/api/tenant/projects/[id]` - View project details
- [ ] PATCH `/api/tenant/projects/[id]` - Update project
- [ ] DELETE `/api/tenant/projects/[id]` - Delete project

### Task Routes
- [ ] GET `/api/tenant/projects/[id]/tasks` - List tasks
- [ ] POST `/api/tenant/projects/[id]/tasks` - Create task

### Timesheet Routes
- [ ] GET `/api/tenant/projects/[id]/timesheets` - List timesheets
- [ ] POST `/api/tenant/projects/[id]/timesheets` - Log time

### Member Routes
- [ ] GET `/api/tenant/projects/[id]/members` - List members
- [ ] POST `/api/tenant/projects/[id]/members` - Add member
- [ ] DELETE `/api/tenant/projects/[id]/members` - Remove member

## Additional Routes to Check

If you have other dynamic routes in your project, they may also need this fix:

```bash
# Search for dynamic route files
app/api/**/[*]/route.ts
app/api/**/[*]/[*]/route.ts
```

Common patterns:
- `[id]/route.ts`
- `[slug]/route.ts`
- `[userId]/route.ts`
- `[tenantId]/route.ts`

## Documentation

Next.js 15 Migration Guide:
https://nextjs.org/docs/messages/sync-dynamic-apis

Key points:
- `params` is now a Promise
- `searchParams` is now a Promise (for page components)
- `cookies()` must be awaited
- `headers()` must be awaited

## Conclusion

All project-related API routes have been updated to comply with Next.js 15's async params requirement. The routes now properly await the params object before accessing its properties.

✅ **All 9 route handlers fixed:**
- 3 in project detail API
- 2 in tasks API  
- 2 in timesheets API
- 3 in members API

No more "sync-dynamic-apis" errors! 🎉
