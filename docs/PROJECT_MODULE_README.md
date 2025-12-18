# Project Management Module

## Overview

The Project Management Module is a comprehensive solution for managing projects, tasks, and timesheets in your SaaS application. This module enables teams to track project progress, assign tasks, monitor time spent, and manage team productivity.

## Features

### 📊 Project Management
- **Create and manage projects** with full lifecycle tracking
- **Project details**: name, code, description, client assignment, project manager
- **Status tracking**: PLANNING, ACTIVE, ON_HOLD, COMPLETED, CANCELLED, ARCHIVED
- **Priority levels**: LOW, MEDIUM, HIGH, URGENT
- **Financial tracking**: budget, actual cost, currency support
- **Timeline management**: planned and actual start/end dates
- **Progress tracking**: percentage-based progress indicator
- **Team management**: add/remove project members with role assignments
- **Tagging and categorization**: custom tags and color coding
- **Custom fields**: extensible custom field support

### ✅ Task Management
- **Create and organize tasks** within projects
- **Task hierarchy**: support for parent-child task relationships (subtasks)
- **Task assignment**: assign tasks to team members
- **Status workflow**: TODO → IN_PROGRESS → IN_REVIEW → BLOCKED → DONE → CANCELLED
- **Priority management**: categorize tasks by urgency
- **Time estimation**: set estimated hours and track actual hours
- **Progress tracking**: monitor task completion percentage
- **Due dates**: set and track task deadlines
- **Task dependencies**: link related tasks
- **Comments and collaboration**: team discussion on tasks
- **Audit trail**: complete history of task changes

### ⏱️ Timesheet & Time Tracking
- **Time entry**: log hours worked on projects and tasks
- **Flexible tracking**: support for daily hours or start/end time tracking
- **Billable vs non-billable**: mark time entries as billable or non-billable
- **Hourly rates**: configure billing rates per employee or entry
- **Approval workflow**: submit → approve/reject timesheets
- **Time aggregation**: automatic calculation of actual hours on tasks
- **Reporting**: summary of hours and costs by project/task/employee
- **Date range filtering**: view timesheets for specific periods

## Database Schema

### Core Models

#### Project
```prisma
model Project {
  id              String
  name            String
  code            String          // Unique project code (e.g., "PROJ-2024-001")
  description     String?
  clientId        String?         // Link to Customer
  managerId       String?         // Link to Employee (project manager)
  status          ProjectStatus   // PLANNING, ACTIVE, ON_HOLD, etc.
  priority        ProjectPriority // LOW, MEDIUM, HIGH, URGENT
  startDate       DateTime?
  endDate         DateTime?
  actualStartDate DateTime?
  actualEndDate   DateTime?
  budget          Decimal?
  actualCost      Decimal
  currency        String
  progress        Int             // 0-100
  isActive        Boolean
  isArchived      Boolean
  tags            String[]
  color           String?
  customFields    Json?
}
```

#### Task
```prisma
model Task {
  id              String
  projectId       String
  parentTaskId    String?         // For subtasks
  title           String
  description     String?
  taskNumber      String          // Task identifier
  assigneeId      String?
  reporterId      String?
  status          TaskStatus      // TODO, IN_PROGRESS, DONE, etc.
  priority        TaskPriority
  startDate       DateTime?
  dueDate         DateTime?
  completedAt     DateTime?
  estimatedHours  Decimal?
  actualHours     Decimal         // Calculated from timesheets
  progress        Int             // 0-100
  tags            String[]
  labels          String[]
  customFields    Json?
}
```

#### Timesheet
```prisma
model Timesheet {
  id              String
  projectId       String
  taskId          String?
  employeeId      String
  date            DateTime
  startTime       DateTime?
  endTime         DateTime?
  hours           Decimal
  description     String?
  notes           String?
  status          TimesheetStatus // DRAFT, SUBMITTED, APPROVED, REJECTED
  billable        Boolean
  hourlyRate      Decimal?
  totalAmount     Decimal?
  approvedBy      String?
  approvedAt      DateTime?
  rejectedBy      String?
  rejectedAt      DateTime?
  rejectionReason String?
}
```

#### Supporting Models
- **ProjectMember**: Team members assigned to projects with roles
- **ProjectComment**: Comments on projects
- **TaskComment**: Comments on tasks
- **TaskHistory**: Audit trail for task changes

### Enums

```typescript
enum ProjectStatus {
  PLANNING, ACTIVE, ON_HOLD, COMPLETED, CANCELLED, ARCHIVED
}

enum ProjectPriority {
  LOW, MEDIUM, HIGH, URGENT
}

enum ProjectMemberRole {
  OWNER, MANAGER, MEMBER, VIEWER
}

enum TaskStatus {
  TODO, IN_PROGRESS, IN_REVIEW, BLOCKED, DONE, CANCELLED
}

enum TaskPriority {
  LOW, MEDIUM, HIGH, URGENT
}

enum TimesheetStatus {
  DRAFT, SUBMITTED, APPROVED, REJECTED, INVOICED
}
```

