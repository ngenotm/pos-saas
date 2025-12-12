# Appointment System RBAC - Role-Based Access Control

## Overview

This document outlines the Role-Based Access Control (RBAC) permissions for the Appointment System module. Each role has been assigned specific permissions based on their responsibilities in managing appointments, bookings, and scheduling.

## Module Information

- **Module Name**: `appointments`
- **Display Name**: Appointments
- **Description**: Manage customer appointments, bookings, and scheduling

## Permission Levels

- **Read**: View appointments, services, resources, and settings
- **Write**: Create/edit appointments, update statuses, manage bookings
- **Delete**: Cancel appointments, remove services/resources
- **Admin**: Configure appointment settings, manage system configuration

---

## Role Permissions Matrix

| Role | Read | Write | Delete | Admin | Primary Use Cases |
|------|------|-------|--------|-------|-------------------|
| **Administrator** | ✅ | ✅ | ✅ | ✅ | Full system control, configure all settings |
| **Store Manager** | ✅ | ✅ | ✅ | ✅ | Manage store appointments, configure settings |
| **Manager** | ✅ | ✅ | ✅ | ❌ | Day-to-day appointment operations |
| **Assistant Manager** | ✅ | ✅ | ❌ | ❌ | Help with booking management |
| **Receptionist** | ✅ | ✅ | ✅ | ❌ | Primary booking interface, cancel appointments |
| **Accountant** | ✅ | ❌ | ❌ | ❌ | View for financial reporting |
| **Cashier** | ✅ | ✅ | ❌ | ❌ | Process payments, update payment status |
| **Staff** | ✅ | ✅ | ❌ | ❌ | View schedule, update appointment status |

---

## Detailed Role Descriptions

### 👑 Administrator
**Full System Access**

**Permissions**: Read ✅ | Write ✅ | Delete ✅ | Admin ✅

**Capabilities**:
- Configure appointment settings (working hours, booking rules, reminders)
- Manage all services and pricing
- Manage all resources (staff, rooms, equipment)
- Create, edit, and cancel any appointment
- Access all appointment data and reports
- Configure cancellation policies
- Set up no-show fees
- Manage system-wide appointment rules

**Typical Actions**:
```sql
-- Configure store appointment settings
UPDATE appointment_settings SET 
  "workingDays" = '1,2,3,4,5,6',
  "startTime" = '08:00',
  "endTime" = '20:00'
WHERE "storeId" = ?

-- Create new service
INSERT INTO appointment_services (...)

-- Manage resources
UPDATE appointment_resources SET "isActive" = false WHERE id = ?
```

---

### 🏪 Store Manager
**Full Store-Level Access**

**Permissions**: Read ✅ | Write ✅ | Delete ✅ | Admin ✅

**Capabilities**:
- All Administrator capabilities at store level
- Configure store-specific appointment settings
- Manage store services and resources
- Full appointment management
- Access store appointment reports
- Configure store-specific policies

**Typical Actions**:
- Set store working hours and booking rules
- Create and manage appointment services
- Assign staff to resources
- Override appointments when needed
- Review no-show statistics

---

### 👔 Manager
**Full Operational Access**

**Permissions**: Read ✅ | Write ✅ | Delete ✅ | Admin ❌

**Capabilities**:
- Create and edit appointments
- Cancel appointments with reasons
- Manage customer bookings
- Update appointment statuses
- View all appointment data
- Handle customer complaints
- Process refunds
- **Cannot**: Change system settings or configurations

**Typical Actions**:
```typescript
// Create appointment
await prisma.appointment.create({
  data: { ... }
})

// Cancel appointment
await prisma.appointment.update({
  where: { id },
  data: { 
    status: "CANCELLED",
    cancelReason: reason 
  }
})

// Reschedule appointment
await prisma.appointment.update({
  where: { id },
  data: {
    startTime: newTime,
    endTime: newEndTime,
    status: "RESCHEDULED"
  }
})
```

---

### 🤝 Assistant Manager
**Booking Management**

**Permissions**: Read ✅ | Write ✅ | Delete ❌ | Admin ❌

**Capabilities**:
- View all appointments
- Create new appointments
- Edit appointment details
- Update appointment statuses
- Check resource availability
- Manage customer information
- **Cannot**: Cancel appointments or change settings

**Typical Actions**:
- Book appointments for customers
- Confirm appointments
- Check-in customers
- Update appointment progress
- View daily schedule

**Limitations**:
- Must escalate cancellations to Manager
- Cannot modify system settings
- Cannot delete services or resources

---

### 📞 Receptionist
**Primary Booking Interface**

**Permissions**: Read ✅ | Write ✅ | Delete ✅ | Admin ❌

