# Project Status Change Log Feature

This document describes the project history/activity log feature that tracks all changes made to projects.

## Overview

The project history feature provides a complete audit trail of all changes made to a project, including:
- Status changes (PLANNING → ACTIVE, ACTIVE → COMPLETED, etc.)
- Priority changes (LOW → HIGH, etc.)
- Project archival/unarchival
- Other field updates

## Database Schema

### ProjectHistory Model

```prisma
model ProjectHistory {
  id          String    @id @default(cuid())
  projectId   String
  employeeId  String?   // Employee who made the change
  
  action      String    // e.g., "CREATED", "UPDATED", "STATUS_CHANGED", "ARCHIVED"
  field       String?   // Field that was changed (e.g., "status", "priority", "budget")
  oldValue    String?   @db.Text
  newValue    String?   @db.Text
  reason      String?   @db.Text // Optional reason for change
  
  createdAt   DateTime  @default(now())
  
  // Relations
  project     Project   @relation(fields: [projectId], references: [id], onDelete: Cascade)
  employee    Employee? @relation(fields: [employeeId], references: [id], onDelete: SetNull)
  
  @@index([projectId])
  @@index([employeeId])
  @@index([createdAt])
  @@map("project_history")
}
```

## Migration

To add the project_history table to your tenant databases, run:

```bash
# Windows
migrate-project-history.bat

# Or run the SQL directly
psql -h <host> -U <user> -d <tenant_database> -f migrate-project-history.sql
```

The SQL file (`migrate-project-history.sql`) contains:
- Table creation with proper foreign keys
- Indexes for efficient querying
- Comments for documentation

## API Endpoints

### Get Project History

```
GET /api/tenant/projects/[id]/history
```

**Query Parameters:**
- `tenantId`: Tenant identifier (optional, can be in session)

**Response:**
```json
[
  {
    "id": "ch_xxx",
    "projectId": "proj_xxx",
    "employeeId": "emp_xxx",
    "action": "STATUS_CHANGED",
    "field": "status",
    "oldValue": "PLANNING",
    "newValue": "ACTIVE",
    "reason": "Project kickoff meeting completed",
    "createdAt": "2025-12-10T10:30:00Z",
    "employee": {
      "id": "emp_xxx",
      "firstName": "John",
      "lastName": "Doe",
      "email": "john@example.com"
    }
  }
]
```

### Update Project (with History Logging)

When updating a project via `PATCH /api/tenant/projects/[id]`, the following changes are automatically logged:

- **Status changes** → Action: `STATUS_CHANGED`
- **Priority changes** → Action: `PRIORITY_CHANGED`
- **Archival** → Action: `ARCHIVED`
- **Unarchival** → Action: `UNARCHIVED`
- **Other updates** → Action: `UPDATED`

**Example Request:**
```json
{
  "status": "COMPLETED",
  "reason": "All tasks completed successfully"
}
```

## UI Components

### History Tab

The project detail page includes a "History" tab that displays:

1. **Timeline View**: Chronological list of all changes
2. **User Attribution**: Shows who made each change
3. **Change Details**: Before/after values with color-coded badges
4. **Timestamps**: Formatted date and time of each change
5. **Reasons**: Optional explanatory text for why changes were made

### Features

- **Loading State**: Skeleton placeholders while fetching history
- **Empty State**: Friendly message when no history exists
- **Auto-refresh**: History reloads after status changes
- **Responsive Design**: Works on all screen sizes

## Action Types

| Action | Description | Triggers |
|--------|-------------|----------|
| `STATUS_CHANGED` | Project status was updated | Status field change |
| `PRIORITY_CHANGED` | Project priority was updated | Priority field change |
| `ARCHIVED` | Project was archived | isArchived set to true |
| `UNARCHIVED` | Project was unarchived | isArchived set to false |
| `UPDATED` | Other field was updated | Any other field change |
| `CREATED` | Project was created | Project creation (future) |

## Code Examples

### Logging a Status Change

The API automatically logs status changes. In the frontend:

```typescript
const handleStatusChange = async (newStatus: string) => {
  try {
    const response = await fetch(`/api/tenant/projects/${projectId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ 
        status: newStatus,
        reason: "Optional reason for the change" // Will be logged
      }),
    })
    
    if (!response.ok) throw new Error("Failed to update")
    
    // Refresh both project and history
    fetchProject()
    fetchHistory()
  } catch (error) {
    toast.error(error.message)
  }
}
```

### Fetching History

```typescript
const fetchHistory = async () => {
  try {
    const response = await fetch(`/api/tenant/projects/${projectId}/history`)
    if (!response.ok) throw new Error("Failed to fetch history")
    const data = await response.json()
    setHistory(data)
  } catch (error) {
    console.error("Error fetching history:", error)
  }
}
```

## Benefits

1. **Accountability**: Track who made what changes and when
2. **Compliance**: Meet audit requirements for project management
3. **Transparency**: Team members can see project evolution
4. **Debugging**: Understand how a project reached its current state
5. **Analytics**: Analyze project status transition patterns

## Future Enhancements

- [ ] Filter history by action type
- [ ] Export history as CSV/PDF
- [ ] Add history for all field changes (not just status/priority)
- [ ] Email notifications on status changes
- [ ] History comparison view
- [ ] Undo/revert functionality
- [ ] Bulk history export across projects

## Testing

To test the feature:

1. Run the migration to add the `project_history` table
2. Navigate to a project detail page
3. Change the project status using the dropdown
4. Click the "History" tab
5. Verify the status change is logged with correct details
6. Check that the employee who made the change is shown
7. Test with multiple status changes to see the timeline

## Troubleshooting

### History Not Showing

1. Verify `project_history` table exists in tenant database
2. Check browser console for API errors
3. Verify employee record exists and is linked to user account

### Status Changes Not Logged

1. Check API endpoint is updated with history logging code
2. Verify `ProjectHistory` model is in schema
3. Check database foreign key constraints are correct

## Related Files

- **Schema**: `prisma/schema-tenant.prisma`
- **Migration**: `migrate-project-history.sql`, `migrate-project-history.ps1`
- **API**: `app/api/tenant/projects/[id]/route.ts`, `app/api/tenant/projects/[id]/history/route.ts`
- **UI**: `app/dashboard/projects/[id]/page.tsx`
- **Helpers**: `lib/project-helpers.tsx`
