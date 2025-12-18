# Enhanced Appointment Status Transitions

## Overview
Advanced status management system with in### 6. **RESCHEDULED** → Available Actions:
- 📅 **Back to Scheduled** → `SCHEDULED`
  - *Description:* Restore to scheduled
  - *Use case:* Rescheduling complete, back to pending
  
- ✅ **Confirm New Time** → `CONFIRMED`
  - *Description:* Confirm rescheduled time
  - *Use case:* New time confirmed immediately
  
- ❌ **No Show** → `NO_SHOW` (requires confirmation)
- ❌ **Cancel** → `CANCELLED` (requires confirmation)

---

### 7. **CHECKED_OUT**, **CANCELLED**, **NO_SHOW** → Terminal States
- ⛔ **No transitions available**
- These are final states
- Dropdown button is hidden
- Edit button is hiddenons, confirmations, and workflow logic.

---

## 🔄 Status Workflow

### Complete Status Flow Diagram
```
┌─────────────┐
│  SCHEDULED  │ ← Initial state when appointment is created
└──────┬──────┘
       │
       ├─→ CONFIRMED ─→ CHECKED_IN ─→ IN_PROGRESS ─→ COMPLETED ─→ CHECKED_OUT ✓
       │                                                    
       ├─→ RESCHEDULED ←──────────────────┘
       │                                   
       ├─→ NO_SHOW ✗
       │
       └─→ CANCELLED ✗

Legend:
✓ = Terminal success state
✗ = Terminal failure state
```

---

## 📊 Status Transitions by Current State

### 1. **SCHEDULED** → Available Actions:
- ✅ **Confirm Appointment** → `CONFIRMED`
  - *Description:* Confirm the customer's booking
  - *Use case:* Customer confirms via phone/email
  
- 👤 **Check In** → `CHECKED_IN`
  - *Description:* Customer has arrived
  - *Use case:* Skip confirmation, directly check in walk-ins
  
- 📅 **Reschedule** → `RESCHEDULED`
  - *Description:* Mark for rescheduling
  - *Use case:* Customer requests different time
  
- ❌ **No Show** → `NO_SHOW` (requires confirmation)
  - *Description:* Customer didn't arrive
  - *Use case:* Customer missed appointment
  
- ❌ **Cancel** → `CANCELLED` (requires confirmation)
  - *Description:* Cancel this appointment
  - *Use case:* Customer/business cancels

---

### 2. **CONFIRMED** → Available Actions:
- 👤 **Check In** → `CHECKED_IN`
  - *Description:* Customer has arrived
  - *Use case:* Normal flow - customer arrives
  
- 📅 **Reschedule** → `RESCHEDULED`
  - *Description:* Mark for rescheduling
  - *Use case:* Need to change appointment time
  
- ❌ **No Show** → `NO_SHOW` (requires confirmation)
- ❌ **Cancel** → `CANCELLED` (requires confirmation)

---

### 3. **CHECKED_IN** → Available Actions:
- ▶️ **Start Service** → `IN_PROGRESS`
  - *Description:* Begin the service
  - *Use case:* Service provider ready to start
  
- ❌ **No Show** → `NO_SHOW` (requires confirmation)
  - *Use case:* Rare - customer left before service
  
- ❌ **Cancel** → `CANCELLED` (requires confirmation)

---

### 4. **IN_PROGRESS** → Available Actions:
- ✅ **Mark as Done** → `COMPLETED`
  - *Description:* Service completed successfully
  - *Use case:* Service finished, ready to finalize
  
- ❌ **Cancel** → `CANCELLED` (requires confirmation)
  - *Use case:* Emergency cancellation during service

---

### 5. **COMPLETED** → Available Actions:
- 💳 **Check Out** → `CHECKED_OUT`
  - *Description:* Customer checked out
  - *Use case:* After creating invoice and payment
  - **"Create Invoice" button shows** if no invoice exists yet
  
---

### 6. **RESCHEDULED** → Available Actions:
- 📅 **Back to Scheduled** → `SCHEDULED`
  - *Description:* Restore to scheduled
  - *Use case:* Rescheduling complete, back to pending
  
- ✅ **Confirm New Time** → `CONFIRMED`
  - *Description:* Confirm rescheduled time
  - *Use case:* New time confirmed immediately
  
- ❌ **No Show** → `NO_SHOW` (requires confirmation)
- ❌ **Cancel** → `CANCELLED` (requires confirmation)

---

### 6. **COMPLETED**, **CANCELLED**, **NO_SHOW** → Terminal States
- ⛔ **No transitions available**
- These are final states
- Dropdown button is hidden

---

## 🎯 Key Features

### 1. **Smart Transitions**
- Only shows relevant status options based on current state
- Prevents invalid state transitions
- Context-aware descriptions for each action

### 2. **Confirmation Dialogs**
- ⚠️ Destructive actions require confirmation:
  - **Cancel Appointment**
  - **Mark as No Show**
- Prevents accidental status changes
- Clear warning messages

### 3. **Visual Feedback**
- Each status has unique icon
- Color-coded badges (destructive actions in red)
- Loading states during updates
- Toast notifications on success/error

### 4. **Permission-Based**
- Requires `appointments:update` permission
- Protected by `PermissionGuard` component
- Only authorized users can change status

### 5. **Intelligent Button Logic**
```typescript
// Dropdown shows only when:
- availableTransitions.length > 0
- Not in terminal state (CHECKED_OUT, CANCELLED, NO_SHOW)

// Create Invoice button shows when:
- Status is COMPLETED
- Has service items
- No invoice exists yet

// Edit button shows when:
- Status is not COMPLETED/CHECKED_OUT/CANCELLED/NO_SHOW
- Not in terminal state
```

