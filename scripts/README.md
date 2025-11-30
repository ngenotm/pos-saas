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