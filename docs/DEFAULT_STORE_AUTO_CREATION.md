# Default Store Auto-Creation - Complete Guide

## ✅ What's Implemented

### Automatic Store Creation
When a user signs up, the system **automatically** creates a default store:
1. ✅ Creates one store named `"{Tenant Name} - Main Store"`
2. ✅ Sets store as active by default
3. ✅ Works in both signup flows (direct & OTP)
4. ✅ Skips if store already exists (idempotent)

## 🎯 Feature Details

### Default Store Configuration
```typescript
Store {
  id: "store_{timestamp}_{random}",
  name: "{Tenant Name} - Main Store",
  address: NULL,
  city: NULL,
  state: NULL,
  zipCode: NULL,
  country: NULL,
  phone: NULL,
  email: NULL,
  taxRate: 0,
  isActive: true,
  createdAt: NOW(),
  updatedAt: NOW()
}
```

### Example
If tenant name is "My Coffee Shop", the store will be:
- **Name**: "My Coffee Shop - Main Store"
- **Status**: Active
- **Tax Rate**: 0% (can be updated later)

## 🔄 Process Flow

```
User Signs Up
    ↓
Create User in Main DB
    ↓
Create Tenant in Main DB
    ↓
Create Tenant Database
    ↓
Run Migrations (create tables)
    ↓
Seed RBAC (21 modules, 8 roles)
    ↓
Seed Chart of Accounts (36 accounts)
    ↓
🏪 CREATE DEFAULT STORE (NEW!)
    ├── Check if store exists
    ├── Generate unique store ID
    ├── Insert store with tenant name
    └── Log success
    ↓
Create Owner Employee
    ↓
Return Success → Store Ready to Use! ✅
```

## 💻 Implementation

### 1. Seed Function (`lib/tenant-database-manager.ts`)

```typescript
/**
 * Seed default store for a new tenant
 * Creates a default store named "Main Store" on signup
 */
static async seedDefaultStore(databaseUrl: string, tenantName: string): Promise<void> {
  const pool = new Pool({ connectionString: databaseUrl })

  try {
    console.log('🏪 Seeding default store...')

    // Check if stores already exist (idempotent)
    const checkResult = await pool.query('SELECT COUNT(*) as count FROM stores')
    const storeCount = parseInt(checkResult.rows[0].count)

    if (storeCount > 0) {
      console.log('⏭️  Store already exists, skipping seed')
      return
    }

    // Generate unique store ID
    const storeId = `store_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`

    // Insert default store
    await pool.query(`
      INSERT INTO stores (id, name, address, city, state, "zipCode", country, phone, email, "taxRate", "isActive", "createdAt", "updatedAt")
      VALUES ($1, $2, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, true, NOW(), NOW())
    `, [storeId, `${tenantName} - Main Store`])

    console.log('✅ Default store seeded successfully:', storeId)
  } catch (error) {
    console.error('❌ Error seeding default store:', error)
    throw new Error(`Failed to seed default store: ${error instanceof Error ? error.message : 'Unknown error'}`)
  } finally {
    await pool.end()
  }
}
```

### 2. Signup Route (`/api/auth/signup`)

```typescript
// After migrations and account seeding
await TenantDatabaseManager.migrateTenantDatabase(tenantDatabaseUrl)
console.log('✅ Database migrations completed')

await TenantDatabaseManager.seedDefaultAccounts(tenantDatabaseUrl)
console.log('✅ Default accounts seeded')

// ⭐ NEW: Seed default store
await TenantDatabaseManager.seedDefaultStore(tenantDatabaseUrl, tenantName)
console.log('✅ Default store seeded')
```

### 3. OTP Verification Route (`/api/auth/verify-otp`)

```typescript
// After migrations and account seeding
await TenantDatabaseManager.migrateTenantDatabase(tenantInfo.databaseUrl)
console.log('✅ Migrations completed successfully')

await TenantDatabaseManager.seedDefaultAccounts(tenantInfo.databaseUrl)
console.log('✅ Default accounts seeded successfully')

// ⭐ NEW: Seed default store
await TenantDatabaseManager.seedDefaultStore(tenantInfo.databaseUrl, tenantName)
console.log('✅ Default store seeded successfully')
```

## 🧪 Testing

### Test New Signup
```bash
# 1. Sign up new account
POST /api/auth/signup
{
  "email": "test@example.com",
  "password": "password123",
  "name": "Test User",
  "tenantName": "Test Business"
}

# 2. Check store created
SELECT * FROM stores;

# Expected result:
# id: store_1733599200_abc123
# name: "Test Business - Main Store"
# isActive: true
# taxRate: 0
```

### Verification Query
```sql
-- Check store exists
SELECT 
  id,
  name,
  "isActive",
  "taxRate",
  "createdAt"
FROM stores
ORDER BY "createdAt" DESC
LIMIT 1;

-- Should return:
-- name: "{Tenant Name} - Main Store"
-- isActive: true
-- taxRate: 0
```