**Capabilities**:
- Full appointment booking management
- Create and edit appointments
- Cancel appointments
- Check resource availability
- Manage walk-in appointments
- Send appointment reminders
- Handle customer calls
- Process appointment changes

**Typical Actions**:
```typescript
// Check availability
const conflicts = await prisma.appointment.findMany({
  where: {
    resourceId: resourceId,
    startTime: { lt: endTime },
    endTime: { gt: startTime },
    status: { notIn: ["CANCELLED", "NO_SHOW"] }
  }
})

// Book appointment
await prisma.appointment.create({ ... })

// Cancel with reason
await prisma.appointment.update({
  where: { id },
  data: { 
    status: "CANCELLED",
    cancelReason: "Customer requested cancellation" 
  }
})
```

**Notes**:
- Primary user role for booking operations
- Can cancel appointments but should document reasons
- Cannot modify system settings or service pricing

---

### 💰 Accountant
**Financial Reporting - Read Only**

**Permissions**: Read ✅ | Write ❌ | Delete ❌ | Admin ❌

**Capabilities**:
- View all appointments
- View appointment payments
- Generate financial reports
- View service pricing
- Access appointment history
- **Cannot**: Create, edit, or cancel appointments

**Typical Actions**:
```typescript
// Revenue report
const revenue = await prisma.appointment.aggregate({
  where: {
    storeId: storeId,
    status: "COMPLETED",
    paymentStatus: "PAID",
    startTime: { gte: startDate, lt: endDate }
  },
  _sum: { totalPaid: true }
})

// No-show statistics
const noShows = await prisma.appointment.count({
  where: {
    storeId: storeId,
    status: "NO_SHOW",
    startTime: { gte: startDate, lt: endDate }
  }
})
```

**Use Cases**:
- Generate monthly revenue reports
- Analyze appointment trends
- Track no-show rates
- Review service profitability
- Audit appointment records

---

### 💵 Cashier
**Payment Processing**

**Permissions**: Read ✅ | Write ✅ | Delete ❌ | Admin ❌

**Capabilities**:
- View appointments
- Update payment status
- Process payments
- Record deposits
- Mark appointments as paid
- View payment history
- **Cannot**: Cancel appointments or change bookings

**Typical Actions**:
```typescript
// Process payment
await prisma.appointment.update({
  where: { id: appointmentId },
  data: {
    paymentStatus: "PAID",
    totalPaid: amount,
    updatedAt: new Date()
  }
})

// Record deposit
await prisma.appointment.update({
  where: { id: appointmentId },
  data: {
    paymentStatus: "DEPOSIT_PAID",
    depositPaid: depositAmount
  }
})
```

**Use Cases**:
- Process payments at checkout
- Record deposits for bookings
- Update payment status
- View payment due amounts

---

### 👨‍⚕️ Staff (Service Providers)
**Schedule Management**

**Permissions**: Read ✅ | Write ✅ | Delete ❌ | Admin ❌

**Capabilities**:
- View their own schedule
- View assigned appointments
- Update appointment status (check-in, in-progress, completed)
- Record actual start/end times
- Add notes to appointments
- **Cannot**: Cancel appointments or create new bookings

**Typical Actions**:
```typescript
// View my schedule
const myAppointments = await prisma.appointment.findMany({
  where: {
    resource: {
      employeeId: currentEmployeeId
    },
    startTime: {
      gte: today,
      lt: tomorrow
    }
  },
  orderBy: { startTime: "asc" }
})

// Check-in customer
await prisma.appointment.update({
  where: { id },
  data: { status: "CHECKED_IN" }
})

// Start service
await prisma.appointment.update({
  where: { id },
  data: { 
    status: "IN_PROGRESS",
    actualStartTime: new Date()
  }
})

// Complete service
await prisma.appointment.update({
  where: { id },
  data: { 
    status: "COMPLETED",
    actualEndTime: new Date()
  }
})
```

**Use Cases**:
- View daily appointments
- Track service progress
- Record service completion
- Add service notes

---

## Running the RBAC Setup

### Automatic Setup (For All Tenants)

```bash
# Windows
.\seed-appointment-rbac.bat

# PowerShell
.\seed-appointment-rbac.ps1

# Direct
npx tsx scripts/seed-appointment-rbac.ts
```

### Manual Setup (SQL)

If you need to manually add the module and permissions:

