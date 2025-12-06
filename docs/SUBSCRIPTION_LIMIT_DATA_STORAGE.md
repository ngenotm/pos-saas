# Subscription Limit Data Storage

## Overview
Subscription plan limits are stored and managed across multiple layers of the application:

## 1. Database Schema (Source of Truth)
**File**: `prisma/schema.prisma`

The `Tenant` model in the main database stores default limits:

```prisma
model Tenant {
  // ... other fields
  
  // Subscription & Status
  plan            PlanType     @default(STARTER)
  
  // Metadata - Default Limits
  maxUsers        Int          @default(5)
  maxStores       Int          @default(1)
  maxProducts     Int          @default(100)
  
  // ... other fields
}
```

**Plan Types** (Enum):
```prisma
enum PlanType {
  STARTER
  PROFESSIONAL
  ENTERPRISE
}
```

### Key Points:
- The database stores the **subscription plan type** (`STARTER`, `PROFESSIONAL`, `ENTERPRISE`)
- Database also has **default limit columns** (`maxUsers`, `maxStores`, `maxProducts`)
- These columns can be customized per tenant (not typically used)

---

## 2. Centralized Configuration (Application Logic)
**File**: `lib/plan-limits.ts`

This is the **single source of truth** for plan-based limits in the application code:

```typescript
export const PLAN_LIMITS = {
  STARTER: {
    maxUsers: 2,
    maxStores: 1,
    maxProducts: 50,
  },
  PROFESSIONAL: {
    maxUsers: 10,
    maxStores: 5,
    maxProducts: 100,
  },
  ENTERPRISE: {
    maxUsers: 25,
    maxStores: 10,
    maxProducts: 2000,
  },
}
```

### Helper Functions:
```typescript
// Check if tenant can add more resources
canAddUser(plan: string, currentUsers: number): PlanLimitCheck
canAddStore(plan: string, currentStores: number): PlanLimitCheck
canAddProduct(plan: string, currentProducts: number): PlanLimitCheck
```

### Usage:
- **Backend API**: Imports from `lib/plan-limits.ts` to enforce limits
- **Frontend Pages**: Imports `PLAN_LIMITS` to display limits and disable UI elements

---

## 3. Frontend State Management

Each dashboard page (`stores`, `employees`, `products`) maintains local state:

```typescript
const [tenantPlan, setTenantPlan] = useState<string>("STARTER")
const [planLimits, setPlanLimits] = useState({ 
  maxStores: 1, 
  maxUsers: 2, 
  maxProducts: 50 
})
```

### Data Flow:
1. **Fetch tenant plan** from API: `/api/tenant/current`
2. **Import PLAN_LIMITS** from `lib/plan-limits.ts`
3. **Set limits** based on tenant's plan:
   ```typescript
   const limits = PLAN_LIMITS[tenant.plan as keyof typeof PLAN_LIMITS] || PLAN_LIMITS.STARTER
   setPlanLimits(limits)
   ```

---

## 4. API Endpoints (Enforcement Layer)

### Store Limits
**File**: `app/api/tenant/stores/route.ts`
- Fetches tenant plan from main database
- Counts existing stores
- Calls `canAddStore()` before allowing creation
- Returns 403 if limit exceeded

### User Limits
**File**: `app/api/tenant/employees/[id]/enable-login/route.ts`
- Fetches tenant plan from main database
- Counts employees with `userId IS NOT NULL`
- Calls `canAddUser()` before creating user account
- Returns 403 if limit exceeded

### Product Limits
**File**: `app/api/tenant/products/route.ts`
- Fetches tenant plan from main database
- Counts existing products
- Calls `canAddProduct()` before allowing creation
- Returns 403 if limit exceeded

---

## Current Implementation Status

### ✅ Centralized Configuration
All three dashboard pages now import from `lib/plan-limits.ts`:

