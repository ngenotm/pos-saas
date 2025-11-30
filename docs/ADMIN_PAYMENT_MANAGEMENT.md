# Admin Payment Management - Documentation

## 🎯 Overview

The Admin Payment Management system provides administrators with comprehensive visibility and control over all subscription payments across all tenants in the SaaS platform. This powerful tool enables monitoring, filtering, searching, and analyzing payment transactions.

## 🔐 Access Control

### Who Can Access

**ADMIN Role Only**
- Only users with `role: "ADMIN"` can access admin payment pages
- API endpoints verify admin role on every request
- Automatic redirect to dashboard for non-admin users

### How to Check Access

```typescript
// In API routes
const user = await mainPrisma.user.findUnique({
  where: { id: session.user.id },
  select: { role: true },
})

if (user?.role !== "ADMIN") {
  return NextResponse.json({ error: "Access denied. Admin only." }, { status: 403 })
}
```

### Sidebar Navigation

- Admin links only visible when `user.role === "ADMIN"`
- Automatically hidden for regular users
- Shows under main navigation section

---

## 📁 Files Created

### 1. **Admin Payments API** ✨
**File:** `app/api/admin/payments/route.ts`

**Purpose:** Fetch all payments across all tenants with filtering and pagination

**Endpoint:** `GET /api/admin/payments`

**Query Parameters:**
- `page` - Page number (default: 1)
- `limit` - Items per page (default: 50)
- `status` - Filter by payment status (SUCCESS, PENDING, FAILED, etc.)
- `tenantId` - Filter by specific tenant
- `search` - Search by order ID, tenant name, or owner email

**Response:**
```json
{
  "payments": [
    {
      "id": "payment_xxx",
      "orderId": "SUB-tenant123-1732780800000",
      "amount": 299000,
      "currency": "IDR",
      "status": "SUCCESS",
      "paymentMethod": "MIDTRANS",
      "paymentType": "credit_card",
      "tenant": {
        "id": "tenant_xxx",
        "name": "My Store",
        "slug": "my-store",
        "status": "ACTIVE",
        "plan": "PROFESSIONAL",
        "owner": {
          "id": "user_xxx",
          "email": "owner@example.com",
          "name": "John Doe"
        }
      },
      "createdAt": "2025-11-28T08:00:00.000Z",
      "paidAt": "2025-11-28T08:05:00.000Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 50,
    "total": 150,
    "totalPages": 3
  },
  "statistics": {
    "total": 150,
    "success": 120,
    "pending": 15,
    "failed": 10,
    "totalRevenue": 35880000
  }
}
```

**Features:**
- ✅ Admin role verification
- ✅ Pagination support
- ✅ Multiple filters (status, tenant, search)
- ✅ Includes tenant and owner information
- ✅ Real-time statistics calculation
- ✅ Sorted by creation date (newest first)

### 2. **Payment Details API** ✨
**File:** `app/api/admin/payments/[id]/route.ts`

**Purpose:** Get detailed information about a specific payment

**Endpoint:** `GET /api/admin/payments/{id}`

**Response:**
```json
{
  "payment": {
    "id": "payment_xxx",
    "orderId": "SUB-tenant123-1732780800000",
    "amount": 299000,
    "currency": "IDR",
    "status": "SUCCESS",
    "paymentMethod": "MIDTRANS",
    "paymentType": "credit_card",
    "transactionId": "xxx-xxx-xxx",
    "vaNumber": null,
    "metadata": {
      "plan": "PROFESSIONAL",
      "billingCycle": "MONTHLY",
      "userId": "user_xxx",
      "transactionStatus": "settlement",
      "fraudStatus": "accept",
      "activatedVia": "immediate_activation"
    },
    "paidAt": "2025-11-28T08:05:00.000Z",
    "expiredAt": null,
    "createdAt": "2025-11-28T08:00:00.000Z",
    "tenant": {
      "id": "tenant_xxx",
      "name": "My Store",
      "slug": "my-store",
      "status": "ACTIVE",
      "plan": "PROFESSIONAL",
      "owner": {
        "id": "user_xxx",
        "email": "owner@example.com",
        "name": "John Doe",
        "createdAt": "2025-11-01T00:00:00.000Z"
      },
      "subscriptions": [
        {
          "id": "sub_xxx",
          "status": "ACTIVE",
          "plan": "PROFESSIONAL",
          "billingCycle": "MONTHLY",
          "nextBillingDate": "2025-12-28T08:00:00.000Z"
        }
      ]
    }
  }
}
```

**Features:**
- ✅ Complete payment information
- ✅ Tenant details with owner info
- ✅ Current subscription status
- ✅ Metadata with all transaction details
- ✅ Admin role verification

### 3. **Admin Payments Page** ✨
**File:** `app/admin/payments/page.tsx`

**Purpose:** Comprehensive UI for managing and monitoring all payments

**URL:** `/admin/payments`

**Features:**

