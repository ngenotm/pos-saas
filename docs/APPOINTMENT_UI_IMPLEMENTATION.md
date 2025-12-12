# Appointment System UI Implementation

## Overview
Complete UI implementation for the appointment system including pages, API routes, and navigation integration.

## Files Created

### 1. Pages
#### List Page: `app/dashboard/appointments/page.tsx`
- **Features:**
  - ModuleGuard integration for permission-based access
  - Search functionality (customer name, phone, appointment number)
  - Status filter dropdown
  - Store filter integration using `useSelectedStore` hook
  - Responsive table with columns:
    - Appointment Number
    - Customer (name + phone)
    - Service (name + category)
    - Resource (name + type)
    - Date & Time (formatted with icons)
    - Status badge (color-coded)
    - Payment Status badge (color-coded)
    - Amount (IDR currency format)
    - Actions (View, Edit with PermissionGuard)
  - Pagination (Previous/Next buttons)
  - New Appointment button with PermissionGuard (create permission)

- **Permissions Used:**
  - Module: `appointments` (ModuleGuard)
  - Actions: `create`, `update` (PermissionGuard)

#### Detail Page: `app/dashboard/appointments/[id]/page.tsx`
- **Features:**
  - ModuleGuard integration
  - Back button to list page
  - Edit button with PermissionGuard
  - Two-column layout:
    
    **Left Column - Appointment Information Card:**
    - Status badge
    - Date & Time with icons
    - Service details (name, category, description, duration)
    - Resource details (name, type, description)
    - Notes section
    
    **Right Column - Customer & Payment Cards:**
    - Customer Information:
      - Name
      - Phone
      - Email
    - Payment Information:
      - Payment status badge
      - Total amount
      - Deposit paid
      - Total paid
      - Remaining balance

- **Data Formatting:**
  - Date: "EEEE, MMMM dd, yyyy" format
  - Time: "HH:mm" format
  - Currency: IDR with Intl.NumberFormat

### 2. API Routes

#### List & Create: `app/api/tenant/appointments/route.ts`

**GET /api/tenant/appointments**
- **Query Parameters:**
  - `storeId`: Filter by store
  - `search`: Search by appointment number, customer name, phone, or email
  - `status`: Filter by appointment status
  - `paymentStatus`: Filter by payment status
  - `startDate`: Filter by start date range
  - `endDate`: Filter by end date range
  - `page`: Page number (default: 1)
  - `limit`: Items per page (default: 20)

- **Response:**
  ```typescript
  {
    appointments: Appointment[],
    total: number,
    page: number,
    totalPages: number
  }
  ```

- **Includes:**
  - service (id, name, category)
  - resource (id, name, type)
  - customer (id, firstName, lastName)

**POST /api/tenant/appointments**
- **Required Fields:**
  - `storeId`
  - `serviceId`
  - `resourceId`
  - `customerName`
  - `customerPhone`
  - `startTime`
  - `endTime`
  - `price`

- **Optional Fields:**
  - `customerId`
  - `customerEmail`
  - `depositPaid`
  - `notes`
  - `status` (default: "SCHEDULED")
  - `paymentStatus` (default: "UNPAID")

- **Features:**
  - Auto-generates appointment number: `APT-{timestamp}-{count}`
  - Checks resource availability (conflict detection)
  - Validates time slot overlaps
  - Calculates totalPaid from depositPaid

#### Update, Get, Delete: `app/api/tenant/appointments/[id]/route.ts`

**GET /api/tenant/appointments/[id]**
- Returns single appointment with full details
- Includes: service, resource, customer, store

**PATCH /api/tenant/appointments/[id]**
- Updates appointment details
- Validates resource availability when time/resource changes
- Checks for time slot conflicts
- Updates all provided fields

**DELETE /api/tenant/appointments/[id]**
- Soft delete by setting status to "CANCELLED"
- Does not permanently delete the record

### 3. Navigation Integration

#### Updated: `components/app-sidebar.tsx`

**Import Added:**
```typescript
import { IconCalendar } from "@tabler/icons-react"
```

**Menu Item Added:**
```typescript
{
  title: "Appointments",
  url: "/dashboard/appointments",
  icon: IconCalendar,
  moduleId: "appointments"
}
```

**Position:** Between "Orders" and "Invoices" in the main navigation

## Status Badge Colors

### Appointment Status
- `SCHEDULED`: secondary (gray)
- `CONFIRMED`: default (blue)
- `CHECKED_IN`: default (blue)
- `IN_PROGRESS`: default (blue)
- `COMPLETED`: default (blue)
- `NO_SHOW`: destructive (red)
- `CANCELLED`: destructive (red)
- `RESCHEDULED`: secondary (gray)

### Payment Status
- `UNPAID`: destructive (red)
- `DEPOSIT_PAID`: secondary (gray)
- `PAID`: default (blue)
- `REFUNDED`: outline (white)

## Dependencies Used

### UI Components (shadcn/ui)
- Card, CardContent, CardHeader, CardTitle
- Button
- Badge
- Input
- Label
- Select, SelectContent, SelectItem, SelectTrigger, SelectValue
- Table, TableBody, TableCell, TableHead, TableHeader, TableRow
- Separator

