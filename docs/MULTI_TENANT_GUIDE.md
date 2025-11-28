# Multi-Tenant POS SaaS Implementation Guide

## Architecture Overview

This is a **Database-Per-Tenant** multi-tenant architecture where:
- **Main Database**: Stores users, tenants, subscriptions, and global data
- **Tenant Databases**: Each tenant gets their own isolated PostgreSQL database
- **Three Access Levels**:
  1. **Public Pages**: Landing page, pricing, login, signup
  2. **Tenant Dashboard**: POS system for each tenant (isolated data)
  3. **Admin Panel**: Super admin can manage all tenants and subscriptions

## Setup Instructions

### 1. Database Setup

You need PostgreSQL running. Create the main database:

```bash
# Install PostgreSQL (if not already installed)
# Create main database
createdb pos_saas_main

# Update .env.local with your database credentials
MAIN_DATABASE_URL="postgresql://postgres:password@localhost:5432/pos_saas_main"
MASTER_DATABASE_URL="postgresql://postgres:password@localhost:5432/postgres"
```

### 2. Run Migrations

```bash
# Generate Prisma Client for main database
npx prisma generate --schema=./prisma/schema.prisma

# Run migrations
npx prisma migrate dev --name init --schema=./prisma/schema.prisma

# For tenant schema (this is a template, applied per tenant)
npx prisma generate --schema=./prisma/schema-tenant.prisma
```

### 3. Create First Admin User

Create a script to add your first admin:

```typescript
// scripts/create-admin.ts
import mainPrisma from '../lib/prisma-main'
import bcrypt from 'bcryptjs'

async function createAdmin() {
  const hashedPassword = await bcrypt.hash('admin123', 10)
  
  const admin = await mainPrisma.user.create({
    data: {
      email: 'admin@possaas.com',
      password: hashedPassword,
      name: 'Super Admin',
      role: 'SUPER_ADMIN',
      isActive: true
    }
  })
  
  console.log('Admin created:', admin)
}

createAdmin()
```

Run: `npx ts-node scripts/create-admin.ts`

## API Routes to Create

### Admin APIs

#### 1. `/app/api/admin/tenants/route.ts` - List/Create Tenants

```typescript
import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import mainPrisma from "@/lib/prisma-main"
import { TenantDatabaseManager } from "@/lib/tenant-database-manager"
import { z } from "zod"

const createTenantSchema = z.object({
  name: z.string().min(2),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  ownerId: z.string(),
  plan: z.enum(["STARTER", "PROFESSIONAL", "ENTERPRISE"]),
})

export async function GET(req: Request) {
  const session = await getServerSession(authOptions)
  
  if (!session || session.user.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const tenants = await mainPrisma.tenant.findMany({
    include: {
      owner: { select: { id: true, email: true, name: true } },
      _count: { select: { members: true, subscriptions: true } }
    },
    orderBy: { createdAt: "desc" }
  })

  return NextResponse.json({ tenants })
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions)
  
  if (!session || session.user.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const body = await req.json()
    const data = createTenantSchema.parse(body)

    // Check if slug is taken
    const existing = await mainPrisma.tenant.findUnique({
      where: { slug: data.slug }
    })

    if (existing) {
      return NextResponse.json({ error: "Slug already taken" }, { status: 400 })
    }

    // Create tenant database
    const databaseName = `tenant_${data.slug}`
    const masterUrl = process.env.MASTER_DATABASE_URL!
    const databaseUrl = await TenantDatabaseManager.createTenantDatabase(
      masterUrl,
      databaseName
    )

    // Create tenant record
    const tenant = await mainPrisma.tenant.create({
      data: {
        name: data.name,
        slug: data.slug,
        databaseUrl,
        databaseName,
        plan: data.plan,
        ownerId: data.ownerId,
        status: "TRIAL",
        trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        members: {
          create: {
            userId: data.ownerId,
            role: "OWNER",
            status: "ACTIVE",
            joinedAt: new Date()
          }
        }
      }
    })

    // Run migrations on tenant database
    // TODO: Implement migration runner
    
    return NextResponse.json({ tenant }, { status: 201 })
  } catch (error) {
    console.error("Tenant creation error:", error)
    return NextResponse.json(
      { error: "Failed to create tenant" },
      { status: 500 }
    )
  }
}
```

#### 2. `/app/api/admin/tenants/[id]/route.ts` - Manage Single Tenant

#### 3. `/app/api/admin/users/route.ts` - User Management

#### 4. `/app/api/admin/subscriptions/route.ts` - Subscription Management

### Tenant APIs

#### 1. `/app/api/tenants/route.ts` - User's Tenants

