# Appointment Creation Debug Guide

## Issue
Appointment creation still failing with resourceId NULL constraint violation despite validation being added.

## Debug Logging Added

### Frontend Logging (appointment-form.tsx)
```typescript
console.log('=== Submitting Appointment ===')
console.log('Payload:', JSON.stringify(payload, null, 2))
console.log('Service Items:', payload.serviceItems)
payload.serviceItems.forEach((item, index) => {
  console.log(`Item ${index} resourceId:`, item.resourceId, 
              'type:', typeof item.resourceId, 
              'empty?', !item.resourceId || item.resourceId.trim() === '')
})
```

### Backend Logging (route.ts)
```typescript
console.log('=== Creating Appointment ===')
console.log('Body:', JSON.stringify(body, null, 2))
console.log('Service Items:', serviceItems)
if (serviceItems) {
  serviceItems.forEach((item: any, index: number) => {
    console.log(`Item ${index}:`, {
      serviceId: item.serviceId,
      resourceId: item.resourceId,
      resourceIdType: typeof item.resourceId,
      resourceIdLength: item.resourceId?.length,
    })
  })
}

// Before database insert
console.log('Creating service items:', JSON.stringify(serviceItemsData, null, 2))
```

## How to Debug

### Step 1: Open Browser Console
1. Open Chrome DevTools (F12)
2. Go to Console tab
3. Try to create an appointment
4. Look for logs starting with "=== Submitting Appointment ==="

### Step 2: Check Terminal/Server Logs
1. Look at your terminal where `npm run dev` is running
2. Find logs starting with "=== Creating Appointment ==="
3. Check the resourceId values

### Step 3: Analyze the Logs

#### What to Look For:

**Frontend Console (Browser):**
```javascript
=== Submitting Appointment ===
Payload: {
  "serviceItems": [
    {
      "serviceId": "cm...",
      "resourceId": "cm...",  // ← Should be a valid UUID
      "quantity": 1,
      ...
    }
  ]
}
Item 0 resourceId: cm... type: string empty? false  // ← Should be false
```

**Backend Console (Terminal):**
```javascript
=== Creating Appointment ===
Service Items: [{
  serviceId: 'cm...',
  resourceId: 'cm...',  // ← Should match frontend
  ...
}]
Item 0: {
  serviceId: 'cm...',
  resourceId: 'cm...',  // ← Should be present
  resourceIdType: 'string',  // ← Should be string
  resourceIdLength: 25  // ← Should be > 0
}
Creating service items: [{
  appointmentId: 'cm...',
  serviceId: 'cm...',
  resourceId: 'cm...',  // ← Must be valid UUID here
  ...
}]
```

## Common Issues & Solutions

### Issue 1: resourceId is Empty String
**Symptoms:**
```
Item 0 resourceId: '' type: string empty? true
```

**Solution:** User didn't select a resource in the dropdown. The validation should catch this, but check:
- Is the resource dropdown showing resources?
- Did user actually select one?

**Fix:** Ensure resource is selected before submission

---

### Issue 2: resourceId is undefined or null
**Symptoms:**
```
Item 0 resourceId: undefined type: undefined
// or
Item 0 resourceId: null type: object
```

**Solution:** The resourceId is not being passed from form to API

**Checklist:**
- Check formData.serviceItems[0].resourceId in form state
- Check payload.serviceItems[0].resourceId before API call
- Check body.serviceItems[0].resourceId in API

**Fix:** Trace where the resourceId gets lost

---

### Issue 3: resourceId Not Being Sent in Request
**Symptoms:**
- Frontend shows valid resourceId
- Backend logs show resourceId is missing

**Solution:** Issue with API request serialization

**Fix:** Check network tab to see actual request payload

---

### Issue 4: Wrong Resource ID Format
**Symptoms:**
```
resourceId: 'temp-1733...'  // Starts with 'temp-'
```

**Solution:** Using temporary ID instead of actual resource ID

**Fix:** Check if service item still has temporary ID from when it was added

---

### Issue 5: Validation Passing Empty Values
**Symptoms:**
- Logs show empty/null resourceId
- No validation error shown
- Database insert fails

**Solution:** Validation logic has bug

**Current Validation:**
```typescript
// Frontend
const itemsWithoutResource = formData.serviceItems.filter(
  (item) => !item.resourceId || item.resourceId.trim() === ""
)

// Backend
const itemsWithoutResource = serviceItems.filter(
  (item: any) => !item.resourceId || 
                 (typeof item.resourceId === 'string' && item.resourceId.trim() === "")
)
```

**Fix:** Validation should catch all falsy and empty string values

---

## Testing Steps

