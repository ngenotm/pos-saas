# Appointment Status Change Feature

## Overview
Added dynamic status change functionality to appointment detail page with dropdown menu for easy status transitions.

## Features Added

### 1. Status Change Dropdown Menu
Located in the appointment detail page header, allows quick status updates:

#### Available Status Transitions:
- **Confirm** - Change to CONFIRMED status
- **Check In** - Mark customer as CHECKED_IN (customer arrived)
- **Start Service** - Change to IN_PROGRESS (service started)
- **No Show** - Mark as NO_SHOW (customer didn't arrive)
- **Cancel** - Cancel the appointment

### 2. Visual Indicators
- Status badges now include icons for better visual identification
- Icons: 
  - 📅 Scheduled
  - ✓ Confirmed
  - 👤✓ Checked In
  - ▶ In Progress
  - ✓● Completed
  - 👤✗ No Show
  - ✗ Cancelled

### 3. State Management
- Uses `useReducer` for predictable state updates
- `updatingStatus` flag prevents multiple concurrent updates
- Optimistic UI updates with error handling

## User Flow Example

### Typical Appointment Flow:
1. **SCHEDULED** → Customer books appointment
2. **CONFIRMED** → Staff confirms the appointment
3. **CHECKED_IN** → Customer arrives at store
4. **IN_PROGRESS** → Service begins
5. **COMPLETED** → Service done (use "Mark as Done & Create Invoice" button)

### Alternative Flows:
- **SCHEDULED** → **NO_SHOW** (customer didn't arrive)
- **SCHEDULED** → **CANCELLED** (appointment cancelled)

## UI Components

### Status Change Dropdown
```tsx
<DropdownMenu>
  <DropdownMenuTrigger>Change Status</DropdownMenuTrigger>
  <DropdownMenuContent>
    - Confirm
    - Check In
    - Start Service
    - No Show (red)
    - Cancel (red)
  </DropdownMenuContent>
</DropdownMenu>
```

### Rules:
- Dropdown only shows when status is NOT "COMPLETED" or "CANCELLED"
- Each option calls `handleStatusChange(newStatus)`
- Shows loading state during update
- Success/error toast notifications

## Technical Implementation

### State Management:
```typescript
interface AppointmentState {
  updatingStatus: boolean  // New flag for status updates
  // ... other state
}
```

### New Action:
```typescript
{ type: "SET_UPDATING_STATUS"; payload: boolean }
```

### New Handler:
```typescript
handleStatusChange(newStatus: string) {
  // Updates status via PATCH API
  // Shows success/error toast
  // Refreshes appointment data
}
```

## API Endpoint Used
```
PATCH /api/tenant/appointments/{id}
Body: { status: "NEW_STATUS" }
```

## Permissions
- Requires `moduleId: "appointments"` and `action: "update"` permission
- Protected by `PermissionGuard` component

## Styling
- Destructive actions (No Show, Cancel) shown in red
- Loading state disables all options
- Consistent with existing UI design system

## Benefits
1. ✅ Quick status changes without navigating away
2. ✅ Visual feedback with icons
3. ✅ Clear status transitions
4. ✅ Error handling and user feedback
5. ✅ Permission-based access control
6. ✅ Prevents duplicate requests
