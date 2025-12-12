# Project Management Module - Quick Start Guide

## 🚀 Quick Setup (5 Minutes)

### Step 1: Update Database Schema

```powershell
# Push the schema changes to your database
npx prisma db push --schema=./prisma/schema-tenant.prisma

# Generate the Prisma client
npx prisma generate --schema=./prisma/schema-tenant.prisma
```

### Step 2: Migrate Tenant Databases

```powershell
# Migrate all tenants at once
.\migrate-project-module.ps1 -All

# Or migrate a specific tenant
.\migrate-project-module.ps1 -TenantId "your-tenant-id"
```

### Step 3: Seed RBAC Permissions

```powershell
# Seed permissions for all tenants
.\seed-project-rbac.ps1 -All

# Or seed for a specific tenant
.\seed-project-rbac.ps1 -TenantId "your-tenant-id"
```

### Step 4: Assign Permissions

1. Navigate to `/dashboard/roles` in your application
2. Edit roles (Admin, Manager, etc.)
3. Assign project management permissions
4. Save changes

### Step 5: Test the API

```bash
# Test creating a project
curl -X POST http://localhost:3000/api/tenant/projects \
  -H "Content-Type: application/json" \
  -H "X-Tenant-ID: your-tenant-id" \
  -d '{
    "name": "Test Project",
    "code": "TEST-001",
    "status": "PLANNING",
    "priority": "MEDIUM"
  }'

# Test getting projects
curl http://localhost:3000/api/tenant/projects?tenantId=your-tenant-id
```

## 📋 What's Included

### ✅ Database Schema
- **Projects**: Full project lifecycle management
- **Tasks**: Task tracking with subtask support
- **Timesheets**: Time tracking and approval workflow
- **Supporting tables**: Comments, history, team members

### ✅ API Endpoints
- `/api/tenant/projects` - Project management
- `/api/tenant/projects/[id]` - Individual project operations
- `/api/tenant/tasks` - Task management
- `/api/tenant/timesheets` - Timesheet tracking
- `/api/tenant/timesheets/[id]/approve` - Timesheet approval

### ✅ RBAC Permissions
- 18 granular permissions across projects, tasks, and timesheets
- Module definition for "Project Management"
- Ready for role assignment

### ✅ Migration Scripts
- PowerShell scripts for automated migration
- Batch file wrappers for easy execution
- Support for single tenant or bulk migration

## 🎯 Next Steps

### 1. Build the UI (Recommended)

Create the following components:

#### Project List Page
```typescript
// app/dashboard/projects/page.tsx
- Display projects in a grid or table
- Filter by status, priority, client
- Search functionality
- Create new project button
```

#### Project Detail Page
```typescript
// app/dashboard/projects/[id]/page.tsx
- Project overview and details
- Task list for the project
- Team members section
- Time tracking summary
- Comments/activity feed
```

#### Task Board
```typescript
// app/dashboard/projects/[id]/tasks/page.tsx
- Kanban board view (columns for TODO, IN_PROGRESS, DONE, etc.)
- Drag and drop task cards
- Quick task creation
- Task filtering
```

#### Timesheet Entry Form
```typescript
// app/dashboard/timesheets/page.tsx
- Calendar view for selecting dates
- Quick time entry form
- Daily/weekly summary
- Submit for approval button
```

### 2. Add Navigation

Update your sidebar to include:

```typescript
{
  title: "Projects",
  icon: IconChecklist,
  href: "/dashboard/projects",
  module: "project_management",
},
{
  title: "Tasks",
  icon: IconListCheck,
  href: "/dashboard/tasks",
  module: "project_management",
},
{
  title: "Timesheets",
  icon: IconClock,
  href: "/dashboard/timesheets",
  module: "project_management",
},
```

### 3. Create Dashboard Widgets

Add project summary cards to your main dashboard:

```typescript
// Active Projects Count
// Tasks Due This Week
// Hours Logged This Week
// Projects by Status Chart
```

### 4. Implement Advanced Features

Consider adding:
- **Gantt charts** for project timelines
- **Resource allocation** views
- **Budget tracking** and alerts
- **Automated notifications** for task assignments
- **Reports and analytics** for project performance
- **File attachments** for projects and tasks
- **Project templates** for quick setup
- **Time tracking timer** with start/stop functionality

