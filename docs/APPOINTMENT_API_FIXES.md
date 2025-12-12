# Appointment API Fixes

## Issues Fixed

### 1. **Removed `deletedAt` Filter**
**Problem:** The Appointment model doesn't have a `deletedAt` field in the schema.

**Fix:** Removed the filter from the WHERE clause:
```typescript
// Before
const where: any = {
  deletedAt: null,
}

// After
const where: any = {}
```

### 2. **Fixed Session Authentication Pattern**
**Problem:** Used inconsistent session authentication pattern compared to other API routes.

**Fix:** Updated all endpoints to match the sales-orders pattern:

```typescript
// Before
if (!session?.user?.tenantId) {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
}
const prisma = await getTenantClient(session.user.id, session.user.tenantId)

// After
if (!session?.user?.id) {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
}

const tenantId = searchParams.get("tenantId") || (session.user as any).tenantId

if (!tenantId) {
  return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
}

const prisma = await getTenantClient(session.user.id, tenantId)
```

### 3. **Added Better Error Logging**
**Problem:** Generic error messages made debugging difficult.

**Fix:** Added detailed error logging:
```typescript
// Before
catch (error) {
  console.error("Error fetching appointments:", error)
  return NextResponse.json(
    { error: "Failed to fetch appointments" },
    { status: 500 }
  )
}

// After
catch (error) {
  console.error("Error fetching appointments:", error)
  console.error("Error details:", JSON.stringify(error, null, 2))
  return NextResponse.json(
    { 
      error: "Failed to fetch appointments",
      details: error instanceof Error ? error.message : String(error)
    },
    { status: 500 }
  )
}
```

### 4. **Fixed customerId Validation**
**Problem:** `customerId` is required in the schema but validation was inconsistent.

**Fix:** Added `customerId` to required fields validation in POST endpoint:
```typescript
// Before
if (!storeId || !serviceId || !resourceId || !customerName || !customerPhone || !startTime || !endTime || !price) {

// After
if (!storeId || !serviceId || !resourceId || !customerId || !customerName || !customerPhone || !startTime || !endTime || !price) {
```

## Files Modified

### 1. `/app/api/tenant/appointments/route.ts`
- ✅ Fixed GET endpoint session handling
- ✅ Fixed GET endpoint where clause (removed deletedAt)
- ✅ Fixed POST endpoint session handling
- ✅ Added customerId to required fields
- ✅ Added detailed error logging

### 2. `/app/api/tenant/appointments/[id]/route.ts`
- ✅ Fixed GET endpoint session handling
- ✅ Fixed PATCH endpoint session handling
- ✅ Fixed DELETE endpoint session handling
- ✅ All endpoints now use consistent tenant ID resolution

## Testing Checklist

After these fixes, test the following:

### GET /api/tenant/appointments
- [ ] Fetch appointments without filters
- [ ] Fetch with storeId filter
- [ ] Fetch with search query
- [ ] Fetch with status filter
- [ ] Fetch with pagination
- [ ] Check console for detailed errors if any fail

### POST /api/tenant/appointments
- [ ] Create appointment with all required fields
- [ ] Verify customerId is required
- [ ] Check resource availability validation
- [ ] Verify appointment number generation

### GET /api/tenant/appointments/[id]
- [ ] Fetch single appointment
- [ ] Verify all relations are loaded (service, resource, customer, store)

### PATCH /api/tenant/appointments/[id]
- [ ] Update appointment fields
- [ ] Verify time conflict checking
- [ ] Test partial updates

### DELETE /api/tenant/appointments/[id]
- [ ] Cancel appointment
- [ ] Verify status changed to CANCELLED

## Expected Behavior

### Successful Response
```json
{
  "appointments": [...],
  "total": 10,
  "page": 1,
  "totalPages": 1
}
```

### Error Response (with details)
```json
{
  "error": "Failed to fetch appointments",
  "details": "Detailed error message here"
}
```

## Common Issues & Solutions

### Issue: "Unauthorized" Error
**Cause:** No valid session or user ID
**Solution:** Ensure user is logged in and session is valid

### Issue: "No tenant selected" Error
**Cause:** tenantId not found in session or request
**Solution:** Check if user has a tenantId in their session

### Issue: Empty appointments array
**Possible Causes:**
1. No appointments in database (run seed script)
2. Store filter excluding all appointments
3. Status filter excluding all appointments
4. Database connection issue

**Solution:** 
- Check console logs for detailed error
- Verify tenant database has appointments table
- Run: `.\update-current-tenant-appointment.bat`

### Issue: "Missing required fields" 
**Cause:** POST request missing required fields
**Required Fields:**
- storeId
- serviceId
- resourceId
- customerId ⚠️ (newly required)
- customerName
- customerPhone
- startTime
- endTime
- price

## Next Steps

1. **Test the endpoints** using the browser or API client
2. **Check browser console** for any client-side errors
3. **Check terminal/server logs** for detailed error messages
4. **Verify database** has the appointments table with correct structure
5. **Test permissions** ensure user has access to appointments module

## How to Test

### Using Browser DevTools
1. Open browser DevTools (F12)
2. Go to Network tab
3. Navigate to `/dashboard/appointments`
4. Check the API request/response
5. Look for errors in Console tab

### Check Server Logs
Watch the terminal where `npm run dev` is running for:
- Error messages
- Detailed error logs (JSON format)
- SQL queries (if any)

### Test with cURL
```bash
# List appointments
curl -X GET "http://localhost:3000/api/tenant/appointments?page=1&limit=20" \
  -H "Cookie: your-session-cookie"

# Get single appointment
curl -X GET "http://localhost:3000/api/tenant/appointments/{id}" \
  -H "Cookie: your-session-cookie"
```

---

**Status:** ✅ All fixes applied
**Date:** December 8, 2025
**Version:** 1.0.1