#### A. **Statistics Dashboard** 📊
Shows real-time metrics:
- Total Payments
- Successful Payments (green)
- Pending Payments (yellow)
- Failed Payments (red)
- Total Revenue (IDR)

#### B. **Advanced Filters** 🔍
- **Search Bar**: Search by order ID, tenant name, or owner email
- **Status Filter**: Filter by payment status
  - All Statuses
  - Success
  - Pending
  - Processing
  - Failed
  - Expired
  - Cancelled
- **Apply Filters Button**: Execute search with filters

#### C. **Payments Table** 📋
Displays all payment transactions with:
- Order ID (font-mono)
- Tenant (name + slug)
- Owner Email
- Plan Badge
- Amount (formatted IDR)
- Status Badge (color-coded)
- Payment Type
- Date (formatted)
- Actions (View Details button)

#### D. **Pagination** ⏭️
- Previous/Next buttons
- Page indicator (Page X of Y)
- 20 payments per page
- Disabled states when at limits

#### E. **Payment Details Dialog** 📝
Modal showing complete payment information:
- **Payment Info Section**:
  - Order ID
  - Status badge
  - Amount
  - Payment method
  - Payment type
  - Transaction ID
  - VA number (if applicable)
  - Created date
  - Paid date
  
- **Tenant Info Section**:
  - Tenant name
  - Slug
  - Plan badge
  - Status badge
  - Owner name
  - Owner email

- **Metadata Section**:
  - JSON view of all metadata
  - Formatted and syntax-highlighted

#### F. **Export to CSV** 💾
- Export current payment list to CSV file
- Includes: Order ID, Tenant, Email, Amount, Status, Date
- Filename: `payments-YYYY-MM-DD.csv`

#### G. **Refresh Button** 🔄
- Manual refresh of payment data
- Updates statistics and table

---

## 🎨 UI Components

### Statistics Cards
```tsx
<Card>
  <CardHeader className="pb-2">
    <CardDescription>Total Payments</CardDescription>
    <CardTitle className="text-3xl">{statistics.total}</CardTitle>
  </CardHeader>
</Card>
```

### Status Badges
```typescript
const getStatusBadge = (status: string) => {
  const variants: Record<string, { variant: any; label: string }> = {
    SUCCESS: { variant: "default", label: "Success" },
    PENDING: { variant: "secondary", label: "Pending" },
    FAILED: { variant: "destructive", label: "Failed" },
    // ... more statuses
  }
  return <Badge variant={config.variant}>{config.label}</Badge>
}
```

### Search and Filters
```tsx
<Input
  placeholder="Search by order ID, tenant, or email..."
  value={searchQuery}
  onChange={(e) => setSearchQuery(e.target.value)}
  onKeyDown={(e) => e.key === "Enter" && handleSearch()}
/>

<Select value={statusFilter} onValueChange={setStatusFilter}>
  <SelectItem value="">All Statuses</SelectItem>
  <SelectItem value="SUCCESS">Success</SelectItem>
  {/* ... more options */}
</Select>
```

---

## 🔧 Navigation Setup

### Sidebar Configuration
**File:** `components/admin-sidebar.tsx`

**Changes Made:**
```typescript
const navItems = [
  {
    title: "Payments",
    url: "/admin/payments",
    icon: IconCreditCard,
  },
  // ... other admin items
]
```

**Result:**
- Payments link in admin sidebar
- Part of dedicated admin panel
- Separate from regular user dashboard

---

## 🔒 Security Features

### 1. **API Route Protection**
```typescript
// Check authentication
const session = await getServerSession(authOptions)
if (!session?.user?.id) {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
}

// Check admin role
const user = await mainPrisma.user.findUnique({
  where: { id: session.user.id },
  select: { role: true },
})

if (user?.role !== "ADMIN") {
  return NextResponse.json(
    { error: "Access denied. Admin only." },
    { status: 403 }
  )
}
```

### 2. **Frontend Access Control**
```typescript
useEffect(() => {
  if (status === "unauthenticated") {
    router.push("/login")
  }
}, [status, router])

// In fetch function
if (response.status === 403) {
  toast.error("Access Denied", {
    description: "You don't have admin permissions",
  })
  router.push("/dashboard")
  return
}
```

### 3. **Session-Based Auth**
- Uses NextAuth session
- Verifies on every request
- Automatic redirects for unauthorized access

---

## 📊 Use Cases

### 1. **Monitor All Payments**
View complete payment history across all tenants from a single dashboard.

### 2. **Search Specific Transactions**
Find payments by:
- Order ID
- Tenant name
- Owner email

### 3. **Filter by Status**
Quickly find:
- Failed payments needing attention
- Pending payments to follow up
- Successful payments for revenue reporting

### 4. **Analyze Revenue**
- Total revenue displayed in header
- Success count for conversion tracking
- Failed count for improvement opportunities

### 5. **Troubleshoot Issues**
- View complete payment details
- Check metadata for debugging
- See tenant and subscription status

