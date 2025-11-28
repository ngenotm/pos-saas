# Fix: Foreign Key Constraint Error (tenants_databaseServerId_fkey)

## Problem
When trying to sign up, you get this error:
```
Foreign key constraint violated on the constraint: `tenants_databaseServerId_fkey`
```

## Root Cause
The `verify-otp` endpoint tries to create a tenant with a `databaseServerId`, but there are no database server records in the `database_servers` table.

## Solution

You need to seed the database servers first. Run this command:

```powershell
npx tsx scripts/seed-database-servers.ts
```

This will create three database server records:
- `pg-starter-local` - For STARTER plan
- `pg-professional-local` - For PROFESSIONAL plan
- `pg-enterprise-local` - For ENTERPRISE plan

All three are configured to use your local PostgreSQL server (`localhost:5432` with `saas`/`pelang1` credentials).

## What Changed

### 1. `lib/database-servers.ts`
- Added `dbId` field to `DatabaseServerConfig` type (the actual database ID)
- Updated `getDatabaseServerForPlan()` to return both `id` (identifier) and `dbId` (database ID)
- Removed hardcoded `DATABASE_SERVERS` fallback - now fully database-driven
- Updated all functions to fetch from database instead of hardcoded config

### 2. `app/api/auth/verify-otp/route.ts`
- Changed from `databaseServerId: dbServer.id` to `databaseServerId: dbServer.dbId`
- Uses the actual database ID (cuid string) instead of identifier string

### 3. `scripts/seed-database-servers.ts`
- Uncommented PROFESSIONAL and ENTERPRISE server creation
- All three servers now point to same local database for development

## Verification

After running the seed script, you should see:
```
✅ Created/Updated Starter Server: pg-starter-local
✅ Created/Updated Professional Server: pg-professional-local
✅ Created/Updated Enterprise Server: pg-enterprise-local

📊 Database Servers Summary:
...
```

Then try the signup flow again - it should work!

## Database Structure

The `database_servers` table has:
- `id` (String/CUID) - The primary key referenced by `tenants.databaseServerId`
- `identifier` (String) - Human-readable identifier like "pg-starter-local"
- `allowedPlans` (String[]) - Array of plans that can use this server
- `host`, `port`, `username`, `password` - Connection details
- `currentDatabases`, `maxDatabases` - Usage tracking

## Production Notes

For production, you should:
1. Create separate PostgreSQL instances for each plan tier
2. Update the seed script with production credentials
3. Use environment variables for sensitive data
4. Consider using Redis for OTP storage instead of in-memory Map
