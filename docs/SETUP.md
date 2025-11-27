# POS SaaS - Complete Setup Guide

This guide will walk you through setting up the entire POS SaaS application from scratch.

## 📋 Prerequisites

- Node.js 20+ installed
- PostgreSQL 14+ installed and running
- Git installed

## 🚀 Quick Start

### Step 1: Clone and Install

```bash
# Clone the repository
git clone <your-repo-url>
cd pos-saas

# Install dependencies
npm install
```

### Step 2: Environment Configuration

Create `.env.local` file:

```bash
# Copy example environment file
cp .env.example .env.local
```

Edit `.env.local` with your configuration:

```env
# Main Database (stores users, tenants)
MAIN_DATABASE_URL="postgresql://username:password@localhost:5432/pos_saas_main"
DATABASE_URL="postgresql://username:password@localhost:5432/pos_saas_main"

# Master Database (for creating tenant databases)
MASTER_DATABASE_URL="postgresql://username:password@localhost:5432/postgres"

# NextAuth Configuration
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="your-random-secret-key-here"

# App Configuration
NODE_ENV="development"
```

### Step 3: Create Databases

```bash
# Connect to PostgreSQL
psql -U postgres

# Create main database
CREATE DATABASE pos_saas_main;

# Exit psql
\q
```

### Step 4: Initialize Main Database

```bash
# Generate Prisma clients
npx prisma generate
npx prisma generate --schema=prisma/schema-tenant.prisma

# Push main database schema
npx prisma db push

# Verify tables were created
npx prisma studio
```

You should see these tables:
- ✅ users
- ✅ accounts
- ✅ sessions
- ✅ verification_tokens
- ✅ database_servers
- ✅ tenants
- ✅ tenant_members

### Step 5: Create Super Admin

```bash
# Run admin creation script
npx tsx scripts/create-admin.ts
```

Default admin credentials:
- Email: `admin@possaas.com`
- Password: `admin123`

⚠️ **Important:** Change these credentials immediately after first login!

### Step 6: Start Development Server

```bash
npm run dev
```

Visit: http://localhost:3000

## 🏢 Creating Your First Tenant

### Method 1: Via API (Programmatic)

```typescript
import { TenantDatabaseManager } from '@/lib/tenant-database-manager'
import prisma from '@/lib/prisma-main'

async function createFirstTenant() {
  // 1. Create tenant database
  const { databaseUrl } = await TenantDatabaseManager.createTenantDatabase(
    process.env.MASTER_DATABASE_URL!,
    'tenant_demo',
    'default'
  )

  // 2. Run migrations
  await TenantDatabaseManager.migrateTenantDatabase(databaseUrl)

  // 3. Save tenant record
  const tenant = await prisma.tenant.create({
    data: {
      name: 'Demo Store',
      slug: 'demo',
      databaseName: 'tenant_demo',
      databaseUrl,
      ownerId: '<admin-user-id>',
      status: 'ACTIVE',
      plan: 'STARTER',
    }
  })

  // 4. Seed initial data
  const tenantClient = TenantDatabaseManager.getTenantClient(
    databaseUrl,
    tenant.id
  )

  await tenantClient.store.create({
    data: {
      name: 'Main Store',
      city: 'New York',
      isActive: true,
    }
  })

  console.log('✅ Tenant created:', tenant.slug)
}
```

### Method 2: Via UI (Recommended)

1. Login as admin: http://localhost:3000/login
2. Navigate to Tenant Management
3. Click "Create New Tenant"
4. Fill in tenant details:
   - Name: Demo Store
   - Slug: demo (used in URL)
   - Owner Email: owner@demo.com
5. Submit

The system will automatically:
- Create tenant database
- Run migrations
- Set up initial store
- Send invitation to owner

## 📊 Verifying Setup

### Check Main Database

```bash
# Open Prisma Studio
npx prisma studio

# Check that you have:
# - 1 admin user
# - Database server record
# - Your tenant records
```

### Check Tenant Database

```typescript
// scripts/verify-tenant.ts
import { TenantDatabaseManager } from '@/lib/tenant-database-manager'

const tenantUrl = 'postgresql://...' // Your tenant DB URL
const client = TenantDatabaseManager.getTenantClient(tenantUrl, 'test')

// Check tables exist
const stores = await client.store.findMany()
const categories = await client.category.findMany()
const products = await client.product.findMany()

console.log('Stores:', stores.length)
console.log('Categories:', categories.length)
console.log('Products:', products.length)
```

## 🧪 Testing the System

### Test Main Database

```bash
# Check connection
npx tsx -e "import prisma from './lib/prisma-main'; prisma.user.findMany().then(console.log)"
```

### Test Tenant Migration

```bash
# Run automated test suite
npx tsx scripts/test-tenant-migration.ts
```

This will:
1. Create a test tenant database
2. Run migrations
3. Verify all tables exist
4. Test data insertion
5. Clean up automatically

### Test the Application

1. **Login as Admin**
   - URL: http://localhost:3000/login
   - Email: admin@possaas.com
   - Password: admin123

2. **Create a Product**
   - Navigate to Products
   - Add sample product
   - Verify it saves correctly