```sql
-- 1. Create appointments module
INSERT INTO modules (id, name, "displayName", description, "isActive", "createdAt", "updatedAt")
VALUES 
  (gen_random_uuid()::text, 'appointments', 'Appointments', 
   'Manage customer appointments, bookings, and scheduling', true, NOW(), NOW())
ON CONFLICT (name) DO NOTHING;

-- 2. Assign to Administrator (example)
WITH admin_role AS (
  SELECT id FROM roles WHERE name = 'Administrator' LIMIT 1
),
appointments_module AS (
  SELECT id FROM modules WHERE name = 'appointments' LIMIT 1
)
INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
SELECT 
  gen_random_uuid()::text,
  admin_role.id,
  appointments_module.id,
  true, true, true, true
FROM admin_role, appointments_module
ON CONFLICT ("roleId", "moduleId") DO NOTHING;

-- Repeat for other roles...
```

---

## Verification

### Check if Module Exists

```sql
SELECT * FROM modules WHERE name = 'appointments';
```

### Check Role Permissions

```sql
SELECT 
  r.name as role_name,
  m.name as module_name,
  rm."canRead",
  rm."canWrite",
  rm."canDelete",
  rm."canAdmin"
FROM role_modules rm
JOIN roles r ON rm."roleId" = r.id
JOIN modules m ON rm."moduleId" = m.id
WHERE m.name = 'appointments'
ORDER BY r.name;
```

### Expected Output

```
role_name         | canRead | canWrite | canDelete | canAdmin
------------------|---------|----------|-----------|----------
Administrator     | true    | true     | true      | true
Store Manager     | true    | true     | true      | true
Manager           | true    | true     | true      | false
Assistant Manager | true    | true     | false     | false
Receptionist      | true    | true     | true      | false
Accountant        | true    | false    | false     | false
Cashier           | true    | true     | false     | false
Staff             | true    | true     | false     | false
```

---

## Frontend Implementation

### Permission Checking Hook

```typescript
// hooks/useAppointmentPermissions.ts
import { usePermissions } from './usePermissions'

export function useAppointmentPermissions() {
  const { hasPermission } = usePermissions()
  
  return {
    canRead: hasPermission('appointments', 'read'),
    canWrite: hasPermission('appointments', 'write'),
    canDelete: hasPermission('appointments', 'delete'),
    canAdmin: hasPermission('appointments', 'admin'),
  }
}
```

### Usage in Components

```typescript
// components/appointments/AppointmentList.tsx
import { useAppointmentPermissions } from '@/hooks/useAppointmentPermissions'

export function AppointmentList() {
  const { canWrite, canDelete, canAdmin } = useAppointmentPermissions()
  
  return (
    <div>
      {canWrite && (
        <Button onClick={createAppointment}>
          New Appointment
        </Button>
      )}
      
      {canDelete && (
        <Button onClick={cancelAppointment}>
          Cancel
        </Button>
      )}
      
      {canAdmin && (
        <Button onClick={openSettings}>
          Settings
        </Button>
      )}
    </div>
  )
}
```

---

## API Route Protection

```typescript
// app/api/appointments/route.ts
import { checkPermission } from '@/lib/auth'

export async function GET(request: Request) {
  // Check read permission
  await checkPermission('appointments', 'read')
  
  // Return appointments
  const appointments = await prisma.appointment.findMany()
  return Response.json(appointments)
}

export async function POST(request: Request) {
  // Check write permission
  await checkPermission('appointments', 'write')
  
  // Create appointment
  const data = await request.json()
  const appointment = await prisma.appointment.create({ data })
  return Response.json(appointment)
}

export async function DELETE(request: Request) {
  // Check delete permission
  await checkPermission('appointments', 'delete')
  
  // Cancel appointment
  const { id } = await request.json()
  await prisma.appointment.update({
    where: { id },
    data: { status: 'CANCELLED' }
  })
  return Response.json({ success: true })
}
```

---

## Best Practices

1. **Always Check Permissions**: Verify permissions at both frontend and backend
2. **Use Specific Permissions**: Don't assume higher permissions include lower ones
3. **Log Permission Changes**: Track who modified appointment permissions
4. **Regular Audits**: Review permission assignments periodically
5. **Principle of Least Privilege**: Grant minimum necessary permissions
6. **Document Custom Roles**: If you create custom roles, document their permissions

---

## Troubleshooting

### Issue: Module Not Found
**Solution**: Run the RBAC seeding script

### Issue: User Has No Access
**Solution**: Check their role assignment and module permissions

### Issue: Permission Denied
**Solution**: Verify the user's role has the required permission level

---

## Support

For more information:
- **RBAC Script**: `scripts/seed-appointment-rbac.ts`
- **Quick Reference**: `docs/APPOINTMENT_QUICK_REFERENCE.md`
- **Implementation Guide**: `docs/APPOINTMENT_IMPLEMENTATION.md`
- **Schema**: `prisma/schema-tenant.prisma`
