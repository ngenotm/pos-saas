# Migration Script Fix - Prisma Reference

## Issue Fixed

The migration script had incorrect Prisma client imports and references.

### Problem
```typescript
// ❌ WRONG - This was causing the error
import { PrismaClient } from '@prisma/client'
const prisma = new PrismaClient()

const tenants = await prisma.tenant.findMany({ ... })
```

**Error**: `Property 'tenant' does not exist on type 'PrismaClient'`

### Root Cause
The script was importing the tenant-specific Prisma client instead of the main database Prisma client. The main database uses a separate client (`@prisma/client-main`) that has access to the `Tenant` model.

### Solution
```typescript
// ✅ CORRECT
// Load environment variables FIRST
import './load-env'

import mainPrisma from '../lib/prisma-main'

const tenants = await mainPrisma.tenant.findMany({ ... })
```

## Changes Made

### 1. Added Environment Variable Loader
```typescript
// Load environment variables FIRST
import './load-env'
```

This ensures `.env.local` is loaded before any Prisma connections are made.

### 2. Changed Import
```typescript
// Before
import { PrismaClient } from '@prisma/client'
const prisma = new PrismaClient()

// After
import mainPrisma from '../lib/prisma-main'
```

### 3. Updated All References
```typescript
// Before
await prisma.tenant.findMany({ ... })
await prisma.$disconnect()

// After
await mainPrisma.tenant.findMany({ ... })
await mainPrisma.$disconnect()
```

## Why This Works

### Main Database Client
The `lib/prisma-main.ts` file:
- Uses `@prisma/client-main` (generated from `prisma/schema.prisma`)
- Has access to main database models: `User`, `Tenant`, `DatabaseServer`, etc.
- Properly configured with environment variables

### Tenant Database Client
The regular `@prisma/client` (imported from `@prisma/client-tenant`):
- Generated from `prisma/schema-tenant.prisma`
- Has access to tenant models: `Store`, `Product`, `Order`, `Bill`, etc.
- Used for tenant-specific operations

## Verification

### Check Compilation
```bash
npx tsc --noEmit scripts/migrate-bill-purchase-order.ts
```

Expected: No errors ✅

### Check Import Resolution
```typescript
// lib/prisma-main.ts exports
export default mainPrisma  // MainPrismaClient instance

// Has these models:
mainPrisma.user
mainPrisma.tenant         // ✅ Available
mainPrisma.databaseServer
mainPrisma.subscription
// etc.
```

## Running the Migration

Now the script can be run successfully:

```bash
npx tsx scripts/migrate-bill-purchase-order.ts
```

Expected output:
```
🚀 Starting Bill & Purchase Order Migration
============================================

📊 Found X active tenant(s)

📦 Migrating tenant: ...
  ✅ Enum types created
  ✅ Invoice item tax table created
  ...
```

## Related Files

- `scripts/migrate-bill-purchase-order.ts` - The migration script (FIXED)
- `lib/prisma-main.ts` - Main database Prisma client
- `scripts/load-env.ts` - Environment variable loader
- `prisma/schema.prisma` - Main database schema (has Tenant model)
- `prisma/schema-tenant.prisma` - Tenant database schema (has Bill, PO models)

## Pattern for Other Scripts

When creating scripts that access the main database:

```typescript
// ✅ Correct pattern
import './load-env'
import mainPrisma from '../lib/prisma-main'

// Access main database models
const tenants = await mainPrisma.tenant.findMany()
const users = await mainPrisma.user.findMany()
```

When creating scripts that access tenant databases:

```typescript
// ✅ Correct pattern
import './load-env'
import { TenantDatabaseManager } from '../lib/tenant-database-manager'

// Get tenant-specific client
const tenantClient = TenantDatabaseManager.getTenantClient(
  tenantDatabaseUrl,
  tenantId
)

// Access tenant database models
const products = await tenantClient.product.findMany()
const bills = await tenantClient.bill.findMany()
```

## Status

✅ **Fixed**: Migration script now uses correct Prisma client
✅ **Tested**: No TypeScript compilation errors
✅ **Ready**: Script ready to run

---

**Fixed**: December 7, 2025
**Issue**: Incorrect Prisma client import
**Solution**: Use `mainPrisma` from `lib/prisma-main`