3. **Create a Customer**
   - Navigate to Customers
   - Add sample customer
   - Check customer appears in list

4. **Create an Order**
   - Navigate to Orders → Create Order
   - Select products
   - Add customer
   - Complete order
   - Verify order appears in list

## 🔧 Common Setup Issues

### Issue 1: "Cannot connect to database"

**Solution:**
```bash
# Check PostgreSQL is running
sudo systemctl status postgresql  # Linux
brew services list                 # Mac
# Windows: Check Services app

# Test connection manually
psql -U postgres -h localhost
```

### Issue 2: "Prisma Client did not initialize yet"

**Solution:**
```bash
# Regenerate Prisma clients
npx prisma generate
npx prisma generate --schema=prisma/schema-tenant.prisma

# Restart dev server
npm run dev
```

### Issue 3: "Table does not exist"

**Solution:**
```bash
# Push main database schema
npx prisma db push

# For tenant databases, they're created automatically
# Or manually migrate existing tenants:
npx tsx scripts/migrate-all-tenants.ts
```

### Issue 4: "NEXTAUTH_SECRET is not set"

**Solution:**
```bash
# Generate a secret
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# Add to .env.local
NEXTAUTH_SECRET="<generated-secret>"
```

## 📁 Project Structure

```
pos-saas/
├── app/                    # Next.js App Router
│   ├── api/               # API routes
│   │   ├── auth/         # NextAuth endpoints
│   │   └── tenant/       # Tenant-specific APIs
│   ├── dashboard/        # Main dashboard pages
│   ├── login/           # Login page
│   └── signup/          # Signup page
├── components/           # React components
│   ├── ui/              # shadcn/ui components
│   └── ...              # App-specific components
├── lib/                 # Utility libraries
│   ├── prisma-main.ts   # Main database client
│   └── tenant-database-manager.ts  # Tenant DB manager
├── prisma/
│   ├── schema.prisma          # Main database schema
│   └── schema-tenant.prisma   # Tenant database schema
├── scripts/             # Utility scripts
│   ├── create-admin.ts
│   ├── migrate-all-tenants.ts
│   └── test-tenant-migration.ts
└── docs/               # Documentation
```

## 🔐 Security Checklist

Before deploying to production:

- [ ] Change default admin password
- [ ] Use strong NEXTAUTH_SECRET
- [ ] Enable SSL for database connections
- [ ] Set up environment variables properly
- [ ] Configure CORS policies
- [ ] Enable rate limiting
- [ ] Set up backup strategy
- [ ] Configure monitoring/logging
- [ ] Review database permissions
- [ ] Enable 2FA for admin accounts

## 🚢 Deployment

### Environment Setup

```bash
# Production environment variables
MAIN_DATABASE_URL="postgresql://..."
MASTER_DATABASE_URL="postgresql://..."
NEXTAUTH_URL="https://yourdomain.com"
NEXTAUTH_SECRET="<strong-random-secret>"
NODE_ENV="production"
```

### Build and Deploy

```bash
# Build the application
npm run build

# Start production server
npm start
```

### Database Migration in Production

```bash
# Push main database schema
npx prisma db push

# Migrate all tenant databases
npx tsx scripts/migrate-all-tenants.ts
```

## 📚 Next Steps

1. **Customize the Application**
   - Add your branding
   - Configure email templates
   - Set up payment processing
   - Add custom features

2. **Read the Documentation**
   - [Tenant Migrations](./tenant-migrations.md)
   - [Migration System Guide](./migration-system-guide.md)
   - [API Documentation](./api-docs.md)

3. **Join the Community**
   - Report issues on GitHub
   - Request features
   - Contribute improvements

## 🆘 Getting Help

If you encounter issues:

1. Check the [troubleshooting sections](#common-setup-issues)
2. Run the test suite: `npx tsx scripts/test-tenant-migration.ts`
3. Check logs for detailed error messages
4. Review the documentation in `/docs`
5. Open an issue on GitHub

## 📊 System Health Check

Run this comprehensive health check:

```typescript
// scripts/health-check.ts
import prisma from './lib/prisma-main'
import { TenantDatabaseManager } from './lib/tenant-database-manager'

async function healthCheck() {
  console.log('🏥 System Health Check\n')

  // 1. Check main database
  try {
    const userCount = await prisma.user.count()
    console.log('✅ Main Database:', userCount, 'users')
  } catch (e) {
    console.log('❌ Main Database: FAILED')
  }

  // 2. Check tenant databases
  const tenants = await prisma.tenant.findMany({
    where: { status: 'ACTIVE' }
  })
  
  console.log(`\n📊 Found ${tenants.length} active tenants`)

  for (const tenant of tenants) {
    try {
      const connected = await TenantDatabaseManager.checkConnection(
        tenant.databaseUrl
      )
      console.log(connected ? '✅' : '❌', tenant.slug)
    } catch (e) {
      console.log('❌', tenant.slug, 'FAILED')
    }
  }
}

healthCheck().catch(console.error)
```

---

**Setup complete!** 🎉 You're ready to start building your POS SaaS application!