```typescript
import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getUserTenants } from "@/lib/tenant-context"

export async function GET(req: Request) {
  const session = await getServerSession(authOptions)
  
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const tenants = await getUserTenants(session.user.id)

  return NextResponse.json({ tenants })
}
```

#### 2. `/app/api/tenants/switch/route.ts` - Switch Active Tenant

### POS APIs (Tenant-Specific)

All these use the tenant database:

#### 1. `/app/api/pos/products/route.ts`
#### 2. `/app/api/pos/orders/route.ts`
#### 3. `/app/api/pos/customers/route.ts`
#### 4. `/app/api/pos/stores/route.ts`

## Admin Dashboard Pages

### `/app/admin/layout.tsx`

```typescript
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { redirect } from "next/navigation"
import { checkAdminAccess } from "@/lib/tenant-context"

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await getServerSession(authOptions)

  if (!session) {
    redirect("/login")
  }

  const isAdmin = await checkAdminAccess(session.user.id)

  if (!isAdmin) {
    redirect("/dashboard")
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <nav className="bg-white shadow">
        <div className="container mx-auto px-4 py-4">
          <h1 className="text-xl font-bold">Admin Panel</h1>
        </div>
      </nav>
      <main className="container mx-auto px-4 py-8">
        {children}
      </main>
    </div>
  )
}
```

### `/app/admin/page.tsx` - Admin Dashboard
### `/app/admin/tenants/page.tsx` - Tenant Management
### `/app/admin/users/page.tsx` - User Management
### `/app/admin/subscriptions/page.tsx` - Subscription Management

## Tenant Selection Page

### `/app/select-tenant/page.tsx`

```typescript
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getUserTenants } from "@/lib/tenant-context"
import { redirect } from "next/navigation"
import Link from "next/link"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"

export default async function SelectTenantPage() {
  const session = await getServerSession(authOptions)

  if (!session) {
    redirect("/login")
  }

  const tenants = await getUserTenants(session.user.id)

  if (tenants.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="p-8">
          <h1 className="text-2xl font-bold mb-4">No Tenants Available</h1>
          <p className="mb-4">Contact your administrator to get access.</p>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="max-w-4xl w-full">
        <h1 className="text-3xl font-bold mb-8 text-center">Select Your Business</h1>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {tenants.map((tenant) => (
            <Card key={tenant.id} className="p-6 hover:shadow-lg transition-shadow">
              <h2 className="text-xl font-semibold mb-2">{tenant.name}</h2>
              <p className="text-muted-foreground mb-4">
                Role: {tenant.members[0]?.role}
              </p>
              <Link href={`/dashboard?tenant=${tenant.id}`}>
                <Button className="w-full">Access Dashboard</Button>
              </Link>
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}
```

## Middleware Updates

### `/middleware.ts`

```typescript
import { withAuth } from "next-auth/middleware"
import { NextResponse } from "next/server"

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token
    const { pathname } = req.nextUrl

    // Admin routes - require SUPER_ADMIN
    if (pathname.startsWith("/admin")) {
      if (token?.role !== "SUPER_ADMIN") {
        return NextResponse.redirect(new URL("/dashboard", req.url))
      }
    }

    // Dashboard routes - require tenant
    if (pathname.startsWith("/dashboard") && !token?.tenantId) {
      return NextResponse.redirect(new URL("/select-tenant", req.url))
    }

    return NextResponse.next()
  },
  {
    callbacks: {
      authorized: ({ token }) => !!token,
    },
  }
)

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*"],
}
```

## Testing the Setup

1. **Start Development**:
   ```bash
   npm run dev
   ```

2. **Create Admin User** (run the script above)

3. **Login as Admin**:
   - Go to `/login`
   - Login with admin@possaas.com / admin123

4. **Create First Tenant**:
   - Go to `/admin/tenants`
   - Click "Create Tenant"
   - This will create a new database for the tenant

5. **Switch to Tenant**:
   - Logout and login as tenant owner
   - Select tenant from `/select-tenant`
   - Access tenant dashboard at `/dashboard`

## Key Features

✅ Complete data isolation per tenant
✅ Separate databases for each tenant
✅ Admin panel to manage all tenants
✅ Subscription tracking
✅ Role-based access control
✅ Audit logging
✅ Multi-tenant membership

## Next Steps

1. Implement remaining API routes
2. Build admin UI components
3. Add payment integration (Stripe)
4. Implement email notifications
5. Add tenant onboarding wizard
6. Build tenant analytics
7. Add backup/restore functionality
8. Implement database migration runner

## Important Notes

- Each tenant database is created dynamically
- Run migrations on tenant databases after creation
- Monitor database connection pool limits
- Consider using connection pooling (PgBouncer) in production
- Implement proper error handling and logging
- Add rate limiting for API routes
- Secure admin routes properly
- Test database cleanup on tenant deletion
