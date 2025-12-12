# Appointment Helper Library Documentation

## Overview

The `lib/appointment-helpers.tsx` module provides a centralized, reusable set of utility functions for managing appointments throughout the application. This library promotes code reuse, consistency, and maintainability.

## Purpose

Before this refactor, appointment-related helper functions were duplicated across multiple pages:
- `app/dashboard/appointments/page.tsx` - List view
- `app/dashboard/appointments/[id]/page.tsx` - Detail view

This created maintenance issues:
- ❌ Code duplication
- ❌ Inconsistent behavior
- ❌ Difficult to update logic in multiple places
- ❌ No single source of truth

Now with centralized helpers:
- ✅ Single source of truth
- ✅ Reusable across the application
- ✅ Type-safe with TypeScript
- ✅ Well-documented
- ✅ Easy to test and maintain

## Installation

The library is already set up. Simply import what you need:

```typescript
import {
  getStatusBadgeVariant,
  getStatusLabel,
  getStatusIcon,
  getAvailableStatusTransitions,
  type AppointmentStatus,
  type PaymentStatus,
} from "@/lib/appointment-helpers"
```

## Type Definitions

### AppointmentStatus
```typescript
type AppointmentStatus =
  | "SCHEDULED"       // Initial state when appointment is created
  | "CONFIRMED"       // Customer confirmed the appointment
  | "CHECKED_IN"      // Customer arrived
  | "IN_PROGRESS"     // Service is being provided
  | "CHECKOUT"        // Service completed, ready for invoice
  | "COMPLETED"       // Invoice created, appointment finished
  | "CANCELLED"       // Appointment cancelled (terminal)
  | "NO_SHOW"         // Customer didn't show up (terminal)
  | "RESCHEDULED"     // Marked for rescheduling
```

### PaymentStatus
```typescript
type PaymentStatus =
  | "UNPAID"          // No payment received
  | "DEPOSIT_PAID"    // Partial payment received
  | "PAID"            // Fully paid
  | "REFUNDED"        // Payment was refunded
```

## Core Functions

### Status Management

#### `getAvailableStatusTransitions()`
Returns available status transitions based on current status.

```typescript
const transitions = getAvailableStatusTransitions("SCHEDULED")
// Returns array of possible next statuses with labels, icons, descriptions
```

**Returns:**
```typescript
[
  {
    status: "CONFIRMED",
    label: "Confirm Appointment",
    icon: <IconCheck />,
    description: "Confirm the customer's booking"
  },
  // ... more transitions
]
```

#### `isTerminalStatus()`
Check if a status allows no further transitions.

```typescript
isTerminalStatus("COMPLETED")  // true
isTerminalStatus("IN_PROGRESS") // false
```

#### `canEditAppointment()`
Check if appointment can be edited based on status.

```typescript
canEditAppointment("SCHEDULED")  // true
canEditAppointment("COMPLETED")  // false
```

#### `canCreateInvoice()`
Check if invoice can be created for appointment.

```typescript
canCreateInvoice("CHECKOUT")     // true
canCreateInvoice("IN_PROGRESS")  // false
```

### UI Helpers - Status

#### `getStatusBadgeVariant()`
Get badge variant for UI components.

```typescript
const variant = getStatusBadgeVariant("COMPLETED")
// Returns: "default" | "secondary" | "destructive" | "outline"

<Badge variant={getStatusBadgeVariant(status)}>
  {getStatusLabel(status)}
</Badge>
```

#### `getStatusLabel()`
Get human-readable status label.

```typescript
getStatusLabel("CHECKED_IN")  // "Checked In"
getStatusLabel("IN_PROGRESS") // "In Progress"
```

#### `getStatusIcon()`
Get icon component for status.

```typescript
const icon = getStatusIcon("COMPLETED")
// Returns: <IconCircleCheck className="h-3 w-3" />

// Custom className
const customIcon = getStatusIcon("SCHEDULED", "h-5 w-5 text-blue-500")
```

#### `getStatusColor()`
Get Tailwind CSS color classes for status.

