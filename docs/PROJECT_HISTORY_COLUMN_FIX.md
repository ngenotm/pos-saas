# Project History Column Structure Fix

## Issue
Error when fetching project history:
```
The column `(not available)` does not exist in the current database.
```

## Root Cause
Mismatch between database column names in `tenant-database-manager.ts` and the Prisma schema.

### Prisma Schema (Correct)
```prisma
model ProjectHistory {
  id          String    @id @default(cuid())
  projectId   String
  employeeId  String?
  
  action      String
  field       String?
  oldValue    String?   @db.Text
  newValue    String?   @db.Text
  reason      String?   @db.Text
  
  createdAt   DateTime  @default(now())
  
  @@map("project_history")
}
```

Database columns (snake_case):
- `project_id`
- `employee_id`
- `action`
- `field`
- `old_value`
- `new_value`
- `reason`
- `created_at`

### Previous tenant-database-manager.ts (Incorrect)
Was creating table with:
- `projectId` ❌ (should be `project_id`)
- `employeeId` ❌ (should be `employee_id`)
- `previousValue` ❌ (should be `old_value`)
- `newValue` ❌ (should be `new_value`)
- Missing `field` column ❌
- Missing `reason` column ❌

## Solution Applied

### 1. Fixed tenant-database-manager.ts
Updated the CREATE TABLE statement to match Prisma schema:

**Before:**
```typescript
CREATE TABLE IF NOT EXISTS project_history (
  id TEXT PRIMARY KEY,
  "projectId" TEXT NOT NULL,
  "employeeId" TEXT,
  action TEXT NOT NULL,
  "previousValue" TEXT,
  "newValue" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  // ...
)
```

**After:**
```typescript
CREATE TABLE IF NOT EXISTS project_history (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  employee_id TEXT,
  action TEXT NOT NULL,
  field TEXT,
  old_value TEXT,
  new_value TEXT,
  reason TEXT,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  // ...
)
```

### 2. Fixed Index Names
Updated indexes to use snake_case:
- `idx_project_history_project_id`
- `idx_project_history_employee_id`
- `idx_project_history_created_at`

### 3. Updated Column Comments
Added comments for all columns including `field` and `reason`.

### 4. Regenerated Prisma Client
```bash
Remove-Item -Path "node_modules\.prisma\client-tenant" -Recurse -Force
npx prisma generate --schema=./prisma/schema-tenant.prisma
```

### 5. Restarted Development Server
```bash
.\restart-dev.bat
```

## Files Modified

1. **lib/tenant-database-manager.ts**
   - Fixed CREATE TABLE statement (lines ~2212-2224)
   - Fixed indexes (lines ~2226-2234)
   - Fixed comments (lines ~2236-2256)

## Verification

The migration script (`migrate-project-history.ts`) already had the correct column structure, so all 7 tenants that were migrated have the correct columns:
- Store 24 ✅
- Store 25 ✅
- Store 26 ✅
- Store 29 ✅
- Store 30 ✅
- Store33@a.com ✅
- Store 65 ✅

## Notes

- **New tenants**: Will now get the correct structure from `tenant-database-manager.ts`
- **Existing tenants**: Already have correct structure from migration script
- **The fix**: Ensures consistency between both paths (new tenant provisioning vs migration)

## Testing

After the fix:
1. Navigate to any project detail page
2. Click on the "History" tab
3. Should see project change history without errors
4. Changes to status, priority, or archive state should be logged automatically

## Related Files

- `prisma/schema-tenant.prisma` - ProjectHistory model definition
- `scripts/migrate-project-history.ts` - Migration script (already correct)
- `lib/tenant-database-manager.ts` - Fixed in this update
- `app/api/tenant/projects/[id]/route.ts` - PATCH endpoint with history logging
- `app/api/tenant/projects/[id]/history/route.ts` - GET endpoint for fetching history
- `app/dashboard/projects/[id]/page.tsx` - UI displaying history timeline
