# Employee Number Limit Implementation

## Overview
Employee limits are enforced based on subscription plans to control how many employee records tenants can create in their system. This is **separate from user login limits**.

## Key Distinction

### Employees vs Users with Login
- **Employees** = All employee records in the system (limited by plan)
- **Users with Login** = Employees who have login access (also limited by plan)

### Two Separate Limits:
1. **`maxEmployees`** - Total number of employee records that can be created
2. **`maxUsers`** - Number of employees who can have login access

## Plan Limits

| Plan          | Max Employees | Max Users with Login |
|---------------|---------------|----------------------|
| STARTER       | 20            | 2                    |
| PROFESSIONAL  | 50            | 10                   |
| ENTERPRISE    | 200           | 25                   |

## Backend Implementation

### 1. Plan Limits Configuration

**File**: `lib/plan-limits.ts`

```typescript
export const PLAN_LIMITS = {
  STARTER: {
    maxUsers: 2,
    maxStores: 1,
    maxProducts: 50,
    maxEmployees: 20,
  },
  PROFESSIONAL: {
    maxUsers: 10,
    maxStores: 5,
    maxProducts: 100,
    maxEmployees: 50,
  },
  ENTERPRISE: {
    maxUsers: 25,
    maxStores: 10,
    maxProducts: 2000,
    maxEmployees: 200,
  },
}

export function canAddEmployee(plan: string, currentEmployees: number): PlanLimitCheck {
  const limits = PLAN_LIMITS[plan as keyof typeof PLAN_LIMITS]
  
  if (!limits) {
    return {
      allowed: false,
      limit: 0,
      current: currentEmployees,
      message: "Invalid plan",
    }
  }

  const allowed = currentEmployees < limits.maxEmployees

  return {
    allowed,
    limit: limits.maxEmployees,
    current: currentEmployees,
    message: allowed
      ? undefined
      : `Your ${plan} plan allows a maximum of ${limits.maxEmployees} employees. Please upgrade to add more employees.`,
  }
}
```

### 2. API Endpoint: `/api/tenant/employees` (POST)

**File**: `app/api/tenant/employees/route.ts`

**Imports**:
```typescript
import { canAddUser, canAddEmployee } from '@/lib/plan-limits'
```

**Logic** (before creating employee):
```typescript
// Check employee limit based on subscription plan
const tenant = await mainPrisma.tenant.findUnique({
  where: { id: tenantId },
  select: { plan: true },
})

if (!tenant) {
  return NextResponse.json(
    { error: 'Tenant not found' },
    { status: 404 }
  )
}

// Count current employees
const employeeCount = await tenantDb.employee.count()

// Check if adding a new employee would exceed the plan limit
const limitCheck = canAddEmployee(tenant.plan, employeeCount)
if (!limitCheck.allowed) {
  return NextResponse.json(
    { 
      error: limitCheck.message,
      limit: limitCheck.limit,
      current: limitCheck.current
    },
    { status: 403 }
  )
}

// Proceed with employee creation...
```

**Error Response** when limit exceeded:
- **Status**: 403 Forbidden
- **Body**:
  ```json
  {
    "error": "Your STARTER plan allows a maximum of 20 employees. Please upgrade to add more employees.",
    "limit": 20,
    "current": 20
  }
  ```

## Frontend Implementation

### 1. Employees Page UI

**File**: `app/dashboard/employees/page.tsx`

#### State Management
```typescript
const [tenantPlan, setTenantPlan] = useState<string>("STARTER")
const [planLimits, setPlanLimits] = useState({ 
  maxStores: 1, 
  maxUsers: 2, 
  maxProducts: 50, 
  maxEmployees: 10 
})
```

#### Fetch Plan Limits
```typescript
useEffect(() => {
  const fetchTenant = async () => {
    const response = await fetch("/api/tenant/current")
    const tenant = await response.json()
    setTenantPlan(tenant.plan || "STARTER")
    
    const limits = PLAN_LIMITS[tenant.plan as keyof typeof PLAN_LIMITS] || PLAN_LIMITS.STARTER
    setPlanLimits(limits)
  }
  fetchTenant()
}, [])
```

#### Employee Count Display

Shows both employee count and user login count:

```tsx
<p className="text-muted-foreground mt-1">
  {t('employees.subtitle')}
  {pagination.total > 0 && (
    <span className="ml-2">
      ({pagination.total} / {planLimits.maxEmployees === 999999 ? '∞' : planLimits.maxEmployees} employees, 
       {employeesWithLogin} / {planLimits.maxUsers === 999999 ? '∞' : planLimits.maxUsers} with login)
    </span>
  )}
</p>
```

#### Warning Banner - Employee Limit

Displayed when `pagination.total >= planLimits.maxEmployees`:

```tsx
{pagination.total >= planLimits.maxEmployees && (
  <div className="p-4 border rounded-lg bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-800">
    <div className="flex items-center gap-2">
      <IconUserPlus className="h-5 w-5 text-red-600" />
      <div>
        <p className="font-semibold text-red-900 dark:text-red-100">
          Employee Limit Reached
        </p>
        <p className="text-sm text-red-700 dark:text-red-300">
          You've reached the maximum of {planLimits.maxEmployees} employee{planLimits.maxEmployees > 1 ? 's' : ''} for your {tenantPlan} plan.
          {' '}<a href="/dashboard/subscription" className="underline font-medium">Upgrade your plan</a> to add more employees.
        </p>
      </div>
    </div>
  </div>
)}
```

#### Warning Banner - User Login Limit

Displayed when `employeesWithLogin >= planLimits.maxUsers`:

