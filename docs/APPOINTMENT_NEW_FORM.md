# New Appointment Form Documentation

## Overview
Complete form implementation for creating new appointments with automatic calculations and validations.

## File Location
`app/dashboard/appointments/new/page.tsx`

## Features

### 1. **Customer Selection**
- Dropdown list of existing customers
- Auto-fills customer name, phone, and email
- Manually editable fields
- Phone number with icon
- Optional email field

### 2. **Service & Resource Selection**
- Service dropdown with pricing and duration info
- Auto-populates price field when service is selected
- Resource selection with type indicator
- Status selection (Scheduled, Confirmed, Checked In, In Progress)

### 3. **Date & Time Scheduling**
- Date picker with minimum date validation (today or later)
- Start time picker
- **Auto-calculated end time** based on service duration
- Manual override for end time
- Notes textarea for special requests

### 4. **Payment Management**
- Total price (auto-filled from service)
- Optional deposit amount
- Payment status selection
- **Real-time calculation summary** showing:
  - Total price
  - Deposit paid
  - Remaining balance

### 5. **Smart Form Behavior**

#### Auto-calculations:
- When service is selected → Price is auto-filled
- When service + start time → End time is calculated
- When deposit is entered → Remaining balance is calculated

#### Validations:
- Store must be selected before accessing form
- All required fields marked with asterisk (*)
- Email format validation
- Number format validation for prices
- Date cannot be in the past

#### Error Handling:
- Toast notifications for success/error
- Detailed error messages
- Loading states during submission
- Disabled buttons during loading

## API Routes Created

### 1. **GET /api/tenant/appointment-services**
Fetches available appointment services.

**Query Parameters:**
- `storeId` (optional): Filter by store
- `category` (optional): Filter by service category
- `active` (optional): Filter active services only

**Response:**
```json
{
  "services": [
    {
      "id": "...",
      "name": "Haircut",
      "category": "Hair",
      "description": "Professional haircut",
      "price": 100000,
      "duration": 30
    }
  ]
}
```

### 2. **GET /api/tenant/appointment-resources**
Fetches available appointment resources (staff, rooms, equipment).

**Query Parameters:**
- `storeId` (optional): Filter by store
- `type` (optional): Filter by resource type
- `active` (optional): Filter active resources only

**Response:**
```json
{
  "resources": [
    {
      "id": "...",
      "name": "Room 1",
      "type": "ROOM",
      "description": "Treatment room"
    }
  ]
}
```

## Form Fields

### Required Fields (*)
| Field | Type | Description |
|-------|------|-------------|
| Customer | Select | Choose from existing customers |
| Customer Name | Text | Full name (auto-filled) |
| Customer Phone | Tel | Phone number (auto-filled) |
| Service | Select | Service to be provided |
| Resource | Select | Staff/room/equipment |
| Date | Date | Appointment date |
| Start Time | Time | Start time |
| End Time | Time | End time (auto-calculated) |
| Price | Number | Total price (auto-filled) |

### Optional Fields
| Field | Type | Description |
|-------|------|-------------|
| Customer Email | Email | Customer email address |
| Deposit Paid | Number | Advance payment amount |
| Notes | Textarea | Special requests/instructions |
| Status | Select | Appointment status (default: Scheduled) |
| Payment Status | Select | Payment status (default: Unpaid) |

## Form Flow

### 1. **Initial State**
- Store must be selected
- All dropdowns are empty
- Form fields are ready for input

### 2. **Select Customer**
```typescript
handleCustomerChange(customerId) {
  // Auto-fills:
  - customerName
  - customerPhone
  - customerEmail
}
```

### 3. **Select Service**
```typescript
handleServiceChange(serviceId) {
  // Auto-fills:
  - price
  // If start time exists:
  - endTime (calculated from duration)
}
```

### 4. **Set Start Time**
```typescript
handleStartTimeChange(startTime) {
  // If service selected:
  - endTime (calculated from duration)
}
```

### 5. **Submit Form**
```typescript
handleSubmit() {
  // Validates all required fields
  // Combines date + time into ISO datetime
  // Sends POST request
  // Redirects to appointment detail page on success
}
```

## Data Transformations

### Date & Time Combination
```typescript
// Input:
appointmentDate = "2024-01-15"
startTime = "10:00"

// Transform:
startDateTime = new Date("2024-01-15T10:00:00")
// Output:
startTime: "2024-01-15T10:00:00.000Z" (ISO format)
```

### Price Formatting
```typescript
// Display format (Indonesian Rupiah):
new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  minimumFractionDigits: 0,
}).format(price)

// Send format:
price: parseFloat(priceString)
```

### End Time Calculation
```typescript
calculateEndTime(date, startTime, duration) {
  const [hours, minutes] = startTime.split(":").map(Number)
  const totalMinutes = hours * 60 + minutes + duration
  const endHours = Math.floor(totalMinutes / 60)
  const endMinutes = totalMinutes % 60
  return `${endHours.padStart(2, "0")}:${endMinutes.padStart(2, "0")}`
}

// Example:
// Start: 10:00, Duration: 45 minutes
// End: 10:45
```

## UI Components Used

### Cards
- Customer Information
- Service & Resource
- Date & Time
- Payment Information

### Form Elements
- `Select` - Dropdowns with search
- `Input` - Text, email, tel, number, date, time
- `Textarea` - Multi-line notes
- `Button` - Submit and cancel actions
- `Label` - Field labels with required indicators

