# Employee Pages Visual Structure

## Page Flow Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                                                                       │
│  EMPLOYEE LIST PAGE                                                   │
│  /dashboard/employees                                                │
│                                                                       │
│  ┌───────────────────────────────────────────────────────────────┐  │
│  │  Header                                                         │  │
│  │  • Title: Employees                                            │  │
│  │  • Subtitle: Manage employees                                  │  │
│  │  • Button: [+ Add Employee] ─────────────────┐                │  │
│  └───────────────────────────────────────────────┼────────────────┘  │
│                                                   │                   │
│  ┌───────────────────────────────────────────────┼────────────────┐  │
│  │  Filters & Search                             │                │  │
│  │  • Search box                                 │                │  │
│  │  • Status filter (Active/Inactive/All)        │                │  │
│  └───────────────────────────────────────────────┼────────────────┘  │
│                                                   │                   │
│  ┌───────────────────────────────────────────────┼────────────────┐  │
│  │  Employee Table                               │                │  │
│  │                                               │                │  │
│  │  Name     Email      Role    Status  Actions │                │  │
│  │  ─────────────────────────────────────────── │                │  │
│  │  John     john@...   Manager  Active   [👁] [✏] [🗑]          │  │
│  │  Doe                                     │   │   │            │  │
│  │                                          │   │   │            │  │
│  │  Jane     jane@...   Staff    Active   [👁] [✏] [🗑]          │  │
│  │  Smith                                   │   │   │            │  │
│  └──────────────────────────────────────────┼───┼───┼────────────┘  │
│                                             │   │   │               │
└─────────────────────────────────────────────┼───┼───┼───────────────┘
                                              │   │   │
                    ┌─────────────────────────┘   │   │
                    │                             │   │
                    ▼                             │   │
    ┌───────────────────────────────┐             │   │
    │                               │             │   │
    │  VIEW EMPLOYEE PAGE           │             │   │
    │  /dashboard/employees/:id     │             │   │
    │                               │             │   │
    │  ┌─────────────────────────┐  │             │   │
    │  │  Header                 │  │             │   │
    │  │  • [←] Back             │  │             │   │
    │  │  • Title: Employee Name │  │             │   │
    │  │  • [Edit] [Delete] ─────┼──┼─────────────┘   │
    │  └─────────────────────────┘  │                 │
    │                               │                 │
    │  ┌─────────────────────────┐  │                 │
    │  │  Details Card           │  │                 │
    │  │                         │  │                 │
    │  │  Status: Active         │  │                 │
    │  │                         │  │                 │
    │  │  Basic Information      │  │                 │
    │  │  • First Name: John     │  │                 │
    │  │  • Last Name: Doe       │  │                 │
    │  │  • Email: john@...      │  │                 │
    │  │  • Phone: +1234...      │  │                 │
    │  │                         │  │                 │
    │  │  Employment Info        │  │                 │
    │  │  • Role: Manager        │  │                 │
    │  │  • Hourly Rate: $50.00  │  │                 │
    │  │  • Hired: Jan 1, 2024   │  │                 │
    │  │  • Has Login: Yes       │  │                 │
    │  │                         │  │                 │
    │  │  Allowed Stores         │  │                 │
    │  │  [Store 1] [Store 2]    │  │                 │
    │  └─────────────────────────┘  │                 │
    │                               │                 │
    └───────────────────────────────┘                 │
                    │                                 │
                    │ [Edit]                          │
                    ▼                                 │
    ┌───────────────────────────────┐                 │
    │                               │                 │
    │  EDIT EMPLOYEE PAGE           │                 │
    │  /dashboard/employees/:id/edit│                 │
    │                               │                 │
    │  ┌─────────────────────────┐  │                 │
    │  │  Header                 │  │                 │
    │  │  • [←] Back to View     │  │                 │
    │  │  • Title: Edit Employee │  │                 │
    │  └─────────────────────────┘  │                 │
    │                               │                 │
    │  ┌─────────────────────────┐  │                 │
    │  │  Form Card              │  │                 │
    │  │                         │  │                 │
    │  │  [Employee Form]        │  │                 │
    │  │  • First Name           │  │                 │
    │  │  • Last Name            │  │                 │
    │  │  • Email                │  │                 │
    │  │  • Phone                │  │                 │
    │  │  • Role (dropdown)      │  │                 │
    │  │  • Hourly Rate          │  │                 │
    │  │  • Hired Date           │  │                 │
    │  │  • Status               │  │                 │
    │  │  • Allowed Stores       │  │                 │
    │  │                         │  │                 │
    │  │  [Cancel] [Save]        │  │                 │
    │  └─────────────────────────┘  │                 │
    │                               │                 │
    └───────────────────────────────┘                 │
                                                      │
                    ┌─────────────────────────────────┘
                    │ [+ Add Employee]
                    ▼
    ┌───────────────────────────────┐
    │                               │
    │  NEW EMPLOYEE PAGE            │
    │  /dashboard/employees/new     │
    │                               │
    │  ┌─────────────────────────┐  │
    │  │  Header                 │  │
    │  │  • [←] Back to List     │  │
    │  │  • Title: Add Employee  │  │
    │  └─────────────────────────┘  │
    │                               │
    │  ┌─────────────────────────┐  │
    │  │  Form Card              │  │
    │  │                         │  │
    │  │  [Employee Form]        │  │
    │  │  • First Name           │  │
    │  │  • Last Name            │  │
    │  │  • Email                │  │
    │  │  • Phone                │  │
    │  │  • Role (dropdown)      │  │
    │  │  • Hourly Rate          │  │
    │  │  • Hired Date           │  │
    │  │  • Status               │  │
    │  │  • Allowed Stores       │  │
    │  │  • Enable Login? □      │  │
    │  │                         │  │
    │  │  [Cancel] [Create]      │  │
    │  └─────────────────────────┘  │
    │                               │
    └───────────────────────────────┘