## 📊 Benefits

### 1. **Immediate Setup**
- Store ready to use on signup
- No manual store creation needed
- Can start adding products immediately

### 2. **Better UX**
- New users see a store already set up
- Reduces setup friction
- Clear starting point for business

### 3. **Consistent Setup**
- Every tenant gets same treatment
- Standard naming convention
- Predictable initial state

### 4. **Idempotent**
- Safe to run multiple times
- Checks if store exists before creating
- Won't create duplicates

## 🔧 Customization

### Update Store Later
Owners can update the default store through the UI:

```typescript
// Update store details
PUT /api/tenant/stores/{storeId}
{
  "name": "Downtown Location",
  "address": "123 Main St",
  "city": "New York",
  "state": "NY",
  "zipCode": "10001",
  "country": "USA",
  "phone": "+1-555-0100",
  "email": "downtown@mybusiness.com",
  "taxRate": 8.875
}
```

### Add More Stores
If plan allows, owners can add additional stores:

```typescript
// Create additional store
POST /api/tenant/stores
{
  "name": "Uptown Location",
  "address": "456 Park Ave",
  "city": "New York",
  "state": "NY",
  "zipCode": "10022",
  "taxRate": 8.875
}
```

## 🎯 What's Created

### Complete Signup Package
When a user signs up, they automatically get:

1. ✅ **User Account** (Main DB)
   - Email and password
   - Owner role

2. ✅ **Tenant Record** (Main DB)
   - Business name and slug
   - Plan and subscription

3. ✅ **Tenant Database**
   - All 50+ tables
   - Proper indexes and constraints

4. ✅ **RBAC System**
   - 21 modules
   - 8 roles with permissions

5. ✅ **Chart of Accounts**
   - 36 default accounts
   - Organized by type

6. ✅ **Owner Employee** (Tenant DB)
   - Linked to user account
   - Administrator role

7. ✅ **Default Store** (Tenant DB) ⭐ NEW
   - Ready to use
   - Named after tenant

## 📝 Database Schema

### Store Table Structure
```sql
CREATE TABLE stores (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  address TEXT,
  city TEXT,
  state TEXT,
  "zipCode" TEXT,
  country TEXT,
  phone TEXT,
  email TEXT,
  "taxRate" DECIMAL(5, 2),
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

### Default Store Record
```sql
INSERT INTO stores (
  id, 
  name, 
  "isActive", 
  "taxRate", 
  "createdAt", 
  "updatedAt"
) VALUES (
  'store_1733599200_abc123',
  'Test Business - Main Store',
  true,
  0,
  NOW(),
  NOW()
);
```

## 🔍 Verification

### Check Store Created
```sql
-- Count stores for tenant
SELECT COUNT(*) as store_count FROM stores;
-- Should return: 1

-- Get store details
SELECT * FROM stores WHERE "isActive" = true;
-- Should show: default store
```

### Check Store Used in Orders
```sql
-- Stores can now be used in orders
SELECT 
  o.id,
  o."orderNumber",
  s.name as store_name,
  o.total
FROM orders o
JOIN stores s ON s.id = o."storeId"
LIMIT 10;
```

## 🚀 Next Steps

### After Signup
1. ✅ **Store Created** - One default store ready
2. 📝 **Update Store Info** - Add address, phone, tax rate
3. 🏪 **Add Products** - Start adding inventory
4. 🛒 **Create Orders** - Begin processing sales
5. 📊 **View Reports** - Track store performance

### Future Enhancements
- [ ] Customize default store name during signup
- [ ] Add store configuration wizard
- [ ] Import store data from CSV
- [ ] Clone store settings to new stores
- [ ] Multi-store setup wizard

## 📖 Related Documentation

- `OWNER_EMPLOYEE_SIGNUP_QUICK_REF.md` - Owner employee auto-creation
- `AUTO_OWNER_EMPLOYEE_SIGNUP.md` - Complete signup flow
- `PLAN_LIMITS_COMPLETE_SUMMARY.md` - Plan store limits

## 🎉 Summary

### What Changed
**Before:**
- User signs up → No stores → Must manually create store

**After:**
- User signs up → One store auto-created → Ready to use immediately

### Key Points
1. ✅ **Automatic** - Store created during signup
2. ✅ **Named** - Uses tenant name + "Main Store"
3. ✅ **Active** - Ready to use immediately
4. ✅ **Editable** - Can be updated through UI
5. ✅ **Expandable** - Can add more stores (plan permitting)
6. ✅ **Safe** - Idempotent, won't create duplicates

---

**Status**: ✅ FULLY IMPLEMENTED  
**Version**: 1.0.1  
**Date**: 2024-12-07  
**Breaking Changes**: None  
**Deployment**: Safe to deploy