```tsx
{employeesWithLogin >= planLimits.maxUsers && (
  <div className="p-4 border rounded-lg bg-orange-50 dark:bg-orange-950/20 border-orange-200 dark:border-orange-800">
    <div className="flex items-center gap-2">
      <IconKey className="h-5 w-5 text-orange-600" />
      <div>
        <p className="font-semibold text-orange-900 dark:text-orange-100">
          User Login Limit Reached
        </p>
        <p className="text-sm text-orange-700 dark:text-orange-300">
          You've reached the maximum of {planLimits.maxUsers} user login{planLimits.maxUsers > 1 ? 's' : ''} for your {tenantPlan} plan.
          You can still add employees, but cannot enable login for more users.
          {' '}<a href="/dashboard/subscription" className="underline font-medium">Upgrade your plan</a> to enable login for more employees.
        </p>
      </div>
    </div>
  </div>
)}
```

#### Disabled Button

"Add Employee" button is disabled when employee limit is reached:

```tsx
<Button 
  onClick={openCreateDialog}
  disabled={pagination.total >= planLimits.maxEmployees}
>
  <IconPlus className="h-4 w-4 mr-2" />
  Add Employee
</Button>
```

## User Experience Flow

### Scenario 1: Within Both Limits (STARTER Plan)
- Tenant has 10 employees, 1 with login
- Display: "(10 / 20 employees, 1 / 2 with login)"
- "Add Employee" button: **Enabled**
- "Enable Login" action: **Enabled**
- No warning banners shown

### Scenario 2: At Employee Limit (STARTER Plan)
- Tenant has 20 employees, 2 with login
- Display: "(20 / 20 employees, 2 / 2 with login)"
- **Red banner** appears: "Employee Limit Reached"
- "Add Employee" button: **Disabled**
- API returns 403 if attempted
- Cannot create more employee records

### Scenario 3: At User Login Limit Only (STARTER Plan)
- Tenant has 15 employees, 2 with login
- Display: "(15 / 20 employees, 2 / 2 with login)"
- **Orange banner** appears: "User Login Limit Reached"
- "Add Employee" button: **Enabled** (can still add employees)
- "Enable Login" action: **Disabled** (cannot enable more logins)
- Can create employee records but cannot enable login for them

### Scenario 4: At Both Limits (STARTER Plan)
- Tenant has 20 employees, 2 with login
- Display: "(20 / 20 employees, 2 / 2 with login)"
- **Both banners** appear (Red + Orange)
- "Add Employee" button: **Disabled**
- "Enable Login" action: **Disabled**
- Must upgrade to add more employees or enable more logins

### Scenario 5: ENTERPRISE Plan
- Display: "(150 / 200 employees, 20 / 25 with login)"
- Higher limits allow for larger teams
- Same enforcement logic applies

## Color Coding

### Warning Banners:
- **Red Banner** (`bg-red-50`) - Employee limit reached (hard block on adding employees)
- **Orange Banner** (`bg-orange-50`) - User login limit reached (soft block, can still add employees without login)

### Icons:
- **IconUserPlus** - For employee limit warnings
- **IconKey** - For user login limit warnings

## API Error Response

When employee limit is exceeded, the API returns:

**Status**: 403 Forbidden

```json
{
  "error": "Your STARTER plan allows a maximum of 20 employees. Please upgrade to add more employees.",
  "limit": 20,
  "current": 20
}
```

The frontend displays this error using toast notifications:

```typescript
if (!response.ok) {
  const error = await response.json()
  toast.error("Failed to create employee", {
    description: error.error,
  })
}
```

## Testing Checklist

### Backend Tests:
- [ ] STARTER plan allows max 20 employees
- [ ] PROFESSIONAL plan allows max 50 employees
- [ ] ENTERPRISE plan allows max 200 employees
- [ ] API returns 403 when limit exceeded
- [ ] Error message includes plan name and limit
- [ ] Employee count is accurate

### Frontend Tests:
- [ ] Employee count displays correctly (X / Y employees)
- [ ] User login count displays correctly (X / Y with login)
- [ ] Red banner appears when employee limit reached
- [ ] Orange banner appears when user login limit reached
- [ ] "Add Employee" button disabled at employee limit
- [ ] "Add Employee" button enabled when under employee limit
- [ ] Counts update after creating/deleting employee
- [ ] Error toast shows when API returns 403

### Integration Tests:
- [ ] Create employees up to limit
- [ ] Attempt to create employee beyond limit (should fail)
- [ ] Delete employee and verify can create again
- [ ] Enable login for employees up to user limit
- [ ] Attempt to enable login beyond user limit (should fail)

## Related Files

- `lib/plan-limits.ts` - Plan configuration and checking functions
- `app/api/tenant/employees/route.ts` - Employee CRUD with limit enforcement
- `app/api/tenant/employees/[id]/enable-login/route.ts` - User login creation with limit enforcement
- `app/dashboard/employees/page.tsx` - Employees page UI with dual limit display

## Summary

**Employee limits** provide control over the number of employee records that can be created, separate from user login access. This allows for:

1. **Flexible workforce management** - Create employee records for all staff
2. **Controlled access** - Limit login access to specific employees based on plan
3. **Clear upgrade path** - Show users when they need to upgrade for more capacity
4. **Two-tier limits** - Different limits for employees and users with login

**Enforcement points**:
- ✅ Backend API prevents creation beyond employee limit (403 error)
- ✅ Frontend disables "Add Employee" button at limit
- ✅ Visual warnings (red banner) when limit reached
- ✅ Clear messaging about upgrade options