## 📖 API Usage Examples

### Create a Project

```typescript
const response = await fetch('/api/tenant/projects', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-Tenant-ID': tenantId,
  },
  body: JSON.stringify({
    name: 'Website Redesign',
    code: 'WEB-2024-001',
    description: 'Complete redesign of company website',
    clientId: 'client-123',
    managerId: 'emp-456',
    status: 'PLANNING',
    priority: 'HIGH',
    startDate: '2024-01-01',
    endDate: '2024-06-30',
    budget: 50000,
    tags: ['web', 'design'],
  }),
})

const project = await response.json()
```

### Create a Task

```typescript
const response = await fetch('/api/tenant/tasks', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-Tenant-ID': tenantId,
  },
  body: JSON.stringify({
    projectId: project.id,
    title: 'Design homepage mockup',
    taskNumber: 'TASK-001',
    description: 'Create initial homepage design',
    assigneeId: 'emp-789',
    status: 'TODO',
    priority: 'HIGH',
    dueDate: '2024-02-15',
    estimatedHours: 8,
  }),
})

const task = await response.json()
```

### Log Time

```typescript
const response = await fetch('/api/tenant/timesheets', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-Tenant-ID': tenantId,
  },
  body: JSON.stringify({
    projectId: project.id,
    taskId: task.id,
    employeeId: currentUser.id,
    date: new Date().toISOString(),
    hours: 6.5,
    description: 'Worked on homepage design mockups',
    billable: true,
    hourlyRate: 75,
  }),
})

const timesheet = await response.json()
```

## 🔧 Troubleshooting

### Database Schema Issues

**Problem**: Tables not created
```powershell
# Solution: Force push the schema
npx prisma db push --schema=./prisma/schema-tenant.prisma --accept-data-loss
```

**Problem**: Prisma client not updated
```powershell
# Solution: Regenerate the client
rm -rf node_modules/@prisma/client-tenant
npx prisma generate --schema=./prisma/schema-tenant.prisma
```

### Permission Issues

**Problem**: API returns "Unauthorized"
- Verify user is logged in
- Check session is valid
- Ensure tenant ID is provided

**Problem**: API returns "Permission denied"
- Verify RBAC permissions are seeded
- Check user's role has appropriate permissions
- Assign permissions in `/dashboard/roles`

### Migration Issues

**Problem**: Migration script fails
```powershell
# Check Node.js and npm are installed
node --version
npm --version

# Verify Prisma CLI is available
npx prisma --version

# Check database connection
npx prisma db pull --schema=./prisma/schema-tenant.prisma
```

## 📚 Additional Resources

- **Full Documentation**: See `PROJECT_MODULE_README.md`
- **Prisma Schema**: `prisma/schema-tenant.prisma`
- **API Routes**: `app/api/tenant/projects/`, `tasks/`, `timesheets/`
- **Migration Scripts**: `migrate-project-module.ps1`, `seed-project-rbac.ps1`

## 💡 Tips

1. **Start Simple**: Begin with basic project and task management before adding advanced features
2. **Test with One Tenant**: Test thoroughly with a single tenant before migrating all tenants
3. **Use TypeScript**: Leverage TypeScript types from Prisma for type-safe development
4. **Follow Patterns**: Study existing modules (appointments, sales-orders) for UI patterns
5. **Mobile First**: Consider mobile-responsive design for time tracking on the go

## ✅ Checklist

- [ ] Database schema pushed
- [ ] Prisma client generated
- [ ] Tenant databases migrated
- [ ] RBAC permissions seeded
- [ ] Permissions assigned to roles
- [ ] API endpoints tested
- [ ] Navigation updated
- [ ] UI components created
- [ ] Dashboard widgets added
- [ ] User documentation written

## 🎉 Success!

You now have a fully functional project management backend! The API is ready to use, and you can start building the frontend components to interact with it.

**Need help?** Review the full documentation in `PROJECT_MODULE_README.md` for detailed information about the schema, API endpoints, and usage examples.

---

**Quick Links**:
- [Full Documentation](./PROJECT_MODULE_README.md)
- [Prisma Schema](./prisma/schema-tenant.prisma)
- [Migration Script](./migrate-project-module.ps1)
- [RBAC Seeding](./seed-project-rbac.ps1)
