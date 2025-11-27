# Admin Login Redirect Feature

## Overview
Implemented automatic redirect for admin and super admin users to the admin panel after login, while regular users are redirected to the dashboard.

## Changes Made

### 1. Login Form Component (`components/login/login-form.tsx`)

#### Added Imports
```typescript
import { signIn, useSession } from "next-auth/react"
import { FormEvent, useState, useEffect } from "react"
```

#### Added Session Hook
```typescript
const { data: session, status } = useSession()
```

#### Added Auto-Redirect Effect
- Checks if user is already authenticated
- Redirects based on user role:
  - **ADMIN or SUPER_ADMIN** → `/admin`
  - **USER** → `/dashboard`

```typescript
useEffect(() => {
  if (status === "authenticated" && session?.user) {
    const userRole = (session.user as any).role
    if (userRole === "ADMIN" || userRole === "SUPER_ADMIN") {
      router.push("/admin")
    } else {
      router.push("/dashboard")
    }
  }
}, [status, session, router])
```

#### Updated Login Handler
- After successful login, fetches fresh session data
- Redirects based on user role:
  - **ADMIN or SUPER_ADMIN** → `/admin`
  - **USER** → `/dashboard`

```typescript
setTimeout(async () => {
  const response = await fetch("/api/auth/session")
  const sessionData = await response.json()
  
  const userRole = sessionData?.user?.role
  if (userRole === "ADMIN" || userRole === "SUPER_ADMIN") {
    router.push("/admin")
  } else {
    router.push("/dashboard")
  }
}, 500)
```

### 2. NextAuth Configuration (`app/api/auth/[...nextauth]/route.ts`)

#### Added Redirect Callback
```typescript
async redirect({ url, baseUrl }) {
  // Handle various redirect scenarios
  if (url === baseUrl || url === `${baseUrl}/` || url.startsWith(`${baseUrl}/api/auth/callback`)) {
    return url
  }
  
  if (url.startsWith("/")) {
    return `${baseUrl}${url}`
  }
  
  if (new URL(url).origin === baseUrl) {
    return url
  }
  
  return baseUrl
}
```

## User Flow

### Regular User (USER role)
1. User enters email and password
2. Clicks "Login"
3. Authentication succeeds
4. Toast message: "Login successful! Redirecting..."
5. **Redirected to `/dashboard`**

### Admin User (ADMIN or SUPER_ADMIN role)
1. Admin enters email and password
2. Clicks "Login"
3. Authentication succeeds
4. Toast message: "Login successful! Redirecting..."
5. **Redirected to `/admin`**

### Already Logged In User
1. User navigates to `/login`
2. `useEffect` detects authenticated session
3. Automatically redirects based on role:
   - Admin → `/admin`
   - User → `/dashboard`

## Benefits

### ✅ Role-Based Routing
- Admins go directly to admin panel
- Users go to their dashboard
- No manual navigation needed

### ✅ Better User Experience
- Automatic redirect based on permissions
- Clear feedback with toast messages
- No confusion about where to go after login

### ✅ Security
- Admins can quickly access admin features
- Users can't accidentally see admin routes
- Clear separation of concerns

### ✅ Prevents Double Login
- If already logged in and visit `/login`
- Automatically redirects to appropriate page
- No need to login again

## Testing

### Test Admin Login
1. Create a user with ADMIN or SUPER_ADMIN role
2. Navigate to `/login`
3. Enter credentials
4. Should redirect to `/admin`

### Test Regular User Login
1. Create a user with USER role
2. Navigate to `/login`
3. Enter credentials
4. Should redirect to `/dashboard`

### Test Already Logged In
1. Login as any user
2. Navigate to `/login` again
3. Should automatically redirect based on role

## User Roles

### USER
- Default role for new users
- Redirects to `/dashboard`
- Access to tenant features
- Cannot access admin panel

### ADMIN
- Administrative privileges
- Redirects to `/admin`
- Can manage tenants, users, subscriptions
- Full admin panel access

### SUPER_ADMIN
- Highest level privileges
- Redirects to `/admin`
- Can delete users and tenants
- All ADMIN capabilities plus more

## Database Schema

The user role is stored in the `User` model:
```prisma
model User {
  role UserRole @default(USER)
  // ... other fields
}

enum UserRole {
  USER
  ADMIN
  SUPER_ADMIN
}
```

## Session Data

The session object includes the user role:
```typescript
session.user.id    // User ID
session.user.email // User email
session.user.name  // User name
session.user.role  // USER | ADMIN | SUPER_ADMIN
```

## Future Enhancements

- [ ] Remember last visited page (deep linking)
- [ ] Add redirect parameter in URL (?redirect=/admin/users)
- [ ] Show different login pages for admin vs users
- [ ] Add "Login as Admin" checkbox on login form
- [ ] Two-factor authentication for admin users
- [ ] Session timeout warnings
- [ ] Login history tracking
- [ ] Failed login attempt tracking

## Related Files
- `app/api/auth/[...nextauth]/route.ts` - NextAuth configuration
- `components/login/login-form.tsx` - Login form component
- `app/admin/layout.tsx` - Admin layout with access control
- `lib/tenant-context.ts` - Admin access check utilities