```typescript
const colorClass = getStatusColor("IN_PROGRESS")
// "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300"

<div className={getStatusColor(status)}>
  {getStatusLabel(status)}
</div>
```

### UI Helpers - Payment Status

#### `getPaymentStatusBadgeVariant()`
```typescript
<Badge variant={getPaymentStatusBadgeVariant(paymentStatus)}>
  {getPaymentStatusLabel(paymentStatus)}
</Badge>
```

#### `getPaymentStatusLabel()`
```typescript
getPaymentStatusLabel("DEPOSIT_PAID")  // "Deposit Paid"
```

#### `getPaymentStatusColor()`
```typescript
const colorClass = getPaymentStatusColor("PAID")
// "bg-green-100 text-green-800..."
```

### Business Logic Helpers

#### `calculateRemainingBalance()`
Calculate what's still owed.

```typescript
const remaining = calculateRemainingBalance(100, 60)
// Returns: 40
```

#### `isFullyPaid()`
Check if appointment is fully paid.

```typescript
isFullyPaid(100, 100)  // true
isFullyPaid(100, 50)   // false
```

#### `getPaymentProgress()`
Get payment progress as percentage.

```typescript
getPaymentProgress(100, 75)  // 75
```

#### `formatAppointmentTimeRange()`
Format time range nicely.

```typescript
formatAppointmentTimeRange(
  "2024-01-01T10:00:00",
  "2024-01-01T11:00:00"
)
// "10:00 AM - 11:00 AM"
```

#### `calculateAppointmentDuration()`
Calculate duration in minutes.

```typescript
calculateAppointmentDuration(
  "2024-01-01T10:00:00",
  "2024-01-01T11:30:00"
)
// Returns: 90
```

#### `isAppointmentOverdue()`
Check if appointment is past its time.

```typescript
isAppointmentOverdue(
  "2024-01-01T10:00:00",
  "IN_PROGRESS"
)
// Returns: true if past 10 AM and not completed
```

#### `isAppointmentUpcoming()`
Check if appointment is within next 24 hours.

```typescript
isAppointmentUpcoming("2024-01-15T14:00:00")
// true if within 24 hours
```

### Sorting & Priority

#### `getStatusPriority()`
Get numeric priority for sorting (lower = higher priority).

```typescript
getStatusPriority("IN_PROGRESS")   // 1 (highest)
getStatusPriority("COMPLETED")      // 7
```

#### `sortAppointmentsByPriority()`
Sort appointments by status priority and time.

```typescript
const sorted = sortAppointmentsByPriority(appointments)
// IN_PROGRESS first, then CHECKED_IN, etc.
```

### Validation

#### `isValidStatusTransition()`
Check if status change is allowed.

```typescript
isValidStatusTransition("SCHEDULED", "CONFIRMED")  // true
isValidStatusTransition("COMPLETED", "IN_PROGRESS") // false
```

#### `getStatusTransitionError()`
Get error message for invalid transition.

```typescript
const error = getStatusTransitionError("COMPLETED", "IN_PROGRESS")
// "Cannot change status from Completed"
```

### Type Guards

#### `isAppointmentStatus()`
```typescript
if (isAppointmentStatus(str)) {
  // TypeScript knows str is AppointmentStatus
}
```

#### `isPaymentStatus()`
```typescript
if (isPaymentStatus(str)) {
  // TypeScript knows str is PaymentStatus
}
```

## Usage Examples

### Example 1: Display Appointment Status
```tsx
import { getStatusBadgeVariant, getStatusLabel, getStatusIcon } from "@/lib/appointment-helpers"

function AppointmentCard({ appointment }) {
  return (
    <Badge variant={getStatusBadgeVariant(appointment.status)}>
      {getStatusIcon(appointment.status)}
      {getStatusLabel(appointment.status)}
    </Badge>
  )
}
```

