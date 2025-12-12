# Appointment Resource Migration Checklist

## Overview
This migration moves the `resourceId` field from the `Appointment` model to the `AppointmentServiceItem` model, allowing each service item in an appointment to have its own assigned resource.

## Schema Changes

### Before:
```prisma
model Appointment {
  resourceId  String
  resource    AppointmentResource @relation(...)
  // ...
}

model AppointmentServiceItem {
  // No resource field
  // ...
}

model AppointmentResource {
  appointments Appointment[]
  // ...
}
```

### After:
```prisma
model Appointment {
  // resourceId removed
  // resource relation removed
  // ...
}

model AppointmentServiceItem {
  resourceId  String @map("resource_id")
  resource    AppointmentResource @relation(...)
  // ...
}

model AppointmentResource {
  serviceItems AppointmentServiceItem[]
  // ...
}
```

## Migration Steps

### 1. ✅ Update Prisma Schema
- [x] Remove `resourceId` field from `Appointment` model
- [x] Remove `resource` relation from `Appointment` model
- [x] Remove `@@index([resourceId])` from `Appointment` model
- [x] Add `resourceId` field to `AppointmentServiceItem` model
- [x] Add `resource` relation to `AppointmentServiceItem` model
- [x] Add `@@index([resourceId])` to `AppointmentServiceItem` model
- [x] Update `AppointmentResource` relations: `appointments` → `serviceItems`

### 2. ⏳ Run Database Migration
```bash
# Run the migration script
migrate-appointment-resource.bat

# Or run PowerShell script directly
powershell -ExecutionPolicy Bypass -File migrate-appointment-resource.ps1
```

The migration script will:
- Add `resource_id` column to `appointment_service_items` table
- Copy `resource_id` values from `appointments` to all their `service_items`
- Add NOT NULL constraint to `resource_id` in `appointment_service_items`
- Add foreign key constraint
- Create index on `resource_id`
- Drop `resource_id` column from `appointments` table

### 3. ⏳ Generate Prisma Client
```bash
npx prisma generate --schema=prisma/schema-tenant.prisma
```

### 4. ⏳ Update Backend Code

#### Files to Update:

**API Routes:**
- [ ] `app/api/tenant/appointments/route.ts` (POST, GET)
- [ ] `app/api/tenant/appointments/[id]/route.ts` (GET, PATCH, DELETE)
- [ ] `app/api/tenant/appointments/[id]/mark-done/route.ts` (POST)

**Changes needed:**
- Remove `resourceId` from appointment create/update operations
- Remove `resource` from Prisma includes
- Ensure `serviceItems` include has `resource` relation
- Update any code that references `appointment.resourceId` or `appointment.resource`

Example:
```typescript
// Before
const appointment = await tenantDb.appointment.create({
  data: {
    resourceId: data.resourceId,
    // ...
  },
  include: {
    resource: true,
    serviceItems: { include: { service: true } }
  }
})

// After
const appointment = await tenantDb.appointment.create({
  data: {
    // resourceId removed
    // ...
  },
  include: {
    // resource removed
    serviceItems: { 
      include: { 
        service: true,
        resource: true  // Added resource here
      } 
    }
  }
})
```

### 5. ⏳ Update Frontend Components

#### Files to Update:

**Forms:**
- [ ] `components/tenant/appointments/appointment-form.tsx`

**Changes needed:**
- Remove resource selection at appointment level
- Add resource selection for each service item
- Update service items table to include resource column
- Update form validation to require resource per item

**List/Detail Pages:**
- [ ] `app/dashboard/appointments/page.tsx` (list)
- [ ] `app/dashboard/appointments/[id]/page.tsx` (detail)
- [ ] `app/dashboard/appointments/[id]/edit/page.tsx` (edit)

**Changes needed:**
- Update display to show resources per service item instead of per appointment
- Update service items table to display resource information
- Remove resource display from appointment level

**TypeScript Types:**
- [ ] Update `Appointment` interface to remove `resource` and `resourceId`
- [ ] Update `AppointmentServiceItem` interface to include `resource` and `resourceId`

Example:
```typescript
// Before
interface Appointment {
  resourceId: string
  resource: {
    id: string
    name: string
    type: string
  }
  serviceItems: Array<{
    // ...
  }>
}

// After
interface Appointment {
  // resourceId removed
  // resource removed
  serviceItems: Array<{
    resourceId: string
    resource: {
      id: string
      name: string
      type: string
    }
    // ...
  }>
}
```

### 6. ⏳ Update Service Item Display

Update service items tables to show resource:

```tsx
<table>
  <thead>
    <tr>
      <th>Service</th>
      <th>Resource</th> {/* Add this column */}
      <th>Qty</th>
      <th>Unit Price</th>
      <th>Total</th>
      <th>Duration</th>
    </tr>
  </thead>
  <tbody>
    {appointment.serviceItems.map((item) => (
      <tr key={item.id}>
        <td>{item.service.name}</td>
        <td>{item.resource.name}</td> {/* Add this cell */}
        <td>{item.quantity}</td>
        <td>{formatCurrency(item.unitPrice)}</td>
        <td>{formatCurrency(item.totalPrice)}</td>
        <td>{item.duration * item.quantity} min</td>
      </tr>
    ))}
  </tbody>
</table>
```

### 7. ⏳ Testing Checklist

- [ ] Create new appointment with multiple services and different resources
- [ ] View appointment detail page - verify resources show per service item
- [ ] Edit existing appointment - verify resource selection works per item
- [ ] Mark appointment as done - verify invoice creation includes correct resources
- [ ] View invoice generated from appointment
- [ ] List appointments - verify display works correctly
- [ ] Delete appointment - verify cascading deletion works
- [ ] Test resource availability checking (if implemented)

### 8. ⏳ Rollback Plan (If Needed)

If migration fails or causes issues:

```sql
-- Add resource_id back to appointments
ALTER TABLE appointments ADD COLUMN resource_id TEXT;

-- Copy first resource from service items back to appointment
UPDATE appointments a
SET resource_id = (
  SELECT resource_id 
  FROM appointment_service_items 
  WHERE appointment_id = a.id 
  LIMIT 1
);

-- Make it NOT NULL and add constraint
ALTER TABLE appointments ALTER COLUMN resource_id SET NOT NULL;
ALTER TABLE appointments ADD CONSTRAINT appointments_resource_id_fkey 
  FOREIGN KEY (resource_id) REFERENCES appointment_resources(id);

-- Drop resource_id from service items
ALTER TABLE appointment_service_items DROP COLUMN resource_id;
```

## Benefits of This Migration

1. **Flexibility**: Each service in an appointment can have a different resource assigned
2. **Better Resource Management**: More accurate resource scheduling and availability tracking
3. **Realistic Business Logic**: Reflects real-world scenarios where different services need different resources
4. **Improved Scheduling**: Can optimize resource allocation per service

## Notes

- The migration script copies the appointment's `resourceId` to ALL service items initially
- You can update individual service items to use different resources after migration
- Existing appointments will work correctly - all their service items will have the same resource
- New appointments should assign resources per service item

## Completion

Mark tasks as complete:
- [ ] Schema updated
- [ ] Migration executed successfully
- [ ] Prisma client generated
- [ ] Backend code updated
- [ ] Frontend code updated
- [ ] Testing completed
- [ ] Documentation updated

Date Completed: ________________
