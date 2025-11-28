# Quick Reference - Common Commands

## 🗄️ Database Commands

### Main Database
```bash
# Push schema to database
npx prisma db push

# Open Prisma Studio (GUI)
npx prisma studio

# Generate Prisma Client
npx prisma generate

# Reset database (⚠️ deletes all data)
npx prisma db push --force-reset
```

### Tenant Databases
```bash
# Migrate all tenant databases
npx tsx scripts/migrate-all-tenants.ts

# Test migration system
npx tsx scripts/test-tenant-migration.ts

# Generate tenant Prisma Client
npx prisma generate --schema=prisma/schema-tenant.prisma
```

## 👤 User Management

```bash
# Create super admin
npx tsx scripts/create-admin.ts

# Create regular user (programmatically)
npx tsx -e "
  import prisma from './lib/prisma-main';
  import bcrypt from 'bcryptjs';
  prisma.user.create({
    data: {
      email: 'user@example.com',
      password: await bcrypt.hash('password123', 10),
      name: 'John Doe',
      role: 'USER'
    }
  }).then(console.log)
"
```

## 🏢 Tenant Management

### Create Tenant
```typescript
// scripts/create-tenant.ts
import { TenantDatabaseManager } from '@/lib/tenant-database-manager'
import prisma from '@/lib/prisma-main'

const slug = 'demo'
const { databaseUrl } = await TenantDatabaseManager.createTenantDatabase(
  process.env.MASTER_DATABASE_URL!,
  `tenant_${slug}`
)

await TenantDatabaseManager.migrateTenantDatabase(databaseUrl)

await prisma.tenant.create({
  data: {
    name: 'Demo Store',
    slug,
    databaseName: `tenant_${slug}`,
    databaseUrl,
    ownerId: '<user-id>',
    status: 'ACTIVE',
  }
})
```

### List Tenants
```bash
npx tsx -e "
  import prisma from './lib/prisma-main';
  prisma.tenant.findMany().then(tenants => 
    tenants.forEach(t => console.log(t.slug, '-', t.name))
  )
"
```

### Delete Tenant
```bash
npx tsx -e "
  import { TenantDatabaseManager } from './lib/tenant-database-manager';
  import prisma from './lib/prisma-main';
  
  const tenant = await prisma.tenant.findUnique({ 
    where: { slug: 'demo' } 
  });
  
  await TenantDatabaseManager.deleteTenantDatabase(
    process.env.MASTER_DATABASE_URL!,
    tenant.databaseName
  );
  
  await prisma.tenant.delete({ where: { id: tenant.id } });
  console.log('✅ Tenant deleted');
"
```

## 🚀 Development

```bash
# Start dev server
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Lint code
npm run lint

# Type check
npx tsc --noEmit
```

## 🧪 Testing

```bash
# Test tenant migration
npx tsx scripts/test-tenant-migration.ts

# Test database connection
npx tsx -e "
  import { TenantDatabaseManager } from './lib/tenant-database-manager';
  TenantDatabaseManager.checkConnection(
    'postgresql://...'
  ).then(result => console.log('Connected:', result))
"

# Health check
npx tsx -e "
  import prisma from './lib/prisma-main';
  Promise.all([
    prisma.user.count(),
    prisma.tenant.count(),
  ]).then(([users, tenants]) => {
    console.log('Users:', users);
    console.log('Tenants:', tenants);
  })
"
```

## 📊 Data Seeding

