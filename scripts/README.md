# Migration Scripts

This directory contains database migration scripts for the POS SaaS application.

## Tax Tables Migration

### Purpose
The `migrate-tax-tables.ts` script adds tax functionality to existing tenant databases by creating:
- `TaxType` enum with values: `INCLUDE`, `EXCLUDE`
- `taxes` table to store tax configurations
- `product_taxes` table for many-to-many relationship between products and taxes

### Usage

#### Run Migration
```bash
# Using npm script (recommended)
npm run migrate:tax-tables

# Or using npx directly
npx tsx scripts/migrate-tax-tables.ts
```

#### Rollback Migration
```bash
# Using npm script (recommended) 
npm run migrate:tax-tables:rollback

# Or using npx directly
npx tsx scripts/migrate-tax-tables.ts --rollback
```

### What the Migration Does

1. **Checks existing schema** - Verifies if tax tables already exist
2. **Creates TaxType enum** - Adds INCLUDE/EXCLUDE enum type
3. **Creates taxes table** - Stores tax configurations per store
4. **Creates product_taxes table** - Many-to-many relationship table
5. **Creates default taxes** - Adds a default "Sales Tax" (10%, EXCLUDE) for each active store
6. **Verifies migration** - Confirms tables were created successfully

### Default Tax Created
For each active store, the migration creates:
- **Name**: "Sales Tax"
- **Amount**: 10.00%
- **Type**: EXCLUDE (tax added to price)
- **Status**: Active

### Safety Features
- **Idempotent**: Safe to run multiple times
- **Non-destructive**: Skips existing tables/data
- **Rollback support**: Can reverse changes if needed
- **Error handling**: Continues with other tenants if one fails
- **Verification**: Confirms successful completion

### Table Structure

#### taxes
```sql
id TEXT PRIMARY KEY
storeId TEXT NOT NULL (FK to stores.id)
name TEXT NOT NULL
amount DECIMAL(5,2) NOT NULL  -- Percentage (0-100)
type "TaxType" NOT NULL       -- INCLUDE or EXCLUDE
isActive BOOLEAN DEFAULT true
createdAt TIMESTAMP(3)
updatedAt TIMESTAMP(3)
```

#### product_taxes  
```sql
id TEXT PRIMARY KEY
productId TEXT NOT NULL (FK to products.id)
taxId TEXT NOT NULL (FK to taxes.id)
createdAt TIMESTAMP(3)
UNIQUE(productId, taxId)      -- Prevent duplicate assignments
```

### Prerequisites
- PostgreSQL databases for all tenants
- Active tenant records in main database
- Valid database connection URLs

### Error Handling
- Continues processing other tenants if one fails
- Detailed error logging with tenant identification
- Graceful handling of missing database URLs
- Safe cleanup of database connections

## Tenant Owner Admin Seeding

### Purpose
The admin seeding scripts set up tenant owners as administrators with full system permissions in their tenant databases.

### Scripts
- `seed-tenant-admin.ts` - Core seeding logic for creating admin roles and permissions
- `setup-admin.ts` - Simple wrapper to seed all tenants at once

### Usage

#### Seed All Tenants (Recommended)
```bash
npx tsx scripts/setup-admin.ts
```

#### Seed Specific Tenant
```bash
npx tsx scripts/seed-tenant-admin.ts <tenant-id>
```

#### Seed All Tenants (Alternative)
```bash
npx tsx scripts/seed-tenant-admin.ts all
```

### What Gets Created

#### System Modules (12 total)
- Dashboard
- Employee Management  
- Role Management
- Product Management
- Inventory Management
- Customer Management
- Order Management
- Store Management
- Promotion Management
- Reports & Analytics
- Settings
- API Tokens

#### Administrator Role
- **Name**: Administrator
- **Description**: Full system access and administrative privileges
- **Permissions**: Full access (read, write, delete, admin) to ALL modules

#### Employee Record
- Links tenant owner's User account to Employee record
- Assigns Administrator role
- Sets as active with hire date

### After Running
Tenant owners will have:
- 🎯 Full access to all system features
- 🔐 Ability to create and manage other roles
- 👥 Employee management capabilities
- ⚙️ Access to all administrative functions
- 📊 Access to all reports and analytics

### Safety Features
- **Idempotent**: Safe to run multiple times (uses upsert operations)
- **Error handling**: Continues with other tenants if one fails
- **Verification**: Outputs detailed confirmation of created records
- **Non-destructive**: Won't overwrite existing admin configurations

### Prerequisites
- PostgreSQL databases for all tenants
- Existing tenant owner User records
- Valid tenant database connections
- Proper Prisma schema setup