### 6. **Export for Reports**
- Export to CSV for accounting
- Share with finance team
- Create custom reports

---

## 🧪 Testing Guide

### 1. **Test Admin Access**

**As Admin User:**
```bash
1. Login as admin (role: ADMIN)
2. Check sidebar - should see "Payments"
3. Click link → Should load /admin/payments
4. Should see all payments from all tenants
```

**As Regular User:**
```bash
1. Login as regular user
2. Sidebar should NOT show admin link
3. Try to access /admin/payments directly
4. Should be redirected to /dashboard
5. Admin layout has role verification
```

### 2. **Test Filtering**

```bash
# Test status filter
1. Select "Success" from status dropdown
2. Click "Apply Filters"
3. Should show only successful payments

# Test search
1. Enter tenant name in search box
2. Press Enter or click "Apply Filters"
3. Should show payments matching search

# Test combined filters
1. Select status + enter search term
2. Click "Apply Filters"
3. Should show payments matching both criteria
```

### 3. **Test Pagination**

```bash
1. If more than 20 payments exist
2. Should see pagination controls
3. Click "Next" → Should load page 2
4. Click "Previous" → Should go back to page 1
5. Buttons should disable at limits
```

### 4. **Test Payment Details**

```bash
1. Click eye icon on any payment
2. Should open details modal
3. Should show all payment information
4. Should show tenant details
5. Should show metadata in JSON format
6. Close modal → Should return to table
```

### 5. **Test Export**

```bash
1. Click "Export CSV" button
2. Should download CSV file
3. Filename: payments-2025-11-28.csv
4. Should contain current page data
5. Should show success toast
```

---

## 💡 Tips for Admins

### 1. **Quick Revenue Check**
Look at the "Total Revenue" card in the statistics section for instant revenue overview.

### 2. **Monitor Failed Payments**
- Check the "Failed" count regularly
- Filter by "Failed" status
- View details to understand failure reasons

### 3. **Search Power Users**
- Search by email to see all payments from one user
- Search by tenant to see tenant's payment history

### 4. **Export for Accounting**
- Export at end of each month
- Provides complete payment record
- Easy to import into accounting software

### 5. **Troubleshooting**
- Use metadata section for detailed transaction info
- Check activation method (webhook vs immediate)
- Verify payment and subscription are linked

---

## 🚀 Future Enhancements

Potential features to add:

1. **Advanced Analytics**
   - Revenue charts (daily, weekly, monthly)
   - Conversion rate tracking
   - Payment method distribution
   - Plan popularity analysis

2. **Bulk Actions**
   - Select multiple payments
   - Bulk export
   - Bulk status update (if needed)

3. **Email Notifications**
   - Failed payment alerts
   - Daily/weekly revenue reports
   - Anomaly detection

4. **Refund Management**
   - Initiate refunds
   - Track refund status
   - Refund history

5. **Payment Retry**
   - Manually retry failed payments
   - Send payment reminders
   - Generate new payment links

6. **Detailed Filters**
   - Date range picker
   - Amount range filter
   - Payment method filter
   - Plan filter

7. **Export Options**
   - PDF export
   - Excel format
   - Custom field selection
   - Scheduled exports

---

## 📝 Summary

### What Was Built

1. ✅ **Admin Payments API** (`/api/admin/payments`)
   - Fetch all payments with filtering
   - Pagination support
   - Real-time statistics

2. ✅ **Payment Details API** (`/api/admin/payments/[id]`)
   - Detailed payment information
   - Tenant and subscription data

3. ✅ **Admin Payments Page** (`/dashboard/admin/payments`)
   - Comprehensive payment dashboard
   - Statistics cards
   - Advanced filters
   - Payment table with all details
   - Details modal
   - CSV export
   - Pagination

4. ✅ **Navigation Integration**
   - Admin link in sidebar
   - Role-based visibility
   - Auto-hide for non-admins

5. ✅ **Security**
   - Admin role verification
   - Session-based auth
   - Automatic redirects

### Key Features

⚡ **Real-time Statistics** - Instant overview of payment metrics  
🔍 **Advanced Search** - Find any payment quickly  
📊 **Detailed Information** - Complete payment and tenant data  
💾 **CSV Export** - Easy reporting and analysis  
🔐 **Secure Access** - Admin-only with automatic protection  
🎨 **Great UX** - Clean, intuitive interface  
📱 **Responsive** - Works on all screen sizes  

### Benefits

✅ **Complete Visibility** - See all payments across all tenants  
✅ **Quick Troubleshooting** - Detailed payment information  
✅ **Revenue Monitoring** - Real-time financial metrics  
✅ **Easy Reporting** - CSV export for accounting  
✅ **Secure** - Role-based access control  
✅ **Scalable** - Pagination handles large datasets  

---

**Admin Payment Management System is Complete!** 🎉

Administrators now have a powerful tool to monitor, analyze, and manage all subscription payments across the entire SaaS platform.
