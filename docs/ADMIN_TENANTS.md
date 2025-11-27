# Admin Tenants Page

## Overview
Created a comprehensive tenant management page for the admin panel with search, filtering, table display, and pagination.

## Files Modified/Created

### 1. API Route: `app/api/admin/tenants/route.ts` (Enhanced)
**GET Endpoint** - List tenants with pagination and filters
- **Authentication**: Requires admin role (ADMIN or SUPER_ADMIN)
- **Parameters**:
  - `page` (default: 1)
  - `limit` (default: 10)
  - `search` - Search by tenant name, slug, owner name, or owner email
  - `status` - Filter by status (TRIAL, ACTIVE, SUSPENDED, CANCELLED, EXPIRED)
  - `plan` - Filter by plan (STARTER, PROFESSIONAL, ENTERPRISE)
- **Response**: Returns tenants with owner, database server, and count details

**Enhancements Added**:
- ✅ Pagination support
- ✅ Search functionality (tenant name, slug, owner name/email)
- ✅ Status filtering
- ✅ Plan filtering
- ✅ Database server information included
- ✅ Member and subscription counts

### 2. Admin Page: `app/admin/tenants/page.tsx` (New)
**Features**:
- ✅ **Stats Cards**: Display total, active, trial, and suspended tenants
- ✅ **Search**: Search by tenant name, slug, or owner details
- ✅ **Filters**: Filter by status and plan type
- ✅ **Comprehensive Table**: Shows all tenant details:
  - Tenant name and slug
  - Owner name and email
  - Plan badge with color coding (Blue/Purple/Amber)
  - Status badge with color coding (Trial/Active/Suspended/etc.)
  - Member count with icon
  - Database server information (identifier and host)
  - Limits (maxUsers, maxStores, maxProducts)
  - Created date
- ✅ **Pagination**: Navigate through pages with previous/next buttons
- ✅ **Loading States**: Shows spinner while fetching data
- ✅ **Empty States**: Shows message when no tenants found
- ✅ **Responsive Design**: Works on mobile and desktop

## Visual Features

### Status Badges
- **TRIAL**: Blue background with border
- **ACTIVE**: Green background with border
- **SUSPENDED**: Red background with border
- **CANCELLED**: Gray background with border
- **EXPIRED**: Orange background with border

### Plan Badges
- **STARTER**: Blue background
- **PROFESSIONAL**: Purple background
- **ENTERPRISE**: Amber background

### Stats Cards
- Total tenants count
- Active tenants (green)
- Trial tenants (blue)
- Suspended tenants (red)

## Data Displayed

### Tenant Information
- **Name & Slug**: Organization name and unique identifier
- **Owner**: Name and email of the tenant owner
- **Plan**: Current subscription plan
- **Status**: Account status
- **Members**: Number of users in the tenant
- **Database Server**: 
  - Server identifier (e.g., "pg-starter-local")
  - Host address
- **Limits**:
  - Maximum users allowed
  - Maximum stores allowed
  - Maximum products allowed
- **Created Date**: When the tenant was created

## Access
- **URL**: `/admin/tenants`
- **Navigation**: Link exists in admin sidebar
- **Auth**: Requires ADMIN or SUPER_ADMIN role

## Usage

1. Navigate to Admin Panel
2. Click "Tenants" in the sidebar
3. View all tenants with stats at the top
4. Use search bar to find specific tenants
5. Filter by status or plan type
6. Navigate through pages using pagination controls
7. View detailed information for each tenant

## API Examples

### Get all active tenants
```
GET /api/admin/tenants?status=ACTIVE&page=1&limit=10
```

### Search for a tenant
```
GET /api/admin/tenants?search=acme&page=1
```

### Filter by plan
```
GET /api/admin/tenants?plan=PROFESSIONAL&page=1
```

### Combined filters
```
GET /api/admin/tenants?status=ACTIVE&plan=ENTERPRISE&search=john&page=1
```

## Database Schema
Uses the `Tenant` model from `schema.prisma`:
- **Fields**: id, name, slug, plan, status, databaseName, maxUsers, maxStores, maxProducts
- **Relations**: 
  - owner (User)
  - databaseServer (DatabaseServer)
  - members (TenantMember[])
  - subscriptions (Subscription[])
- **Indexes**: slug, ownerId, status, databaseServerId

## Search Capabilities
The search feature looks for matches in:
- Tenant name (case-insensitive)
- Tenant slug (case-insensitive)
- Owner email (case-insensitive)
- Owner name (case-insensitive)

## Key Features

### 1. **Multi-Server Support**
Shows which database server each tenant is hosted on, including:
- Server identifier
- Host address
- Helps admins understand tenant distribution across database servers

### 2. **Resource Limits**
Displays configured limits for each tenant:
- Maximum users
- Maximum stores
- Maximum products
- Helps admins verify plan constraints

### 3. **Quick Stats**
At-a-glance view of:
- Total tenant count
- Active tenants
- Trial accounts
- Suspended accounts

### 4. **Flexible Filtering**
Combine multiple filters:
- Search by name/slug/owner
- Filter by status
- Filter by plan
- All filters work together

## Future Enhancements
- [ ] Tenant details modal/page
- [ ] Edit tenant limits inline
- [ ] Change tenant plan/status
- [ ] Suspend/activate tenants
- [ ] Delete tenant (super admin only)
- [ ] Export tenants to CSV
- [ ] Bulk actions
- [ ] Tenant analytics (usage stats)
- [ ] Database migration between servers
- [ ] Impersonate tenant (for support)

## Security
- ✅ Admin role required (ADMIN or SUPER_ADMIN)
- ✅ Session validation
- ✅ 401 Unauthorized if not logged in
- ✅ 403 Forbidden if not admin
- ✅ Search uses case-insensitive matching
- ✅ Proper Prisma filtering to prevent SQL injection

## Performance
- **Pagination**: Limits database queries to 10 tenants per page
- **Efficient Queries**: Uses Prisma's `include` to fetch related data in single query
- **Count Aggregation**: Uses `_count` for efficient member/subscription counting
- **Indexed Fields**: Searches use indexed fields (slug, email) for fast queries
