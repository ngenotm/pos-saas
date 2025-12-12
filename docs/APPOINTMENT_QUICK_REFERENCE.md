# Appointment System - Quick Reference

## 📋 Table of Contents
- [Overview](#overview)
- [Models](#models)
- [Enums](#enums)
- [Common Queries](#common-queries)
- [Workflows](#workflows)

## Overview

Comprehensive appointment booking system supporting:
- Service catalog management
- Resource scheduling (staff, rooms, equipment, vehicles)
- Customer bookings with status tracking
- Payment management
- Store-level configuration
- Audit trail

## Models

### AppointmentService
**Purpose**: Services customers can book (e.g., "Haircut", "Consultation")

**Key Fields**:
- `name`, `description`, `category`
- `duration` (minutes), `bufferTime`
- `price`, `deposit`, `currency`
- `maxCapacity`, `allowBooking`
- `advanceBookingDays`

**Relations**:
- `store` → Store
- `serviceResources` → AppointmentServiceResource[]
- `appointments` → Appointment[]

---

### AppointmentResource
**Purpose**: Schedulable resources (staff, rooms, equipment)

**Key Fields**:
- `type` (ResourceType enum)
- `name`, `description`
- `employeeId` (for STAFF type)
- `defaultStartTime`, `defaultEndTime`
- `isActive`

**Relations**:
- `store` → Store
- `employee` → Employee (optional)
- `serviceResources` → AppointmentServiceResource[]
- `appointments` → Appointment[]
- `timeOff` → AppointmentResourceTimeOff[]

---

### AppointmentServiceResource
**Purpose**: Junction table linking services to resources

**Key Fields**:
- `serviceId`
- `resourceId`

**Unique Constraint**: (serviceId, resourceId)

---

### AppointmentResourceTimeOff
**Purpose**: Block unavailable time periods

**Key Fields**:
- `resourceId`
- `startTime`, `endTime`
- `reason`
- `isRecurring`

**Relations**:
- `resource` → AppointmentResource

---

### Appointment
**Purpose**: Main booking record

**Key Fields**:
- `appointmentNumber` (e.g., "APT-2024-0001")
- `startTime`, `endTime`
- `actualStartTime`, `actualEndTime`
- `status` (AppointmentStatus)
- `paymentStatus` (AppointmentPaymentStatus)
- `customerName`, `customerPhone`, `customerEmail`
- `price`, `depositPaid`, `totalPaid`
- `notes`, `internalNotes`
- `cancelReason`, `noShowReason`

**Relations**:
- `store` → Store
- `service` → AppointmentService
- `resource` → AppointmentResource
- `customer` → Customer
- `employee` → Employee (manager, optional)
- `history` → AppointmentHistory[]

---

### AppointmentHistory
**Purpose**: Audit trail for appointment changes

**Key Fields**:
- `appointmentId`
- `action` (e.g., "CREATED", "RESCHEDULED", "CANCELLED")
- `oldValue`, `newValue` (JSON strings)
- `reason`, `changedBy`
- `changedAt`

**Relations**:
- `appointment` → Appointment

---

### AppointmentSettings
**Purpose**: Store-level configuration

**Booking Rules**:
- `allowOnlineBooking`
- `advanceBookingDays` (how far ahead)
- `minAdvanceBookingHours` (minimum notice)
- `maxDailyAppointments`

**Scheduling**:
- `slotInterval` (minutes)
- `startTime`, `endTime` (e.g., "09:00", "17:00")
- `workingDays` (e.g., "1,2,3,4,5" = Mon-Fri)
- `allowDoubleBooking`
- `autoConfirm`

**Reminders**:
- `sendReminderEmail`, `sendReminderSMS`
- `reminderHoursBefore`

**Cancellation**:
- `allowCancellation`
- `cancellationHoursBefore`
- `chargeNoShowFee`
- `noShowFeePercentage`

**Relations**:
- `store` → Store (unique)

---

## Enums

### ResourceType
```typescript
enum ResourceType {
  STAFF      // Employees (doctors, stylists, etc.)
  ROOM       // Physical rooms
  EQUIPMENT  // Machines, tools
  VEHICLE    // Cars, trucks
  OTHER      // Other schedulable resources
}
```

### AppointmentStatus
```typescript
enum AppointmentStatus {
  SCHEDULED    // Appointment booked
  CONFIRMED    // Customer confirmed
  CHECKED_IN   // Customer arrived
  IN_PROGRESS  // Service in progress
  COMPLETED    // Service completed
  NO_SHOW      // Customer didn't show
  CANCELLED    // Appointment cancelled
  RESCHEDULED  // Moved to different time
}
```

### AppointmentPaymentStatus
```typescript
enum AppointmentPaymentStatus {
  UNPAID        // No payment
  DEPOSIT_PAID  // Partial payment
  PAID          // Fully paid
  REFUNDED      // Payment refunded
}
```

---

## Common Queries

### 1. Get Available Time Slots
```typescript
// Check if resource is available for time slot
const conflictingAppointments = await prisma.appointment.findMany({
  where: {
    resourceId: "resource123",
    startTime: { lt: proposedEndTime },
    endTime: { gt: proposedStartTime },
    status: {
      notIn: ["CANCELLED", "NO_SHOW"],
    },
  },
});

const isAvailable = conflictingAppointments.length === 0;
```

### 2. Today's Appointments
```typescript
const today = new Date();
today.setHours(0, 0, 0, 0);
const tomorrow = new Date(today);
tomorrow.setDate(tomorrow.getDate() + 1);

const todayAppointments = await prisma.appointment.findMany({
  where: {
    storeId: "store123",
    startTime: {
      gte: today,
      lt: tomorrow,
    },
    status: {
      notIn: ["CANCELLED"],
    },
  },
  include: {
    service: true,
    resource: true,
    customer: true,
  },
  orderBy: { startTime: "asc" },
});
```

### 3. Upcoming Appointments for Customer
```typescript
const customerAppointments = await prisma.appointment.findMany({
  where: {
    customerId: "customer123",
    startTime: { gte: new Date() },
    status: {
      in: ["SCHEDULED", "CONFIRMED"],
    },
  },
  include: {
    service: true,
    resource: true,
    store: true,
  },
  orderBy: { startTime: "asc" },
});
```

### 4. Resource Schedule
```typescript
const startDate = new Date("2024-12-15");
const endDate = new Date("2024-12-22");

const schedule = await prisma.appointment.findMany({
  where: {
    resourceId: "resource123",
    startTime: { gte: startDate, lte: endDate },
    status: { notIn: ["CANCELLED", "NO_SHOW"] },
  },
  select: {
    id: true,
    startTime: true,
    endTime: true,
    status: true,
    customerName: true,
    service: { select: { name: true } },
  },
  orderBy: { startTime: "asc" },
});
```

### 5. Services with Available Resources
```typescript
const servicesWithResources = await prisma.appointmentService.findMany({
  where: {
    storeId: "store123",
    isActive: true,
    allowBooking: true,
  },
  include: {
    serviceResources: {
      include: {
        resource: {
          where: { isActive: true },
        },
      },
    },
  },
});
```

### 6. Check Resource Time Off
```typescript
const isResourceBlocked = await prisma.appointmentResourceTimeOff.findFirst({
  where: {
    resourceId: "resource123",
    startTime: { lte: proposedStartTime },
    endTime: { gte: proposedEndTime },
  },
});
```

### 7. Appointment Statistics
```typescript
// Count appointments by status
const stats = await prisma.appointment.groupBy({
  by: ["status"],
  where: {
    storeId: "store123",
    startTime: {
      gte: new Date("2024-12-01"),
      lt: new Date("2025-01-01"),
    },
  },
  _count: { id: true },
});

// Revenue from appointments
const revenue = await prisma.appointment.aggregate({
  where: {
    storeId: "store123",
    status: "COMPLETED",
    paymentStatus: "PAID",
  },
  _sum: { totalPaid: true },
});
```

---

## Workflows

### 🎯 Book New Appointment

1. **Select Service**
   ```typescript
   const service = await prisma.appointmentService.findUnique({
     where: { id: serviceId },
     include: { serviceResources: { include: { resource: true } } },
   });
   ```

2. **Check Available Resources**
   ```typescript
   const availableResources = service.serviceResources
     .filter(sr => sr.resource.isActive);
   ```

3. **Check Resource Availability**
   - Query existing appointments for conflicts
   - Check resource time-off blocks
   - Validate against store settings (working hours, advance booking)

4. **Create Appointment**
   ```typescript
   const appointment = await prisma.appointment.create({
     data: {
       storeId, serviceId, resourceId, customerId,
       appointmentNumber: generateAppointmentNumber(),
       startTime, endTime,
       status: "SCHEDULED",
       paymentStatus: "UNPAID",
       customerName, customerPhone, customerEmail,
       price: service.price,
       notes,
     },
   });
   ```

5. **Create History Record**
   ```typescript
   await prisma.appointmentHistory.create({
     data: {
       appointmentId: appointment.id,
       action: "CREATED",
       newValue: JSON.stringify(appointment),
       changedBy: employeeId,
     },
   });
   ```

6. **Send Confirmation** (if enabled in settings)

---

### ✅ Complete Appointment

1. **Update Status**
   ```typescript
   const updated = await prisma.appointment.update({
     where: { id: appointmentId },
     data: {
       status: "COMPLETED",
       actualEndTime: new Date(),
     },
   });
   ```

2. **Record History**
   ```typescript
   await prisma.appointmentHistory.create({
     data: {
       appointmentId,
       action: "STATUS_CHANGED",
       oldValue: JSON.stringify({ status: "IN_PROGRESS" }),
       newValue: JSON.stringify({ status: "COMPLETED" }),
       changedBy: employeeId,
     },
   });
   ```

3. **Process Payment** (if not paid)
   ```typescript
   await prisma.appointment.update({
     where: { id: appointmentId },
     data: {
       paymentStatus: "PAID",
       totalPaid: appointment.price,
     },
   });
   ```

---

### 🚫 Cancel Appointment

1. **Check Cancellation Policy**
   ```typescript
   const settings = await prisma.appointmentSettings.findUnique({
     where: { storeId },
   });
   
   const hoursUntil = (appointment.startTime - new Date()) / (1000 * 60 * 60);
   const canCancel = settings.allowCancellation && 
                     hoursUntil >= settings.cancellationHoursBefore;
   ```

2. **Update Appointment**
   ```typescript
   await prisma.appointment.update({
     where: { id: appointmentId },
     data: {
       status: "CANCELLED",
       cancelReason: reason,
     },
   });
   ```

3. **Process Refund** (if applicable)
   ```typescript
   if (appointment.depositPaid > 0 && shouldRefund) {
     await prisma.appointment.update({
       where: { id: appointmentId },
       data: {
         paymentStatus: "REFUNDED",
       },
     });
   }
   ```

4. **Record History**

---

### 🔄 Reschedule Appointment

1. **Check New Time Availability**
2. **Update Appointment**
   ```typescript
   await prisma.appointment.update({
     where: { id: appointmentId },
     data: {
       startTime: newStartTime,
       endTime: newEndTime,
       status: "RESCHEDULED",
     },
   });
   ```
3. **Record History** with old/new times
4. **Send Notification**

---

### 📊 Daily Schedule View

```typescript
async function getDailySchedule(storeId: string, date: Date) {
  const startOfDay = new Date(date);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(startOfDay);
  endOfDay.setDate(endOfDay.getDate() + 1);

  const [appointments, resources, settings] = await Promise.all([
    prisma.appointment.findMany({
      where: {
        storeId,
        startTime: { gte: startOfDay, lt: endOfDay },
        status: { notIn: ["CANCELLED"] },
      },
      include: { service: true, customer: true },
      orderBy: { startTime: "asc" },
    }),
    prisma.appointmentResource.findMany({
      where: { storeId, isActive: true },
    }),
    prisma.appointmentSettings.findUnique({
      where: { storeId },
    }),
  ]);

  return { appointments, resources, settings };
}
```

---

## 🔍 Validation Rules

### Before Creating Appointment
- [ ] Service exists and is active
- [ ] Resource exists and is active
- [ ] Resource can provide the service (check serviceResources)
- [ ] Time slot is available (no conflicts)
- [ ] Time slot is within working hours
- [ ] Respects advance booking limits
- [ ] Respects minimum advance hours
- [ ] No time-off blocks for resource
- [ ] Customer exists and is active
- [ ] Appointment number is unique for store

### Before Cancelling
- [ ] Appointment exists
- [ ] Not already cancelled
- [ ] Meets cancellation policy (hours before)
- [ ] User has permission

### Before Rescheduling
- [ ] All "Before Creating" validations
- [ ] Original appointment can be modified
- [ ] New time is different from current time

---

## 💡 Tips & Best Practices

1. **Always check availability before booking**
   - Check existing appointments
   - Check resource time-off
   - Verify store settings

2. **Use transactions for critical operations**
   ```typescript
   await prisma.$transaction([
     prisma.appointment.update(...),
     prisma.appointmentHistory.create(...),
   ]);
   ```

3. **Index commonly queried fields**
   - Already done: storeId, startTime, endTime, status, paymentStatus

4. **Implement soft deletes**
   - Keep appointment history even after "deletion"
   - Use `CANCELLED` status instead of deleting

5. **Cache store settings**
   - Settings rarely change
   - Reduce database queries

6. **Generate appointment numbers sequentially**
   ```typescript
   // Format: APT-YYYYMMDD-NNNN
   const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
   const count = await getAppointmentCountForToday(storeId);
   const number = `APT-${today}-${String(count + 1).padStart(4, '0')}`;
   ```

---

## 📞 Support

For implementation questions or issues, refer to:
- Full documentation: `docs/APPOINTMENT_IMPLEMENTATION.md`
- Schema file: `prisma/schema-tenant.prisma`
- Migration manager: `lib/tenant-database-manager.ts`