### Test 1: Valid Appointment
1. Create new appointment
2. Add customer
3. Add service
4. **Select resource from dropdown**
5. Click Submit
6. Check logs for resourceId values
7. **Expected:** Valid UUID throughout

### Test 2: Missing Resource
1. Create new appointment
2. Add service
3. **DO NOT select resource**
4. Click Submit
5. **Expected:** Validation error, no API call

### Test 3: Multiple Services
1. Create new appointment
2. Add 2 services
3. Select resource for first only
4. Click Submit
5. **Expected:** Validation error mentioning 2nd service

## Debugging Checklist

### Frontend Checks
- [ ] formData.serviceItems has items
- [ ] Each item has valid resourceId (not empty, not temp-)
- [ ] Validation runs before submit
- [ ] Console shows payload with resourceIds
- [ ] Network tab shows resourceIds in request body

### Backend Checks
- [ ] Request body received correctly
- [ ] serviceItems array present
- [ ] Each serviceItem has resourceId
- [ ] Validation logic executing
- [ ] Console shows data before DB insert
- [ ] Database query includes resourceId

### Database Checks
- [ ] Resource exists in database (valid UUID)
- [ ] Resource is active
- [ ] No typos in resourceId

## Manual Test Query

If you want to test directly in the database:

```sql
-- Check if resource exists
SELECT * FROM appointment_resources 
WHERE id = 'YOUR_RESOURCE_ID_HERE';

-- Check appointment service items
SELECT * FROM appointment_service_items 
WHERE appointment_id = 'YOUR_APPOINTMENT_ID_HERE';

-- Try manual insert (for testing)
INSERT INTO appointment_service_items (
  id, appointment_id, service_id, resource_id, 
  quantity, unit_price, total_price, duration
) VALUES (
  'test-id',
  'appointment-id',
  'service-id',
  'resource-id',  -- Must be valid resource UUID
  1,
  100.00,
  100.00,
  60
);
```

## Expected Log Output (Success Case)

```
=== Frontend ===
=== Submitting Appointment ===
Payload: {
  "storeId": "cm4abc123",
  "customerId": "cm4xyz789",
  "serviceItems": [
    {
      "serviceId": "cm4service1",
      "resourceId": "cm4resource1",
      "quantity": 1,
      "unitPrice": 50,
      "totalPrice": 50,
      "duration": 60
    }
  ],
  ...
}
Item 0 resourceId: cm4resource1 type: string empty? false

=== Backend ===
=== Creating Appointment ===
Body: { ... serviceItems: [...] }
Service Items: [{ serviceId: '...', resourceId: 'cm4resource1', ... }]
Item 0: {
  serviceId: 'cm4service1',
  resourceId: 'cm4resource1',
  resourceIdType: 'string',
  resourceIdLength: 25
}
Creating service items: [{
  appointmentId: 'cm4new123',
  serviceId: 'cm4service1',
  resourceId: 'cm4resource1',
  quantity: 1,
  ...
}]

✓ Appointment created successfully!
```

## Next Steps

1. **Run the app:** `npm run dev`
2. **Open browser console:** F12 → Console tab
3. **Try to create appointment**
4. **Copy all logs** from both browser and terminal
5. **Analyze the logs** using this guide
6. **Identify where resourceId becomes invalid**

## Quick Fixes

### If validation isn't working:
```typescript
// Strengthen validation
if (!item.resourceId || 
    item.resourceId === '' || 
    item.resourceId === 'undefined' ||
    item.resourceId === 'null' ||
    item.resourceId.startsWith('temp-')) {
  // Invalid!
}
```

### If resource not in dropdown:
```typescript
// Check resources are loaded
useEffect(() => {
  fetchResources()
}, [selectedStoreId])
```

### If resource not saving:
```typescript
// Ensure value change handler
<Select
  value={item.resourceId}
  onValueChange={(value) => {
    console.log('Resource selected:', value)  // DEBUG
    setFormData({
      ...formData,
      serviceItems: formData.serviceItems.map((si) =>
        si.id === item.id ? { ...si, resourceId: value } : si
      ),
    })
  }}
>
```

## Contact/Support

If logs show:
- ✅ Valid resourceId in frontend
- ✅ Valid resourceId in backend
- ❌ Still failing at database

Then the issue might be:
1. Database schema mismatch
2. Prisma client out of sync
3. Migration not applied
4. Wrong database connection

**Try:**
```bash
npx prisma generate --schema=prisma/schema-tenant.prisma
npx prisma db push --schema=prisma/schema-tenant.prisma
```

---
**Status:** Debug logging active
**Next:** Run app and analyze console output