### Icons (Tabler Icons)
- IconPlus, IconEye, IconEdit, IconX
- IconSearch, IconChevronLeft, IconChevronRight
- IconCalendar, IconCheck, IconClock
- IconArrowLeft, IconUser, IconPhone, IconMail
- IconBriefcase, IconUsers, IconCurrencyDollar

### Other Dependencies
- date-fns (format function)
- sonner (toast notifications)
- next/navigation (useRouter)
- next/link (Link component)

### Custom Hooks
- `useSelectedStore`: Filter appointments by selected store

### Custom Components
- `ModuleGuard`: Module-level permission checking
- `PermissionGuard`: Action-level permission checking

## RBAC Integration

### Module ID
- `appointments` (already seeded via `scripts/seed-appointment-rbac.ts`)

### Permissions Required
- **View List:** Module access to `appointments`
- **Create:** `create` action on `appointments`
- **View Detail:** Module access to `appointments`
- **Update:** `update` action on `appointments`
- **Delete:** `delete` action on `appointments` (API only, not in UI)

### Role Permissions (from seed-appointment-rbac.ts)
- **Administrator:** Full access (read, create, update, delete, manage_settings)
- **Store Manager:** Full access (read, create, update, delete)
- **Manager:** Full access (read, create, update, delete)
- **Front Desk:** Read, create, update
- **Cashier:** Read only
- **Inventory Manager:** Read only
- **Salesperson:** Read only
- **Viewer:** Read only

## API Flow Examples

### 1. List Appointments by Store
```
GET /api/tenant/appointments?storeId={storeId}&page=1&limit=20
```

### 2. Search Appointments
```
GET /api/tenant/appointments?search=John&status=SCHEDULED
```

### 3. Create Appointment
```
POST /api/tenant/appointments
Body: {
  storeId: "...",
  serviceId: "...",
  resourceId: "...",
  customerId: "...",
  customerName: "John Doe",
  customerPhone: "08123456789",
  customerEmail: "john@example.com",
  startTime: "2024-01-15T10:00:00Z",
  endTime: "2024-01-15T11:00:00Z",
  price: 100000,
  depositPaid: 50000,
  notes: "First-time customer"
}
```

### 4. Update Appointment Status
```
PATCH /api/tenant/appointments/{id}
Body: {
  status: "CONFIRMED",
  paymentStatus: "DEPOSIT_PAID"
}
```

### 5. Cancel Appointment
```
DELETE /api/tenant/appointments/{id}
```

## Error Handling

### API Errors
- **401 Unauthorized:** No valid session or tenantId
- **404 Not Found:** Appointment doesn't exist
- **400 Bad Request:** 
  - Missing required fields
  - Resource not available (time conflict)
- **500 Internal Server Error:** Database or server error

### UI Error Handling
- Toast notifications for all API errors
- Redirect to list page if appointment not found
- Loading states during data fetching
- Disabled buttons during loading

## Future Enhancements (Not Implemented)

1. **New/Edit Appointment Form:**
   - Multi-step form for creating appointments
   - Service selection with pricing
   - Resource availability calendar
   - Customer search/create
   - Time slot selection with visual availability

2. **Additional Features:**
   - Appointment calendar view
   - Recurring appointments
   - Email/SMS notifications
   - Payment processing integration
   - Appointment reminders
   - Resource scheduling dashboard
   - Appointment statistics/reports

3. **Advanced Filters:**
   - Date range picker
   - Multiple status selection
   - Service category filter
   - Resource filter

## Testing Checklist

### Navigation
- [ ] "Appointments" menu item visible for users with module access
- [ ] Menu item hidden for users without module access
- [ ] Click navigates to /dashboard/appointments

### List Page
- [ ] Page loads successfully
- [ ] Search by customer name works
- [ ] Search by phone number works
- [ ] Search by appointment number works
- [ ] Status filter works for each status
- [ ] Store filter works when store is selected
- [ ] Pagination buttons work correctly
- [ ] "New Appointment" button visible with create permission
- [ ] "New Appointment" button hidden without create permission
- [ ] Edit button visible with update permission
- [ ] Edit button hidden without update permission
- [ ] All badges display correct colors
- [ ] Currency formatting displays correctly

### Detail Page
- [ ] Page loads with appointment data
- [ ] All fields display correctly
- [ ] Back button returns to list
- [ ] Edit button visible with update permission
- [ ] Edit button hidden without update permission
- [ ] Date/time formatting correct
- [ ] Currency formatting correct
- [ ] Status badges display correct colors
- [ ] Remaining balance calculated correctly

### API Routes
- [ ] GET /api/tenant/appointments returns paginated list
- [ ] Search parameter filters correctly
- [ ] Status filter works
- [ ] POST creates appointment with valid data
- [ ] POST validates resource availability
- [ ] POST generates unique appointment number
- [ ] GET /api/tenant/appointments/[id] returns appointment
- [ ] PATCH updates appointment fields
- [ ] PATCH validates time conflicts
- [ ] DELETE cancels appointment

## Summary

The appointment system UI is now fully integrated with:
- ✅ Complete list page with search, filters, and pagination
- ✅ Detailed appointment view page
- ✅ Full CRUD API routes
- ✅ Navigation menu integration
- ✅ RBAC permission guards
- ✅ Status and payment status badges
- ✅ Responsive design
- ✅ Error handling and loading states
- ✅ Currency and date formatting

**Next Steps:** Create appointment form pages (new/edit) for full CRUD functionality from the UI.