## API Endpoints

### Projects API

#### List Projects
```http
GET /api/tenant/projects?tenantId={id}&search={query}&status={status}&priority={priority}
```

Query Parameters:
- `search`: Search by name, code, or description
- `status`: Filter by project status
- `priority`: Filter by priority level
- `managerId`: Filter by project manager
- `clientId`: Filter by client
- `isArchived`: Filter archived projects (true/false)
- `page`: Page number (default: 1)
- `limit`: Items per page (default: 20)

#### Create Project
```http
POST /api/tenant/projects
Content-Type: application/json
X-Tenant-ID: {tenantId}

{
  "name": "Website Redesign",
  "code": "PROJ-2024-001",
  "description": "Complete website redesign project",
  "clientId": "client123",
  "managerId": "emp456",
  "status": "PLANNING",
  "priority": "HIGH",
  "startDate": "2024-01-01",
  "endDate": "2024-06-30",
  "budget": 50000,
  "currency": "USD",
  "tags": ["web", "design"],
  "color": "#3B82F6"
}
```

#### Get Project
```http
GET /api/tenant/projects/{id}?tenantId={id}
```

#### Update Project
```http
PATCH /api/tenant/projects/{id}
Content-Type: application/json
X-Tenant-ID: {tenantId}

{
  "status": "ACTIVE",
  "progress": 25,
  "actualStartDate": "2024-01-15"
}
```

#### Delete Project
```http
DELETE /api/tenant/projects/{id}?tenantId={id}
```

### Tasks API

#### List Tasks
```http
GET /api/tenant/tasks?tenantId={id}&projectId={projectId}&status={status}
```

Query Parameters:
- `projectId`: Filter by project (required for most views)
- `search`: Search by title, task number, or description
- `status`: Filter by task status
- `priority`: Filter by priority
- `assigneeId`: Filter by assigned employee
- `reporterId`: Filter by reporter
- `page`: Page number (default: 1)
- `limit`: Items per page (default: 50)

#### Create Task
```http
POST /api/tenant/tasks
Content-Type: application/json
X-Tenant-ID: {tenantId}

{
  "projectId": "proj123",
  "title": "Design homepage mockup",
  "taskNumber": "TASK-001",
  "description": "Create initial homepage design mockup",
  "assigneeId": "emp456",
  "status": "TODO",
  "priority": "HIGH",
  "dueDate": "2024-02-15",
  "estimatedHours": 8,
  "tags": ["design", "homepage"]
}
```

### Timesheets API

#### List Timesheets
```http
GET /api/tenant/timesheets?tenantId={id}&projectId={projectId}&startDate={date}&endDate={date}
```

Query Parameters:
- `projectId`: Filter by project
- `taskId`: Filter by task
- `employeeId`: Filter by employee
- `status`: Filter by timesheet status
- `startDate`: Filter by date range start
- `endDate`: Filter by date range end
- `billable`: Filter billable entries (true/false)
- `page`: Page number (default: 1)
- `limit`: Items per page (default: 50)

Response includes:
- Paginated timesheet entries
- Summary totals (total hours, total amount)

#### Create Timesheet Entry
```http
POST /api/tenant/timesheets
Content-Type: application/json
X-Tenant-ID: {tenantId}

{
  "projectId": "proj123",
  "taskId": "task456",
  "employeeId": "emp789",
  "date": "2024-01-15",
  "hours": 6.5,
  "description": "Worked on homepage design",
  "billable": true,
  "hourlyRate": 75,
  "status": "DRAFT"
}
```

#### Approve Timesheet
```http
PATCH /api/tenant/timesheets/{id}/approve
X-Tenant-ID: {tenantId}
```

## Installation & Setup

### 1. Database Migration

The project module has already been added to the Prisma schema. Now you need to push the changes to your tenant databases.

```powershell
# Update the database schema
npx prisma db push --schema=./prisma/schema-tenant.prisma

# Generate Prisma client with new models
npx prisma generate --schema=./prisma/schema-tenant.prisma
```

### 2. Migrate All Tenants

Run the migration script to update all tenant databases:

```powershell
# Migrate all tenants
.\migrate-project-module.ps1 -All

# Or migrate a specific tenant
.\migrate-project-module.ps1 -TenantId "tenant-id-here"
```

On Windows, you can also use the batch file:
```batch
migrate-project-module.bat -All
```

### 3. Seed RBAC Permissions

Add project management permissions to all tenants:

```powershell
# Seed all tenants
.\seed-project-rbac.ps1 -All

# Or seed a specific tenant
.\seed-project-rbac.ps1 -TenantId "tenant-id-here"
```

Batch file alternative:
```batch
seed-project-rbac.bat -All
```

This will create the following permissions:
- **Projects**: create, read, update, delete, archive, manage_members
- **Tasks**: create, read, update, delete, assign, update_status
- **Timesheets**: create, read, update, delete, submit, approve, reject, read_all