```

## State Flow

```
┌──────────────┐
│              │
│  LIST PAGE   │
│              │
└──────┬───────┘
       │
       ├─→ Click "Add Employee"
       │   └─→ Navigate to /new
       │
       ├─→ Click View (👁)
       │   └─→ Navigate to /:id
       │
       ├─→ Click Edit (✏)
       │   └─→ Navigate to /:id/edit
       │
       └─→ Click Delete (🗑)
           └─→ Show confirmation dialog
               └─→ Delete → Refresh list


┌──────────────┐
│              │
│   NEW PAGE   │
│              │
└──────┬───────┘
       │
       ├─→ Click "Cancel"
       │   └─→ Navigate to /list
       │
       └─→ Click "Create"
           ├─→ Success (without login)
           │   └─→ Navigate to /list
           └─→ Success (with login)
               └─→ Show credentials dialog
                   └─→ Close → Navigate to /list


┌──────────────┐
│              │
│  VIEW PAGE   │
│              │
└──────┬───────┘
       │
       ├─→ Click "Back"
       │   └─→ Navigate to /list
       │
       ├─→ Click "Edit"
       │   └─→ Navigate to /:id/edit
       │
       └─→ Click "Delete"
           └─→ Show confirmation dialog
               └─→ Delete → Navigate to /list


┌──────────────┐
│              │
│  EDIT PAGE   │
│              │
└──────┬───────┘
       │
       ├─→ Click "Back" or "Cancel"
       │   └─→ Navigate to /:id (view)
       │
       └─→ Click "Save"
           └─→ Success → Navigate to /:id (view)
```

## Button Actions Summary

| Page | Button | Action | Navigate To |
|------|--------|--------|-------------|
| **List** | + Add Employee | Create new | `/new` |
| **List** | 👁 View | View details | `/:id` |
| **List** | ✏ Edit | Edit form | `/:id/edit` |
| **List** | 🗑 Delete | Confirm & delete | Refresh list |
| **New** | ← Back | Cancel | `/list` |
| **New** | Cancel | Cancel form | `/list` |
| **New** | Create | Submit form | `/list` (or show credentials) |
| **View** | ← Back | Return | `/list` |
| **View** | Edit | Edit form | `/:id/edit` |
| **View** | Delete | Confirm & delete | `/list` |
| **Edit** | ← Back | Cancel | `/:id` |
| **Edit** | Cancel | Cancel form | `/:id` |
| **Edit** | Save | Submit form | `/:id` |

## Component Hierarchy

```
app/dashboard/employees/
│
├── page.tsx (List)
│   ├── ModuleGuard(EMPLOYEES)
│   │   └── Container
│   │       ├── Header
│   │       ├── Filters
│   │       ├── Table
│   │       │   └── Rows (with actions)
│   │       └── Pagination
│   │
│   └── Dialog (Login Credentials)
│
├── new/page.tsx (Create)
│   └── ModuleGuard(EMPLOYEES)
│       └── PermissionGuard(create)
│           └── Container
│               ├── Header (with Back)
│               └── Card
│                   └── EmployeeForm
│
├── [id]/page.tsx (View)
│   └── ModuleGuard(EMPLOYEES)
│       └── Container
│           ├── Header (with Back, Edit, Delete)
│           ├── Card
│           │   ├── Basic Info Section
│           │   ├── Employment Info Section
│           │   ├── Allowed Stores Section
│           │   └── Metadata Section
│           │
│           └── AlertDialog (Delete Confirmation)
│
└── [id]/edit/page.tsx (Edit)
    └── ModuleGuard(EMPLOYEES)
        └── PermissionGuard(update)
            └── Container
                ├── Header (with Back)
                └── Card
                    └── EmployeeForm(employee)
```

## Icons Used

| Icon | Purpose | Pages |
|------|---------|-------|
| `IconPlus` | Add new employee | List |
| `IconSearch` | Search employees | List |
| `IconEye` | View employee | List |
| `IconPencil` | Edit employee | List, View |
| `IconTrash` | Delete employee | List, View |
| `IconArrowLeft` | Back navigation | New, View, Edit |
| `IconUser` | Name fields | View |
| `IconMail` | Email field | View |
| `IconPhone` | Phone field | View |
| `IconCalendar` | Date fields | View |
| `IconCurrencyDollar` | Hourly rate | View |
| `IconBriefcase` | Role field | View |
| `IconShieldCheck` | Login status | View |
| `IconChevronLeft` | Previous page | List |
| `IconChevronRight` | Next page | List |
| `IconKey` | Enable login | List |
| `IconX` | Disable login | List |

## Summary

✅ Clean separation of concerns  
✅ Proper page-based navigation  
✅ Reusable EmployeeForm component  
✅ Permission-based access control  
✅ Intuitive user flow  
✅ Better UX with dedicated pages  
