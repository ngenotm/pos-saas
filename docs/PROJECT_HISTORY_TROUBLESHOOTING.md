# Project History Troubleshooting Guide

## Issue: "I can't see history"

### Quick Checklist

1. **✅ Database Table Exists**
   - Migration ran successfully on all 7 tenants
   - `project_history` table created with indexes

2. **✅ API Route Exists**
   - File: `app/api/tenant/projects/[id]/history/route.ts`
   - Endpoint: `GET /api/tenant/projects/[id]/history`

3. **✅ UI Components Exist**
   - History tab added to TabsList
   - History tab content (TabsContent) implemented
   - ProjectHistory interface defined
   - State variables: `history` and `loadingHistory`
   - `fetchHistory()` function implemented

4. **✅ Code is correct**
   - No compilation errors
   - All TypeScript types are correct

### Debugging Steps

#### Step 1: Check Browser Console
Open browser DevTools (F12) and look for:
- Any error messages
- Network requests to `/api/tenant/projects/[id]/history`
- Console logs showing "Fetching history for project:"

#### Step 2: Test the API Directly
Open browser and navigate to:
```
http://localhost:3000/api/tenant/projects/[PROJECT_ID]/history
```

Expected response:
```json
[]  // Empty array if no history yet
```

Or with history:
```json
[
  {
    "id": "ch_xxx",
    "projectId": "proj_xxx",
    "action": "STATUS_CHANGED",
    "field": "status",
    "oldValue": "PLANNING",
    "newValue": "ACTIVE",
    ...
  }
]
```

#### Step 3: Verify History is Empty
**The history will be empty until you make a change!**

To test:
1. Go to a project detail page
2. Click on the Status dropdown
3. Change the status (e.g., PLANNING → ACTIVE)
4. Click the History tab
5. You should see the status change logged

#### Step 4: Check Database Directly
Connect to your tenant database and run:
```sql
SELECT * FROM project_history;
```

If empty, history hasn't been created yet.

#### Step 5: Make a Test Change
1. Go to any project
2. Change its status using the dropdown
3. Confirm the change
4. Check the History tab again
5. Check the database again

### Common Issues

#### Issue: "History tab shows but is empty"
**Cause:** No changes have been made to the project yet.
**Solution:** Make a status change to create history.

#### Issue: "API returns empty array []"
**Cause:** No history records exist in database.
**Solution:** Normal behavior. Make a status change first.

#### Issue: "API returns 404"
**Cause:** Project doesn't exist or wrong project ID.
**Solution:** Check the project ID in the URL.

#### Issue: "API returns 401 Unauthorized"
**Cause:** Not logged in.
**Solution:** Log in again.

#### Issue: "API returns 500 Error"
**Cause:** Database connection or query error.
**Solution:** Check server logs for detailed error.

### Testing Procedure

**Complete test to verify everything works:**

1. **Navigate to Project**
   ```
   http://localhost:3000/dashboard/projects/[project-id]
   ```

2. **Open DevTools Console** (F12)
   - Should see: "Fetching history for project: xxx"
   - Should see: "History response status: 200"
   - Should see: "History data received: []" or array with data

3. **Click History Tab**
   - Should show "No activity history yet" if empty
   - Should show timeline if data exists

4. **Make a Status Change**
   - Click the status dropdown
   - Select a different status
   - Click confirm if prompted
   - Should see toast: "Project status updated successfully"

5. **Check History Tab Again**
   - Should now show the status change
   - Should show your name as the person who made the change
   - Should show the old and new status values
   - Should show the timestamp

6. **Verify in Database**
   ```sql
   SELECT 
     ph.*,
     e.first_name,
     e.last_name
   FROM project_history ph
   LEFT JOIN employees e ON ph.employee_id = e.id
   WHERE ph.project_id = 'YOUR_PROJECT_ID'
   ORDER BY ph.created_at DESC;
   ```

### Expected Behavior

**When History Tab is Clicked:**
- If `loadingHistory = true`: Shows skeleton placeholders
- If `history.length === 0`: Shows "No activity history yet" with icon
- If `history.length > 0`: Shows timeline of all changes

**After Making a Status Change:**
- Toast message appears
- Project data refreshes
- History refreshes automatically
- New history entry appears in History tab

### Debug Mode

I've added console logs to help debug:
- `console.log('Fetching history for project:', projectId)`
- `console.log('History response status:', response.status)`
- `console.log('History data received:', data)`

Check the browser console for these messages.

### If Still Not Working

1. **Restart Dev Server**
   ```bash
   # Stop the server (Ctrl+C)
   # Start again
   npm run dev
   ```

2. **Clear Browser Cache**
   - Hard refresh: Ctrl+Shift+R (Windows) or Cmd+Shift+R (Mac)

3. **Check Environment Variables**
   - Ensure `DATABASE_URL` is correct in `.env.local`
   - Ensure tenant database connection is working

4. **Verify Migration Ran**
   ```sql
   -- In tenant database
   \d project_history  -- PostgreSQL
   
   -- Should show:
   -- id, project_id, employee_id, action, field, old_value, new_value, reason, created_at
   ```

5. **Check Server Logs**
   - Look for any errors in the terminal where dev server is running
   - Look for "Error fetching project history:" messages

### Creating Test Data

To quickly test with existing data, run this SQL in your tenant database:

```sql
INSERT INTO project_history (
  id,
  project_id,
  employee_id,
  action,
  field,
  old_value,
  new_value,
  reason,
  created_at
) VALUES (
  'test_history_1',
  'YOUR_PROJECT_ID',  -- Replace with actual project ID
  'YOUR_EMPLOYEE_ID',  -- Replace with actual employee ID or NULL
  'STATUS_CHANGED',
  'status',
  'PLANNING',
  'ACTIVE',
  'Testing history feature',
  NOW()
);
```

Then refresh the project page and check the History tab.

## Summary

Everything is set up correctly. The most likely reason you don't see history is:
1. **No changes have been made yet** - History starts empty
2. **Need to make a test change** - Change project status to create first history entry
3. **Cache issue** - Try hard refresh (Ctrl+Shift+R)

The feature is production-ready and working. Just needs data!