### 4. Assign Permissions to Roles

After seeding, go to your dashboard and assign these permissions to appropriate roles:

1. Navigate to `/dashboard/roles`
2. Edit each role
3. Assign project management permissions
4. Save changes

## RBAC Permissions

The module includes comprehensive role-based access control:

### Project Permissions
- `project:create` - Create new projects
- `project:read` - View projects
- `project:update` - Update project details
- `project:delete` - Delete projects
- `project:archive` - Archive/unarchive projects
- `project:manage_members` - Add/remove project members

### Task Permissions
- `task:create` - Create new tasks
- `task:read` - View tasks
- `task:update` - Update task details
- `task:delete` - Delete tasks
- `task:assign` - Assign tasks to team members
- `task:update_status` - Update task status

### Timesheet Permissions
- `timesheet:create` - Create timesheet entries
- `timesheet:read` - View own timesheet entries
- `timesheet:update` - Update own timesheet entries
- `timesheet:delete` - Delete own timesheet entries
- `timesheet:submit` - Submit timesheets for approval
- `timesheet:approve` - Approve timesheet entries
- `timesheet:reject` - Reject timesheet entries
- `timesheet:read_all` - View all team timesheets

## Usage Examples

### Creating a Project Workflow

1. **Create a project** with basic details
2. **Add team members** to the project with appropriate roles
3. **Create tasks** for the project with assignments
4. **Track time** against tasks using timesheets
5. **Monitor progress** through dashboard views
6. **Update status** as project progresses
7. **Complete or archive** when finished

### Time Tracking Workflow

1. **Employee logs time** daily for their tasks
2. **Timesheet status**: Starts as DRAFT
3. **Employee submits** for approval (status → SUBMITTED)
4. **Manager reviews** timesheet entries
5. **Manager approves/rejects** (status → APPROVED or REJECTED)
6. **Approved entries** can be used for billing/invoicing

## Next Steps

1. **Build UI Components**: Create React components for the project management interface
   - Project list and detail pages
   - Task board/kanban view
   - Timesheet entry forms
   - Dashboard widgets

2. **Add Navigation**: Update the sidebar to include project management links

3. **Create Dashboard Widgets**: Add project summary cards to the main dashboard

4. **Implement Real-time Updates**: Consider adding WebSocket support for live task updates

5. **Add Reporting**: Create reports for project profitability, time tracking, resource utilization

6. **Integrate with Other Modules**: Connect projects with invoicing, accounting, etc.

## File Structure

```
prisma/
  └── schema-tenant.prisma          # Updated with project models

app/
  └── api/
      └── tenant/
          ├── projects/
          │   ├── route.ts           # List & create projects
          │   └── [id]/
          │       └── route.ts       # Get, update, delete project
          ├── tasks/
          │   └── route.ts           # List & create tasks
          └── timesheets/
              ├── route.ts           # List & create timesheets
              └── [id]/
                  └── approve/
                      └── route.ts   # Approve timesheet

migrate-project-module.ps1           # PowerShell migration script
migrate-project-module.bat           # Batch wrapper
seed-project-rbac.ps1                # RBAC seeding script
seed-project-rbac.bat                # Batch wrapper
PROJECT_MODULE_README.md             # This file
```

## Technical Details

### Multi-Tenancy
- All APIs use `getTenantClient()` to ensure tenant isolation
- Each tenant has separate project data in their own database
- No cross-tenant data leakage

### Authentication & Authorization
- All endpoints require authentication via `getServerSession()`
- Permission checks should be implemented at the route level
- Use the seeded RBAC permissions for authorization

### Data Relationships
- Projects can have multiple tasks and timesheets
- Tasks can have subtasks (parent-child relationship)
- Timesheets link to both projects and tasks
- Employees can be project members, task assignees, and timesheet creators

### Calculated Fields
- `Task.actualHours`: Automatically calculated from related timesheet entries
- `Project.actualCost`: Can be calculated from timesheet amounts
- `Timesheet.totalAmount`: Calculated as hours × hourlyRate

## Support & Troubleshooting

### Common Issues

**Issue**: "Project module tables not found"
- **Solution**: Run `npx prisma db push --schema=./prisma/schema-tenant.prisma`

**Issue**: "Permission denied"
- **Solution**: Ensure RBAC permissions are seeded and assigned to user's role

**Issue**: "Tenant not found"
- **Solution**: Verify the tenant ID is correct and the user has access to that tenant

### Migration Verification

To verify the migration was successful:

```sql
-- Check if tables exist in tenant database
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN ('projects', 'tasks', 'timesheets', 'project_members');
```

## Contributing

When extending this module:

1. Follow the existing patterns in other modules (appointments, sales-orders)
2. Maintain multi-tenancy isolation
3. Add appropriate RBAC permissions
4. Update this documentation
5. Test with multiple tenants

## License

This module is part of your SaaS application and follows the same license.

---

**Created**: December 2024
**Version**: 1.0.0
**Status**: Ready for UI implementation
