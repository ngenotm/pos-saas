# 🏢 Multi-Tenant POS SaaS - Database-Per-Tenant Architecture

## ✅ What's Been Implemented

### Core Infrastructure
1. ✅ **Main Database Schema** (`prisma/schema.prisma`)
   - User management with roles (USER, ADMIN, SUPER_ADMIN)
   - Tenant management with database isolation
   - Subscription tracking
   - Audit logging
   - NextAuth integration

2. ✅ **Tenant Database Schema** (`prisma/schema-tenant.prisma`)
   - Stores, Products, Categories
   - Orders and Order Items
   - Customers and Inventory
   - Employees
   - Payment tracking

3. ✅ **Database Connection Manager** (`lib/tenant-database-manager.ts`)
   - Dynamic tenant database creation
   - Connection pooling per tenant
   - Database migration support
   - Connection cleanup

4. ✅ **Tenant Context Helpers** (`lib/tenant-context.ts`)
   - Get current tenant from session
   - Tenant access control
   - Admin access verification
   - Multi-tenant user support

### API Routes
5. ✅ **Tenant APIs**
   - `/api/tenants` - List user's tenants
   
6. ✅ **Admin APIs**
   - `/api/admin/tenants` - Manage all tenants

### Pages
7. ✅ **Admin Panel** (`/admin`)
   - Admin dashboard with stats
   - Protected admin-only routes
   - Sidebar navigation

8. ✅ **Tenant Selection** (`/select-tenant`)
   - Multi-tenant switching
   - Role-based access display
   - Status indicators

9. ✅ **Public Pages**
   - Landing page with features
   - Pricing page
   - Login/Signup forms
   - Hero carousel

10. ✅ **Authentication**
    - NextAuth with credentials
    - Role-based access control
    - Tenant context in session
    - Protected routes

## 📋 Next Steps to Complete

### 1. Generate Prisma Client
```bash
# Generate main database client
npx prisma generate --schema=./prisma/schema.prisma

# Generate tenant database client
npx prisma generate --schema=./prisma/schema-tenant.prisma
```

### 2. Setup PostgreSQL Database
```bash
# Create main database
createdb pos_saas_main

# Update .env.local with your actual PostgreSQL credentials
MAIN_DATABASE_URL="postgresql://yourusername:yourpassword@localhost:5432/pos_saas_main"
MASTER_DATABASE_URL="postgresql://yourusername:yourpassword@localhost:5432/postgres"
```

### 3. Run Migrations
```bash
# Create and run migrations for main database
npx prisma migrate dev --name init --schema=./prisma/schema.prisma
```

### 4. Create First Admin User

Create `scripts/create-admin.ts`:

```typescript
import mainPrisma from '../lib/prisma-main'
import bcrypt from 'bcryptjs'

async function main() {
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
  
  console.log('✅ Admin created:', admin)
}

main()
  .catch(console.error)
  .finally(() => mainPrisma.$disconnect())
```

Run: `npx tsx scripts/create-admin.ts`

### 5. Update Middleware

The middleware is already created but needs to be updated to handle the tenant context properly:

```typescript
// middleware.ts - already created
import { withAuth } from "next-auth/middleware"
import { NextResponse } from "next/server"

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token
    const { pathname } = req.nextUrl

    // Admin routes
    if (pathname.startsWith("/admin")) {
      if (token?.role !== "SUPER_ADMIN") {
        return NextResponse.redirect(new URL("/dashboard", req.url))
      }
    }

    // Dashboard routes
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
  matcher: ["/dashboard/:path*", "/admin/:path*", "/select-tenant"],
}
```

### 6. Create Additional API Routes

#### Create Tenant API (`/app/api/admin/tenants/create/route.ts`)
```typescript
import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import mainPrisma from "@/lib/prisma-main"
import { TenantDatabaseManager } from "@/lib/tenant-database-manager"
import { checkAdminAccess } from "@/lib/tenant-context"

export async function POST(req: Request) {
  const session = await getServerSession(authOptions)
  
  if (!session || !(await checkAdminAccess(session.user.id))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const { name, slug, ownerId, plan } = await req.json()

    // Create tenant database
    const databaseName = `tenant_${slug}`
    const masterUrl = process.env.MASTER_DATABASE_URL!
    const databaseUrl = await TenantDatabaseManager.createTenantDatabase(
      masterUrl,
      databaseName
    )

    // Create tenant record
    const tenant = await mainPrisma.tenant.create({
      data: {
        name,
        slug,
        databaseUrl,
        databaseName,
        plan,
        ownerId,
        status: "TRIAL",
        trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        members: {
          create: {
            userId: ownerId,
            role: "OWNER",
            status: "ACTIVE",
            joinedAt: new Date()
          }
        }
      }
    })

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

#### Update Registration to Create Tenant (`/app/api/auth/register/route.ts`)
```typescript
import { NextResponse } from "next/server"
import bcrypt from "bcryptjs"
import mainPrisma from "@/lib/prisma-main"
import { TenantDatabaseManager } from "@/lib/tenant-database-manager"