---

## 💼 Business Logic

### Typical Happy Path:
```
SCHEDULED 
  → Staff confirms via phone → CONFIRMED
  → Customer arrives → CHECKED_IN
  → Service begins → IN_PROGRESS
  → Service complete → COMPLETED
  → Create invoice → CHECKED_OUT (invoice created)
```

### Walk-in Customer:
```
SCHEDULED
  → Customer walks in → CHECKED_IN
  → Service begins → IN_PROGRESS
  → Service complete → COMPLETED
  → Create invoice → CHECKED_OUT
```

### Rescheduling Flow:
```
CONFIRMED
  → Customer requests change → RESCHEDULED
  → New time arranged → CONFIRMED
  → Continue normal flow...
```

### Cancellation Scenarios:
```
Any non-terminal state → CANCELLED (with confirmation)
```

### No-Show Scenarios:
```
CONFIRMED (didn't arrive) → NO_SHOW
SCHEDULED (didn't arrive) → NO_SHOW
```

---

## 🔒 Terminal States

### CHECKED_OUT
- ✅ Complete success state
- Service delivered and paid
- Invoice created
- Customer left satisfied
- **Cannot be changed**
- **Edit button hidden**

### CANCELLED
- ❌ Appointment cancelled
- By customer or business
- **Cannot be changed**
- May need refund handling
- **Edit button hidden**

### NO_SHOW
- ❌ Customer didn't arrive
- No service provided
- **Cannot be changed**
- May have no-show policy
- **Edit button hidden**

---

## 🎨 UI Components

### Status Badge
```tsx
<Badge variant={variant} className="flex items-center gap-1">
  {icon}
  {statusLabel}
</Badge>
```

### Status Change Dropdown
- Dynamic menu items based on current status
- Descriptions for each action
- Separator before destructive actions
- Disabled during updates

### Confirmation Dialog
- Shows for CANCEL and NO_SHOW
- Clear warning message
- Red action button
- Can be dismissed

---

## 📝 Status Labels & Icons

| Status | Label | Icon | Variant | Terminal |
|--------|-------|------|---------|----------|
| SCHEDULED | Scheduled | 📅 Calendar | Secondary | No |
| CONFIRMED | Confirmed | ✓ Check | Default | No |
| CHECKED_IN | Checked In | 👤✓ UserCheck | Default | No |
| IN_PROGRESS | In Progress | ▶ Play | Default | No |
| COMPLETED | Completed | ●✓ CircleCheck | Default | No |
| CHECKED_OUT | Checked Out | ✓ Check | Default | Yes |
| NO_SHOW | No Show | 👤✗ UserX | Destructive | Yes |
| CANCELLED | Cancelled | ✗ X | Destructive | Yes |
| RESCHEDULED | Rescheduled | 📅 Calendar | Secondary | No |

---

## 🚀 Benefits

1. ✅ **Intuitive Workflow** - Clear progression path
2. ✅ **Error Prevention** - Confirmations for destructive actions
3. ✅ **Flexibility** - Multiple paths to accommodate business needs
4. ✅ **Audit Trail** - Status changes tracked in database
5. ✅ **User Experience** - Smooth transitions with feedback
6. ✅ **Permission Control** - Secure access to status changes
7. ✅ **Context-Aware** - Only shows relevant options

---

## 🔧 Technical Implementation

### Helper Function
```typescript
getAvailableStatusTransitions(currentStatus: string)
// Returns array of available transitions with:
// - status: target status
// - label: display name
// - icon: React icon component
// - variant: button style
// - description: help text
```

### Confirmation Logic
```typescript
handleStatusClick(newStatus: string, label: string)
// Checks if action is destructive
// Shows confirmation dialog if needed
// Otherwise directly updates status
```

### State Management
```typescript
// Confirmation dialog state
{
  open: boolean,
  status: string,
  title: string,
  description: string
}
```

---

## 📱 Example Usage

### Staff Workflow:
1. View appointment detail page
2. Click **"Change Status"** dropdown
3. See only relevant transitions
4. Click desired status
5. If destructive (Cancel/No Show):
   - Confirmation dialog appears
   - Review warning message
   - Click "Confirm" or "Cancel"
6. Status updates immediately
7. Success toast notification shows
8. Badge updates with new status

---

## 🎯 Future Enhancements (Potential)

- [ ] Time tracking for each status (timestamp when changed)
- [ ] Automatic status progression based on time
- [ ] SMS/Email notifications on status change
- [ ] Status change history/audit log
- [ ] Bulk status updates
- [ ] Custom status workflows per business
- [ ] Status change reasons/notes
- [ ] Undo last status change (within time window)

---

## 📚 Related Features

- **Mark as Done & Create Invoice** - Completes appointment and generates invoice
- **Edit Appointment** - Modify details (not available for terminal states)
- **View Invoice** - Access generated invoice (if exists)
- **Permission Guards** - Role-based access control

---

## 🐛 Error Handling

- Network errors show toast notification
- Invalid transitions prevented by UI logic
- API validation on backend
- Detailed error messages in console
- User-friendly error messages
- Automatic retry option (via toast)

---

## 📊 Success Metrics

Track in analytics:
- Most common status transitions
- Average time in each status
- No-show rate
- Cancellation rate
- Completion rate
- Status change patterns

---

This enhanced system provides a robust, user-friendly appointment management workflow! 🎉