```typescript
import { PLAN_LIMITS } from "@/lib/plan-limits"

// In fetchTenant():
const limits = PLAN_LIMITS[tenant.plan as keyof typeof PLAN_LIMITS] || PLAN_LIMITS.STARTER
setPlanLimits(limits)
```

**Files Updated**:
- ✅ `app/dashboard/stores/page.tsx`
- ✅ `app/dashboard/employees/page.tsx`
- ✅ `app/dashboard/products/page.tsx`

### ✅ Single Source of Truth
- **Backend API** → Uses `lib/plan-limits.ts` for validation
- **Frontend UI** → Uses `lib/plan-limits.ts` for display
- **Documentation** → References `lib/plan-limits.ts`

---

## Infinity Display (Unlimited Plans)

For "unlimited" resources, the UI checks for a large number:

```typescript
{planLimits.maxProducts === 999999 ? '∞' : planLimits.maxProducts}
```

### Current Inconsistency:
- **UI expects**: `999999` for unlimited
- **Current PLAN_LIMITS has**: Smaller numbers (10, 2000)

### Recommendation:
Update `lib/plan-limits.ts` to use `999999` for unlimited resources to make the infinity symbol display work:

```typescript
ENTERPRISE: {
  maxUsers: 999999,    // Unlimited (displays as ∞)
  maxStores: 999999,   // Unlimited (displays as ∞)
  maxProducts: 999999, // Unlimited (displays as ∞)
}
```

---

## How Limits Are Enforced

### Backend Flow:
1. **Request comes in** (POST to create resource)
2. **Fetch tenant** with plan from main database
3. **Count existing resources** in tenant database
4. **Check limit** using `canAddResource(plan, count)`
5. **Return 403** if limit exceeded, or **proceed** if allowed

### Frontend Flow:
1. **Page loads**, fetches tenant from `/api/tenant/current`
2. **Get plan** from tenant response
3. **Set limits** from `PLAN_LIMITS` object
4. **Display counter**: "(X / Y resources)"
5. **Show warning banner** when count >= limit
6. **Disable button** when count >= limit

---

## Configuration Files

| File | Purpose | Status |
|------|---------|--------|
| `prisma/schema.prisma` | Database schema with plan enum | ✅ Defined |
| `lib/plan-limits.ts` | Centralized limit configuration | ✅ Centralized |
| `lib/tenant-context.ts` | Returns tenant with plan field | ✅ Fixed |
| `app/api/tenant/stores/route.ts` | Store limit enforcement | ✅ Working |
| `app/api/tenant/employees/[id]/enable-login/route.ts` | User limit enforcement | ✅ Working |
| `app/api/tenant/products/route.ts` | Product limit enforcement | ✅ Working |
| `app/dashboard/stores/page.tsx` | Store UI with limits | ✅ Using PLAN_LIMITS |
| `app/dashboard/employees/page.tsx` | Employee UI with limits | ✅ Using PLAN_LIMITS |
| `app/dashboard/products/page.tsx` | Product UI with limits | ✅ Using PLAN_LIMITS |

---

## Summary

**Where limits are saved:**
1. **Plan Type** → Stored in `tenant.plan` column in database (STARTER/PROFESSIONAL/ENTERPRISE)
2. **Limit Values** → Configured in `lib/plan-limits.ts` (centralized JavaScript object)
3. **Optional Override** → Can be stored in `tenant.maxUsers`, `tenant.maxStores`, `tenant.maxProducts` columns (not typically used)

**Data flow:**
```
Database (plan enum) 
   ↓
lib/plan-limits.ts (limit values)
   ↓
API Routes (enforcement)
   ↓
Frontend Pages (display & UX)
```

**Benefits of current approach:**
- ✅ Single source of truth (`lib/plan-limits.ts`)
- ✅ Easy to update limits without database changes
- ✅ Consistent across all pages
- ✅ Type-safe with TypeScript
- ✅ Backend and frontend use same configuration
