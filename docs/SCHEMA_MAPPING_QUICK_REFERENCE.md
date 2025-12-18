# Quick Reference: ProjectHistory Schema Mapping

## At-a-Glance Comparison

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        PRISMA SCHEMA → DATABASE TABLE                        │
├─────────────────────┬─────────────────────┬────────────────┬────────────────┤
│ Prisma Field        │ Database Column     │ Type           │ Status         │
├─────────────────────┼─────────────────────┼────────────────┼────────────────┤
│ id                  │ id                  │ TEXT           │ ✅ PRIMARY KEY │
│ projectId           │ project_id          │ TEXT           │ ✅ NOT NULL    │
│ employeeId          │ employee_id         │ TEXT           │ ✅ NULLABLE    │
│ action              │ action              │ TEXT           │ ✅ NOT NULL    │
│ field               │ field               │ TEXT           │ ✅ NULLABLE    │
│ oldValue            │ old_value           │ TEXT           │ ✅ NULLABLE    │
│ newValue            │ new_value           │ TEXT           │ ✅ NULLABLE    │
│ reason              │ reason              │ TEXT           │ ✅ NULLABLE    │
│ createdAt           │ created_at          │ TIMESTAMP(3)   │ ✅ DEFAULT NOW │
└─────────────────────┴─────────────────────┴────────────────┴────────────────┘
```

## Foreign Keys

```
┌──────────────────────────────────────────────────────────────────────────┐
│                              RELATIONSHIPS                                │
├────────────────┬──────────────────────┬───────────────────┬──────────────┤
│ Field          │ References           │ On Delete         │ Status       │
├────────────────┼──────────────────────┼───────────────────┼──────────────┤
│ project_id     │ projects(id)         │ CASCADE           │ ✅ MATCH     │
│ employee_id    │ employees(id)        │ SET NULL          │ ✅ MATCH     │
└────────────────┴──────────────────────┴───────────────────┴──────────────┘
```

## Indexes

```
┌──────────────────────────────────────────────────────────────────────────┐
│                                INDEXES                                    │
├──────────────────────────┬──────────────────────────────┬───────────────┤
│ Prisma Index             │ Database Index               │ Status        │
├──────────────────────────┼──────────────────────────────┼───────────────┤
│ @@index([projectId])     │ idx_project_history_project  │ ✅ MATCH      │
│ @@index([employeeId])    │ idx_project_history_employee │ ✅ MATCH      │
│ @@index([createdAt])     │ idx_project_history_created  │ ✅ MATCH      │
└──────────────────────────┴──────────────────────────────┴───────────────┘
```

## Field Usage Examples

### Action Values
```typescript
// Common action types used in the application
"CREATED"          // Project created
"UPDATED"          // General update
"STATUS_CHANGED"   // Status field changed
"PRIORITY_CHANGED" // Priority field changed
"ARCHIVED"         // Project archived
"UNARCHIVED"       // Project unarchived
```

### Field Values
```typescript
// Field names that are tracked
"status"      // Project status changes
"priority"    // Project priority changes
"isArchived"  // Archive/unarchive actions
"budget"      // Budget changes (future)
"endDate"     // Date changes (future)
```

### Example Record

**Prisma Query:**
```typescript
await prisma.projectHistory.create({
  data: {
    id: "ch_1234567890",
    projectId: "proj_abc123",
    employeeId: "emp_xyz789",
    action: "STATUS_CHANGED",
    field: "status",
    oldValue: "PLANNING",
    newValue: "ACTIVE",
    reason: "Kickoff meeting completed",
    createdAt: new Date(),
  }
})
```

**Database Record:**
```
| id             | project_id  | employee_id | action         | field  | old_value | new_value | reason                    | created_at          |
|----------------|-------------|-------------|----------------|--------|-----------|-----------|---------------------------|---------------------|
| ch_1234567890  | proj_abc123 | emp_xyz789  | STATUS_CHANGED | status | PLANNING  | ACTIVE    | Kickoff meeting completed | 2025-12-10 10:30:00 |
```

## Query Examples

### Get Project History (API)
```typescript
const history = await prisma.projectHistory.findMany({
  where: { projectId: id },
  include: {
    employee: {
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
      },
    },
  },
  orderBy: {
    createdAt: 'desc',
  },
})
```

### Create History Entry (Transaction)
```typescript
await prisma.$transaction(async (tx) => {
  // Update project
  await tx.project.update({ ... })
  
  // Log history
  await tx.projectHistory.createMany({
    data: [{
      id: `ch_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      projectId: id,
      employeeId: employee?.id || null,
      action: "STATUS_CHANGED",
      field: "status",
      oldValue: "PLANNING",
      newValue: "ACTIVE",
      reason: reason || null,
      createdAt: new Date(),
    }]
  })
})
```

## Verification Checklist

- ✅ Schema defines ProjectHistory model
- ✅ Database has project_history table
- ✅ All 9 fields present and typed correctly
- ✅ Foreign keys to projects and employees
- ✅ Cascade delete for projects
- ✅ Set NULL for employees (preserves history)
- ✅ Indexes on projectId, employeeId, createdAt
- ✅ Prisma client generated
- ✅ Migration completed on all tenants
- ✅ API endpoints implemented
- ✅ UI displays history timeline
- ✅ Automatic logging on status/priority/archive changes

## Files Reference

| File | Purpose | Location |
|------|---------|----------|
| **Schema** | Prisma model definition | `prisma/schema-tenant.prisma` (lines 2111-2130) |
| **Manager** | Table creation for new tenants | `lib/tenant-database-manager.ts` (lines 2212-2270) |
| **Migration** | Update existing tenants | `scripts/migrate-project-history.ts` |
| **API Create** | Update endpoint with history | `app/api/tenant/projects/[id]/route.ts` (lines 210-268) |
| **API Read** | Fetch history | `app/api/tenant/projects/[id]/history/route.ts` |
| **UI Display** | Show timeline | `app/dashboard/projects/[id]/page.tsx` (lines 1026-1120) |

## Status: ✅ FULLY SYNCHRONIZED

Both schema and database definitions are **perfectly aligned** and ready for production use! 🎉