### Icons
- `IconUser` - Customer section
- `IconBriefcase` - Service section
- `IconCalendar` - Date section
- `IconClock` - Time fields
- `IconCurrencyDollar` - Payment section
- `IconPhone` - Phone field
- `IconMail` - Email field
- `IconLoader2` - Loading spinner
- `IconArrowLeft` - Back button

## Payment Summary Component

```tsx
<div className="rounded-lg bg-muted p-4">
  <div>Total Price: IDR 100,000</div>
  <div>Deposit Paid: IDR 50,000</div>
  <div>Remaining: IDR 50,000</div>
</div>
```

Shows real-time calculation of:
- Total appointment price
- Amount already paid (deposit)
- Outstanding balance

## Error States

### No Store Selected
```tsx
<div>
  <p>Please select a store to create an appointment</p>
  <Button>Back to Appointments</Button>
</div>
```

### Form Validation Errors
- Missing required fields → "Please fill in all required fields"
- No store → "Please select a store first"
- API errors → Displays error message from API

### Loading States
- Submit button disabled
- Shows loading spinner
- Text changes to "Creating..."

## Success Flow

1. User fills form
2. Clicks "Create Appointment"
3. Shows loading state
4. API creates appointment
5. Shows success toast
6. **Redirects to appointment detail page** (`/dashboard/appointments/{id}`)

## Permissions

### Module Guard
```tsx
<ModuleGuard moduleId="appointments">
  {/* Form content */}
</ModuleGuard>
```

### Required Permission
- Module: `appointments`
- Action: `create` (checked on list page button)

## Dependencies

### Hooks
- `useRouter` - Navigation
- `useState` - Form state
- `useEffect` - Data fetching
- `useSelectedStore` - Store context

### Libraries
- `date-fns` - Date formatting
- `sonner` - Toast notifications
- `@tabler/icons-react` - Icons

### API Endpoints
- `GET /api/tenant/customers` - Fetch customers
- `GET /api/tenant/appointment-services` - Fetch services
- `GET /api/tenant/appointment-resources` - Fetch resources
- `POST /api/tenant/appointments` - Create appointment

## Testing Checklist

### UI Tests
- [ ] Form loads correctly
- [ ] Store selection requirement works
- [ ] Customer dropdown populates
- [ ] Service dropdown populates
- [ ] Resource dropdown populates
- [ ] All fields are editable
- [ ] Required field validation works
- [ ] Date picker restricts past dates

### Functionality Tests
- [ ] Customer selection auto-fills details
- [ ] Service selection sets price
- [ ] Service selection calculates end time
- [ ] Start time change recalculates end time
- [ ] Deposit calculation shows correct remaining
- [ ] Payment summary updates in real-time

### Submission Tests
- [ ] Successful creation redirects to detail page
- [ ] Error messages display correctly
- [ ] Loading state shows during submit
- [ ] Toast notifications appear
- [ ] Form resets after error

### Integration Tests
- [ ] Customer API returns data
- [ ] Services API returns data
- [ ] Resources API returns data
- [ ] Create appointment API works
- [ ] Conflict detection works (time slot validation)

## Example Usage

### 1. Create Simple Appointment
```
1. Select customer: "John Doe"
2. Select service: "Haircut - 30 min - IDR 100,000"
3. Select resource: "Stylist - Sarah"
4. Set date: Tomorrow
5. Set start time: 10:00 AM
6. End time auto-fills: 10:30 AM
7. Price auto-fills: IDR 100,000
8. Click "Create Appointment"
```

### 2. Create Appointment with Deposit
```
1. Follow steps 1-7 above
2. Enter deposit: 50,000
3. Payment status: "Deposit Paid"
4. Summary shows remaining: IDR 50,000
5. Click "Create Appointment"
```

### 3. Create Walk-in Appointment
```
1. Select customer
2. Select service
3. Select resource
4. Set date: Today
5. Set start time: Current time
6. Status: "Checked In" or "In Progress"
7. Payment status: "Paid" (if paid immediately)
8. Click "Create Appointment"
```

## Future Enhancements

### Potential Improvements
1. **Availability Calendar**
   - Visual time slot picker
   - Show resource availability
   - Block booked time slots

2. **Quick Customer Creation**
   - Inline customer form
   - Add new customer without leaving page

3. **Service Packages**
   - Multiple services in one appointment
   - Package pricing

4. **Recurring Appointments**
   - Weekly/monthly repeats
   - Series creation

5. **SMS/Email Notifications**
   - Confirmation messages
   - Reminders before appointment

6. **Resource Conflict Warning**
   - Real-time availability check
   - Alternative time suggestions

7. **Price Adjustments**
   - Discount field
   - Promotional pricing
   - Dynamic pricing rules

## Files Structure

```
app/
  dashboard/
    appointments/
      new/
        page.tsx              # New appointment form (THIS FILE)
      page.tsx                # List page
      [id]/
        page.tsx              # Detail page

api/
  tenant/
    appointments/
      route.ts                # POST create endpoint
    appointment-services/
      route.ts                # GET services list (NEW)
    appointment-resources/
      route.ts                # GET resources list (NEW)
    customers/
      route.ts                # GET customers list (existing)
```

---

**Status:** ✅ Complete
**Date:** December 8, 2025
**Version:** 1.0.1
