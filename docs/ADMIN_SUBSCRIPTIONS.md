# Admin Subscriptions Page

## Overview
Created a comprehensive subscription management page for the admin panel with search, filtering, table display, and pagination.

## Files Created

### 1. API Route: `app/api/admin/subscriptions/route.ts`
**GET Endpoint** - List subscriptions with pagination and filters
- **Authentication**: Requires admin role (ADMIN or SUPER_ADMIN)
- **Parameters**:
  - `page` (default: 1)
  - `limit` (default: 10)
  - `search` - Search by tenant name, slug, or Stripe ID
  - `status` - Filter by status (ACTIVE, CANCELLED, PAST_DUE, EXPIRED)
  - `plan` - Filter by plan (STARTER, PROFESSIONAL, ENTERPRISE)
- **Response**: Returns subscriptions with tenant and owner details

**PUT Endpoint** - Update subscription (admin only)
- Update subscription status, plan, amount, or end date
- Requires admin authentication

### 2. Admin Page: `app/admin/subscriptions/page.tsx`
**Features**:
- ✅ **Stats Cards**: Display total, active, past due, and cancelled subscriptions
- ✅ **Search**: Search by tenant name, slug, or Stripe subscription ID
- ✅ **Filters**: Filter by status and plan type
- ✅ **Table Display**: Shows all subscription details:
  - Tenant name and slug
  - Owner name and email
  - Plan badge with color coding
  - Status badge
  - Amount with currency formatting
  - Billing cycle
  - Start date
  - Next billing date
- ✅ **Pagination**: Navigate through pages with previous/next buttons
- ✅ **Loading States**: Shows spinner while fetching data
- ✅ **Empty States**: Shows message when no subscriptions found
- ✅ **Responsive Design**: Works on mobile and desktop

## Visual Features

### Status Badges
- **ACTIVE**: Default (blue/primary)
- **CANCELLED**: Secondary (gray)
- **PAST_DUE**: Destructive (red)
- **EXPIRED**: Outline

### Plan Badges
- **STARTER**: Blue background
- **PROFESSIONAL**: Purple background
- **ENTERPRISE**: Amber background

### Stats Cards
- Total subscriptions count
- Active subscriptions (green)
- Past due subscriptions (red)
- Cancelled subscriptions (gray)

## Access
- **URL**: `/admin/subscriptions`
- **Navigation**: Link already exists in admin sidebar
- **Auth**: Requires ADMIN or SUPER_ADMIN role

## Usage

1. Navigate to Admin Panel
2. Click "Subscriptions" in the sidebar
3. View all subscriptions with stats at the top
4. Use search bar to find specific tenants
5. Filter by status or plan type
6. Navigate through pages using pagination controls

## API Examples

### Get all active subscriptions
```
GET /api/admin/subscriptions?status=ACTIVE&page=1&limit=10
```

### Search for a tenant
```
GET /api/admin/subscriptions?search=acme&page=1
```

### Filter by plan
```
GET /api/admin/subscriptions?plan=PROFESSIONAL&page=1
```

## Database Schema
Uses the `Subscription` model from `schema.prisma`:
- Fields: id, tenantId, plan, status, amount, currency, billingCycle
- Relations: tenant (with owner details)
- Indexes: tenantId, status

## Future Enhancements
- [ ] Export subscriptions to CSV
- [ ] Bulk actions (cancel multiple, change plans)
- [ ] Subscription details modal
- [ ] Revenue analytics charts
- [ ] Email notifications for expiring subscriptions
- [ ] Integration with payment provider webhooks