export async function POST(req: Request) {
  try {
    const { email, password, name, companyName } = await req.json()

    // Check if user exists
    const existing = await mainPrisma.user.findUnique({
      where: { email }
    })

    if (existing) {
      return NextResponse.json(
        { error: "Email already exists" },
        { status: 400 }
      )
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10)

    // Create user
    const user = await mainPrisma.user.create({
      data: {
        email,
        password: hashedPassword,
        name,
        role: "USER"
      }
    })

    // Create tenant
    const slug = companyName.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    const databaseName = `tenant_${slug}_${Date.now()}`
    const masterUrl = process.env.MASTER_DATABASE_URL!
    
    const databaseUrl = await TenantDatabaseManager.createTenantDatabase(
      masterUrl,
      databaseName
    )

    const tenant = await mainPrisma.tenant.create({
      data: {
        name: companyName,
        slug,
        databaseUrl,
        databaseName,
        plan: "STARTER",
        status: "TRIAL",
        ownerId: user.id,
        trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        members: {
          create: {
            userId: user.id,
            role: "OWNER",
            status: "ACTIVE",
            joinedAt: new Date()
          }
        }
      }
    })

    return NextResponse.json({
      user: { id: user.id, email: user.email, name: user.name },
      tenant: { id: tenant.id, name: tenant.name, slug: tenant.slug }
    }, { status: 201 })
  } catch (error) {
    console.error("Registration error:", error)
    return NextResponse.json(
      { error: "Registration failed" },
      { status: 500 }
    )
  }
}
```

### 7. Create Tenant Dashboard Pages

#### `/app/dashboard/page.tsx`
```typescript
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getCurrentTenant } from "@/lib/tenant-context"
import { redirect } from "next/navigation"
import { AppSidebar } from "@/components/app-sidebar"
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar"
import { SiteHeader } from "@/components/site-header"

export default async function DashboardPage() {
  const session = await getServerSession(authOptions)
  const tenant = await getCurrentTenant()

  if (!session) {
    redirect("/login")
  }

  if (!tenant) {
    redirect("/select-tenant")
  }

  return (
    <SidebarProvider>
      <AppSidebar variant="inset" />
      <SidebarInset>
        <SiteHeader />
        <div className="flex flex-1 flex-col p-4">
          <h1 className="text-3xl font-bold mb-4">
            Welcome to {tenant.name}
          </h1>
          <p className="text-muted-foreground">
            Start managing your business with our POS system.
          </p>
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
```

### 8. Testing Flow

1. **Start the application**:
   ```bash
   npm run dev
   ```

2. **Access the landing page**: `http://localhost:3000`

3. **Register a new account**: `/signup` (with company name)

4. **Login**: `/login`

5. **Select tenant**: `/select-tenant`

6. **Access dashboard**: `/dashboard`

7. **Admin access**: 
   - Login as admin@possaas.com
   - Go to `/admin`

## 🎯 Architecture Benefits

✅ **Complete Data Isolation**: Each tenant has their own database
✅ **Scalability**: Can scale each tenant independently
✅ **Security**: No risk of cross-tenant data leaks
✅ **Compliance**: Easier to meet data residency requirements
✅ **Customization**: Can customize schema per tenant if needed
✅ **Backup/Restore**: Easy to backup individual tenants

## ⚠️ Important Production Considerations

1. **Database Connections**: Use connection pooling (PgBouncer)
2. **Monitoring**: Monitor each tenant database separately
3. **Backups**: Automate backups for all tenant databases
4. **Migrations**: Script tenant database migrations
5. **Cleanup**: Implement tenant deletion with database cleanup
6. **Cost Management**: Monitor database costs per tenant
7. **Performance**: Index tenant databases properly
8. **Scaling**: Plan for database server capacity

## 📚 Additional Features to Implement

- [ ] Tenant onboarding wizard
- [ ] Billing and subscription management
- [ ] Email notifications
- [ ] Tenant analytics
- [ ] Backup/restore functionality
- [ ] Tenant database migration runner
- [ ] Usage limits enforcement
- [ ] Multi-currency support
- [ ] Export data feature
- [ ] Tenant white-labeling

## 🔧 Troubleshooting

**Prisma Client not found**: Run `npx prisma generate`

**Database connection error**: Check PostgreSQL is running and credentials are correct

**Tenant database creation fails**: Ensure MASTER_DATABASE_URL has createdb permissions

**Type errors**: Restart TypeScript server in VS Code

## 📖 Documentation

See `MULTI_TENANT_GUIDE.md` for complete implementation details and advanced features.

---

**Happy Building! 🚀**