### Example 2: Status Transition Dropdown
```tsx
import { getAvailableStatusTransitions } from "@/lib/appointment-helpers"

function StatusDropdown({ currentStatus, onStatusChange }) {
  const transitions = getAvailableStatusTransitions(currentStatus)
  
  return (
    <DropdownMenu>
      <DropdownMenuTrigger>Change Status</DropdownMenuTrigger>
      <DropdownMenuContent>
        {transitions.map((transition) => (
          <DropdownMenuItem
            key={transition.status}
            onClick={() => onStatusChange(transition.status)}
          >
            {transition.icon}
            <div>
              <div>{transition.label}</div>
              <div className="text-xs">{transition.description}</div>
            </div>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
```

### Example 3: Payment Info Display
```tsx
import {
  calculateRemainingBalance,
  getPaymentProgress,
  isFullyPaid
} from "@/lib/appointment-helpers"

function PaymentInfo({ appointment }) {
  const remaining = calculateRemainingBalance(
    appointment.price,
    appointment.totalPaid
  )
  const progress = getPaymentProgress(
    appointment.price,
    appointment.totalPaid
  )
  
  return (
    <div>
      <div>Progress: {progress}%</div>
      {!isFullyPaid(appointment.price, appointment.totalPaid) && (
        <div>Remaining: ${remaining.toFixed(2)}</div>
      )}
    </div>
  )
}
```

### Example 4: Calendar View with Colors
```tsx
import { getStatusColor, formatAppointmentTimeRange } from "@/lib/appointment-helpers"

function CalendarEvent({ appointment }) {
  return (
    <div className={getStatusColor(appointment.status)}>
      <div>{appointment.customerName}</div>
      <div className="text-xs">
        {formatAppointmentTimeRange(
          appointment.startTime,
          appointment.endTime
        )}
      </div>
    </div>
  )
}
```

### Example 5: Sorted Appointment List
```tsx
import { sortAppointmentsByPriority } from "@/lib/appointment-helpers"

function AppointmentList({ appointments }) {
  const sorted = sortAppointmentsByPriority(appointments)
  
  return (
    <div>
      {sorted.map((apt) => (
        <AppointmentCard key={apt.id} appointment={apt} />
      ))}
    </div>
  )
}
```

## Benefits

### 1. **Consistency**
All parts of the app use the same logic for status badges, labels, and colors.

### 2. **Maintainability**
Update status logic in one place, changes apply everywhere.

### 3. **Type Safety**
TypeScript ensures you're using valid statuses and prevents typos.

### 4. **Reusability**
Use these helpers in:
- Appointment list page
- Appointment detail page
- Dashboard widgets
- Reports
- API routes
- Email templates

### 5. **Testing**
Test helpers once, confidence everywhere they're used.

### 6. **Documentation**
Self-documenting with JSDoc comments and TypeScript types.

## Migration Guide

### Before (Duplicated Code):
```tsx
// In multiple files...
function getStatusLabel(status: string) {
  switch (status) {
    case "SCHEDULED": return "Scheduled"
    // ... repeated everywhere
  }
}
```

### After (Centralized):
```tsx
import { getStatusLabel } from "@/lib/appointment-helpers"

// Just use it!
const label = getStatusLabel(status)
```

## Files Updated

1. ✅ **Created**: `lib/appointment-helpers.tsx` - New helper library
2. ✅ **Updated**: `app/dashboard/appointments/page.tsx` - Now uses helpers
3. ✅ **Updated**: `app/dashboard/appointments/[id]/page.tsx` - Now uses helpers

### Before vs After

**Before**: ~300 lines of duplicated code  
**After**: 1 shared library, ~100 lines saved per file

## Future Enhancements

Potential additions to the library:
- [ ] `getStatusProgress()` - Progress indicator for status flow
- [ ] `estimateServiceDuration()` - Calculate based on services
- [ ] `suggestNextStatus()` - AI-based status suggestion
- [ ] `validateAppointmentTime()` - Time slot validation
- [ ] `calculateRevenue()` - Revenue calculation helpers
- [ ] `getStatusHistory()` - Parse status change history

## Conclusion

The appointment helpers library provides a clean, maintainable, and type-safe way to handle appointment-related logic across the entire application. By centralizing these functions, we've eliminated code duplication and created a single source of truth for appointment management.

**Result**: Cleaner code, easier maintenance, better developer experience! 🎉