### Seed Tenant with Sample Data
```typescript
// scripts/seed-tenant.ts
import { TenantDatabaseManager } from '@/lib/tenant-database-manager'

const tenantUrl = 'postgresql://...'
const client = TenantDatabaseManager.getTenantClient(tenantUrl, 'tenant-id')

// Create store
const store = await client.store.create({
  data: { name: 'Main Store', isActive: true }
})

// Create categories
const category = await client.category.create({
  data: { name: 'Electronics', isActive: true }
})

// Create products
await client.product.createMany({
  data: [
    {
      sku: 'PROD-001',
      name: 'Laptop',
      price: 999.99,
      categoryId: category.id,
      stock: 10,
    },
    {
      sku: 'PROD-002',
      name: 'Mouse',
      price: 29.99,
      categoryId: category.id,
      stock: 50,
    },
  ]
})

// Create customer
await client.customer.create({
  data: {
    firstName: 'John',
    lastName: 'Doe',
    email: 'john@example.com',
    phone: '555-1234',
  }
})

console.log('✅ Tenant seeded with sample data')
```

## 🔍 Debugging

### Check Main Database Tables
```bash
psql -d pos_saas_main -c "\dt"
```

### Check Tenant Database Tables
```bash
psql -d tenant_demo -c "\dt"
```

### View Database URL
```bash
npx tsx -e "
  import prisma from './lib/prisma-main';
  prisma.tenant.findMany({
    select: { slug: true, databaseUrl: true }
  }).then(tenants => 
    tenants.forEach(t => 
      console.log(t.slug, ':', t.databaseUrl.replace(/:[^:@]+@/, ':****@'))
    )
  )
"
```

### Check Prisma Client Version
```bash
npx prisma --version
```

### View Environment Variables
```bash
# Windows PowerShell
echo $env:DATABASE_URL

# Linux/Mac
echo $DATABASE_URL
```

## 🛠️ Maintenance

### Backup Database
```bash
# Main database
pg_dump -U postgres pos_saas_main > backup_main.sql

# Tenant database
pg_dump -U postgres tenant_demo > backup_tenant_demo.sql
```

### Restore Database
```bash
# Main database
psql -U postgres pos_saas_main < backup_main.sql

# Tenant database
psql -U postgres tenant_demo < backup_tenant_demo.sql
```

### Clear Node Modules & Rebuild
```bash
rm -rf node_modules
rm -rf .next
npm install
npm run build
```

### Reset Everything (⚠️ Destructive)
```bash
# Drop databases
psql -U postgres -c "DROP DATABASE IF EXISTS pos_saas_main"
psql -U postgres -c "DROP DATABASE IF EXISTS tenant_demo"

# Recreate
psql -U postgres -c "CREATE DATABASE pos_saas_main"

# Re-run setup
npx prisma db push
npx tsx scripts/create-admin.ts
```

## 🔐 Security

### Generate Secure Secret
```bash
# For NEXTAUTH_SECRET
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# For JWT secret
node -e "console.log(require('crypto').randomBytes(64).toString('base64'))"
```

### Hash Password
```bash
npx tsx -e "
  import bcrypt from 'bcryptjs';
  bcrypt.hash('yourpassword', 10).then(console.log)
"
```

### Compare Password
```bash
npx tsx -e "
  import bcrypt from 'bcryptjs';
  const hash = '\$2b\$10\$...';
  bcrypt.compare('yourpassword', hash).then(match => 
    console.log('Match:', match)
  )
"
```

## 📦 Package Management

```bash
# Add dependency
npm install <package>

# Add dev dependency
npm install -D <package>

# Update dependencies
npm update

# Check for outdated packages
npm outdated

# Audit security
npm audit
```

## 🎨 UI Components

```bash
# Add shadcn/ui component
npx shadcn@latest add button
npx shadcn@latest add card
npx shadcn@latest add dialog

# List available components
npx shadcn@latest add
```

## 📝 Logs

```bash
# View dev server logs
npm run dev

# View build logs
npm run build 2>&1 | tee build.log

# View Prisma query logs
# Set in code: log: ['query', 'info', 'warn', 'error']
```

## 🔄 Git

```bash
# Commit changes
git add .
git commit -m "Description"
git push

# Create feature branch
git checkout -b feature/name

# View status
git status
git log --oneline -10
```

---

💡 **Tip:** Save this file for quick reference during development!

Run `cat docs/QUICK-REFERENCE.md` to view anytime.
