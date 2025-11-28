# Admin Users Page

## Overview
Created a comprehensive user management page for the admin panel with search, filtering, table display, and pagination.

## Files Created

### 1. API Route: `app/api/admin/users/route.ts`
**GET Endpoint** - List users with pagination and filters
- **Authentication**: Requires admin role (ADMIN or SUPER_ADMIN)
- **Parameters**:
  - `page` (default: 1)
  - `limit` (default: 10)
  - `search` - Search by name or email
  - `role` - Filter by role (USER, ADMIN, SUPER_ADMIN)
  - `isActive` - Filter by active status (true/false)
- **Response**: Returns users with tenant ownership and membership details

**PUT Endpoint** - Update user (admin only)
- Update user role and active status
- Requires admin authentication

**DELETE Endpoint** - Delete user (super admin only)
- Requires SUPER_ADMIN role
- Cannot delete your own account
- Cascading deletes handled by Prisma

### 2. Admin Page: `app/admin/users/page.tsx`
**Features**:
- ✅ **Stats Cards**: Display total, active, admins, and unverified users
- ✅ **Search**: Search by name or email
- ✅ **Filters**: Filter by role and active status
- ✅ **Comprehensive Table**: Shows all user details:
  - Name and email
  - Role badge with color coding (User/Admin/Super Admin)
  - Status badge (Active/Inactive/Unverified)
  - Tenant ownership information
  - Tenant memberships with roles
  - Created date
  - Last updated date
- ✅ **Pagination**: Navigate through pages with previous/next buttons
- ✅ **Loading States**: Shows spinner while fetching data
- ✅ **Empty States**: Shows message when no users found
- ✅ **Responsive Design**: Works on mobile and desktop

## Visual Features

### Role Badges
- **USER**: Gray background
- **ADMIN**: Blue background
- **SUPER_ADMIN**: Purple background

### Status Badges
- **Active** (✓): Green with checkmark icon
- **Inactive** (✗): Red with X icon
- **Unverified**: Yellow (email not verified)

### Stats Cards
- Total users count
- Active users (green)
- Admins (blue) - includes both ADMIN and SUPER_ADMIN
- Unverified users (yellow) - users without email verification

## Data Displayed

### User Information
- **Name & Email**: User's full name and email address
- **Role**: USER, ADMIN, or SUPER_ADMIN
- **Status**: 
  - Active/Inactive status
  - Email verification status
- **Tenant Owner**: 
  - Shows tenants where user is the owner
  - Displays tenant name and status
- **Memberships**:
  - Number of tenants user is a member of
  - Lists up to 2 tenants with role
  - Shows "+X more" if more than 2 memberships
- **Dates**:
  - Created date
  - Last updated date

## Access
- **URL**: `/admin/users`
- **Navigation**: Link exists in admin sidebar
- **Auth**: Requires ADMIN or SUPER_ADMIN role

## Usage

1. Navigate to Admin Panel
2. Click "Users" in the sidebar
3. View all users with stats at the top
4. Use search bar to find specific users
5. Filter by role or status
6. Navigate through pages using pagination controls
7. View detailed information for each user

## API Examples

### Get all active users
```
GET /api/admin/users?isActive=true&page=1&limit=10
```

### Search for a user
```
GET /api/admin/users?search=john@example.com&page=1
```

### Filter by role
```
GET /api/admin/users?role=ADMIN&page=1
```

### Combined filters
```
GET /api/admin/users?role=USER&isActive=true&search=john&page=1
```

## Database Schema
Uses the `User` model from `schema.prisma`:
- **Fields**: id, email, name, role, isActive, emailVerified, createdAt, updatedAt
- **Relations**: 
  - createdTenants (Tenant[]) - Tenants where user is owner
  - tenantMembers (TenantMember[]) - Tenant memberships
  - accounts (Account[])
  - sessions (Session[])
- **Indexes**: email (unique)

## Search Capabilities
The search feature looks for matches in:
- User name (case-insensitive)
- User email (case-insensitive)

## Key Features

### 1. **Tenant Ownership**
Shows which tenants each user owns:
- Tenant name
- Tenant status badge
- Multiple tenants listed if user owns more than one

### 2. **Membership Tracking**
Displays tenant memberships:
- Total count of memberships
- Shows first 2 memberships with tenant name and role
- "+X more" indicator for additional memberships
- Helps admins understand user access across platform

### 3. **Status Indicators**
Three-state status system:
- **Active** (green): Account active and email verified
- **Inactive** (red): Account deactivated
- **Unverified** (yellow): Active but email not verified

### 4. **Quick Stats**
At-a-glance view of:
- Total user count
- Active users
- Admin users (ADMIN + SUPER_ADMIN)
- Unverified users (email verification pending)

### 5. **Flexible Filtering**
Combine multiple filters:
- Search by name/email
- Filter by role (USER/ADMIN/SUPER_ADMIN)
- Filter by status (Active/Inactive)
- All filters work together

## User Roles

### USER
- Standard user role
- Can be member of tenants
- Can own tenants
- Cannot access admin panel

### ADMIN
- Administrative privileges
- Can access admin panel
- Can view and manage tenants/users
- Cannot delete users

### SUPER_ADMIN
- Highest level privileges
- Full admin panel access
- Can delete users
- Can perform all admin actions

## Future Enhancements
- [ ] User details modal/page
- [ ] Edit user inline (change role/status)
- [ ] Activate/deactivate users
- [ ] Delete user (with confirmation)
- [ ] Resend verification email
- [ ] View user activity logs
- [ ] Export users to CSV
- [ ] Bulk actions (activate, deactivate, change roles)
- [ ] User impersonation (for support)
- [ ] Password reset (admin-initiated)
- [ ] View user sessions
- [ ] User analytics (login history, activity)

## Security
- ✅ Admin role required (ADMIN or SUPER_ADMIN)
- ✅ Session validation
- ✅ 401 Unauthorized if not logged in
- ✅ 403 Forbidden if not admin
- ✅ DELETE requires SUPER_ADMIN
- ✅ Cannot delete your own account
- ✅ Search uses case-insensitive matching
- ✅ Proper Prisma filtering to prevent SQL injection
- ✅ Sensitive data (passwords) not included in responses

## Performance
- **Pagination**: Limits database queries to 10 users per page
- **Efficient Queries**: Uses Prisma's `select` and `include` for optimized queries
- **Count Aggregation**: Uses `_count` for efficient counting
- **Indexed Fields**: Searches use indexed email field for fast queries
- **Minimal Data Transfer**: Only fetches required fields

## Data Privacy
- ✅ Passwords excluded from all responses
- ✅ Only admins can view user data
- ✅ Email verification status visible
- ✅ Tenant relationships shown for administrative purposes
- ✅ Audit logging can be added for compliance

## Related Features
- **Tenant Management** (`/admin/tenants`): View tenants owned by users
- **Subscription Management** (`/admin/subscriptions`): View user billing
- **Audit Logs** (future): Track user actions and changes
