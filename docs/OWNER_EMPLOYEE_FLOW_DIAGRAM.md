# Owner Employee Creation Flow - Visual Guide

## 📋 Complete Signup Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                         USER SIGNUP                              │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│  Step 1: Create User in Main Database                           │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │ users                                                       │ │
│  │  id: "user_abc123"                                         │ │
│  │  email: "owner@business.com"                               │ │
│  │  password: "hashed_password"                               │ │
│  │  name: "John Doe"                                          │ │
│  │  role: "USER"                                              │ │
│  └────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│  Step 2: Create Tenant in Main Database                         │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │ tenants                                                     │ │
│  │  id: "tenant_xyz789"                                       │ │
│  │  name: "My Business"                                       │ │
│  │  slug: "my-business"                                       │ │
│  │  databaseUrl: "postgresql://...tenant_my_business"         │ │
│  │  ownerId: "user_abc123" ← Links to user                   │ │
│  │  plan: "STARTER"                                           │ │
│  │  status: "TRIAL"                                           │ │
│  └────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│  Step 3: Create Tenant Database                                 │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │ PostgreSQL Server                                          │ │
│  │  CREATE DATABASE tenant_my_business_1234567890;            │ │
│  └────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│  Step 4: Run Database Migrations                                │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │ Create Tables:                                             │ │
│  │  ✅ stores                                                 │ │
│  │  ✅ products                                               │ │
│  │  ✅ categories                                             │ │
│  │  ✅ orders                                                 │ │
│  │  ✅ employees        ← Employee table created             │ │
│  │  ✅ roles            ← Role table created                 │ │
│  │  ✅ modules          ← Module table created               │ │
│  │  ✅ role_modules     ← Permissions junction table         │ │
│  │  ✅ accounts         ← Accounting table created           │ │
│  │  ✅ journal_entries                                        │ │
│  │  ... (50+ tables)                                          │ │
│  └────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│  Step 5: Seed RBAC System                                       │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │ Create 21 Modules:                                         │ │
│  │  • dashboard, pos, products, categories, inventory...      │ │
│  │                                                            │ │
│  │ Create 8 Roles:                                            │ │
│  │  • Administrator    ← Owner gets this role                │ │
│  │  • Store Manager                                           │ │
│  │  • Assistant Manager                                       │ │
│  │  • Accountant                                              │ │
│  │  • Inventory Manager                                       │ │
│  │  • Cashier                                                 │ │
│  │  • Sales Associate                                         │ │
│  │  • Stock Clerk                                             │ │
│  │                                                            │ │
│  │ Create Permissions:                                        │ │
│  │  • Administrator: ALL modules, ALL permissions            │ │
│  │  • Others: Limited based on role                          │ │
│  └────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│  Step 6: Seed Chart of Accounts                                 │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │ Create 36 Default Accounts:                                │ │
│  │  • 1000-1999: Assets (Cash, Inventory, AR, Equipment...)  │ │
│  │  • 2000-2999: Liabilities (AP, Loans, Taxes Payable...)   │ │
│  │  • 3000-3999: Equity (Owner's Equity, Retained Earnings)  │ │
│  │  • 4000-4999: Revenue (Sales, Service Revenue...)         │ │
│  │  • 5000-5999: COGS (Cost of Goods Sold...)                │ │
│  │  • 6000-6999: Operating Expenses (Rent, Salaries...)      │ │
│  │  • 7000-7999: Non-Operating (Interest, Other Expenses)    │ │
│  └────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│  Step 7: 🎯 CREATE OWNER EMPLOYEE (NEW!)                       │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │ 1. Wait 3 seconds (ensure migrations complete)             │ │
│  │ 2. Connect to tenant database                              │ │
│  │ 3. Verify role table exists (retry 3x if needed)           │ │
│  │ 4. Find Administrator role                                 │ │
│  │ 5. Parse name: "John Doe" → "John" + "Doe"                │ │
│  │ 6. Create employee record:                                 │ │
│  │    ┌─────────────────────────────────────────────────────┐ │ │
│  │    │ employees                                            │ │ │
│  │    │  id: "emp_def456"                                   │ │ │
│  │    │  userId: "user_abc123" ← LINKED TO MAIN DB USER    │ │ │
│  │    │  firstName: "John"                                  │ │ │
│  │    │  lastName: "Doe"                                    │ │ │
│  │    │  email: "owner@business.com"                        │ │ │
│  │    │  role: "Administrator"                              │ │ │
│  │    │  roleId: "role_admin" ← LINKED TO ADMIN ROLE       │ │ │
│  │    │  isActive: true                                     │ │ │
│  │    │  hiredAt: 2024-01-01T00:00:00Z                      │ │ │
│  │    └─────────────────────────────────────────────────────┘ │ │
│  │ 7. Verify employee created successfully                    │ │
│  │ 8. Disconnect from tenant database                         │ │
│  └────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│  Step 8: Return Success Response                                │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │ {                                                          │ │
│  │   success: true,                                           │ │
│  │   user: { id, email, name },                              │ │
│  │   tenant: { id, name, slug, plan, trialEndsAt }           │ │
│  │ }                                                          │ │
│  └────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│                    ✅ SIGNUP COMPLETE!                          │
│                                                                  │
│  Owner can now:                                                  │
│   ✅ Log in with email/password                                 │
│   ✅ Access full system (linked to employee)                    │
│   ✅ Has Administrator permissions                              │
│   ✅ Can manage all business operations                         │
│   ✅ Can invite other employees                                 │
└─────────────────────────────────────────────────────────────────┘
```

## 🔗 User-Employee Linkage

```
┌──────────────────────────────────────────────────────────────────┐
│                    MAIN DATABASE                                  │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │ users                                                       │  │
│  │  id: "user_abc123" ────────────────────────┐              │  │
│  │  email: "owner@business.com"                │               │  │
│  │  password: "***"                            │               │  │
│  │  name: "John Doe"                           │               │  │
│  │  role: "USER"                               │               │  │
│  └────────────────────────────────────────────│───────────────┘  │
└────────────────────────────────────────────────│──────────────────┘
                                                  │
                                                  │ LINKED VIA userId
                                                  │
┌─────────────────────────────────────────────────▼─────────────────┐
│                    TENANT DATABASE                                 │
│  ┌────────────────────────────────────────────────────────────┐   │
│  │ employees                                                   │   │
│  │  id: "emp_def456"                                          │   │
│  │  userId: "user_abc123" ◄───────────────────┐              │   │
│  │  firstName: "John"                          │               │   │
│  │  lastName: "Doe"                            │               │   │
│  │  email: "owner@business.com"                │               │   │
│  │  role: "Administrator"                      │               │   │
│  │  roleId: "role_admin" ──────────────┐      │               │   │
│  │  isActive: true                      │      │               │   │
│  │  hiredAt: 2024-01-01                 │      │               │   │
│  └──────────────────────────────────────│──────│───────────────┘   │
│                                          │      │                   │
│  ┌──────────────────────────────────────▼──────│───────────────┐   │
│  │ roles                                        │               │   │
│  │  id: "role_admin" ◄──────────────────────┐ │               │   │
│  │  name: "Administrator"                    │ │               │   │
│  │  description: "Full system access"        │ │               │   │
│  └───────────────────────────────────────────│─│───────────────┘   │
│                                               │ │                   │
│  ┌───────────────────────────────────────────▼─│───────────────┐   │
│  │ role_modules (Permissions)                  │               │   │
│  │  roleId: "role_admin" ◄─────────────────────┘              │   │
│  │  moduleId: "dashboard" → canRead: ✅ canWrite: ✅          │   │
│  │  moduleId: "pos"       → canRead: ✅ canWrite: ✅          │   │
│  │  moduleId: "products"  → canRead: ✅ canWrite: ✅          │   │
│  │  moduleId: "employees" → canRead: ✅ canWrite: ✅ canAdmin: ✅  │
│  │  ... (ALL 21 modules with ALL permissions)                 │   │
│  └────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────┘
```

## 🎯 Key Points

### 1. **Single Identity**
```
One User Account (Main DB)
    ↓
One Employee Record (Tenant DB)
    ↓
Full Administrator Access
```

### 2. **Immediate Login**
```
Before: 
  User → Manual Employee Creation → Enable Login → Link User

After: 
  User → Auto Employee Created with Login ✅
```

### 3. **Full Permissions**
```
Administrator Role Includes:
  ✅ All 21 modules
  ✅ All permissions (read, write, delete, admin)
  ✅ Can manage other employees
  ✅ Can configure system settings
```

### 4. **Error Resilience**
```
If Employee Creation Fails:
  ✅ Signup still completes
  ✅ User account created
  ✅ Tenant database ready
  ✅ Can run fix script later
  ✅ System remains operational
```

## 🧪 Verification Steps

### 1. Check User Created
```sql
-- In main database
SELECT * FROM users WHERE email = 'owner@business.com';
```

### 2. Check Employee Created
```sql
-- In tenant database
SELECT * FROM employees WHERE email = 'owner@business.com';
```

### 3. Check User-Employee Link
```sql
-- In tenant database
SELECT e.*, u.email as user_email
FROM employees e
WHERE e.userId = 'user_abc123';
```

### 4. Check Role Assignment
```sql
-- In tenant database
SELECT e.role, r.name, r.description
FROM employees e
JOIN roles r ON e.roleId = r.id
WHERE e.userId = 'user_abc123';
```

### 5. Check Permissions
```sql
-- In tenant database
SELECT m.name as module, rm.canRead, rm.canWrite, rm.canDelete, rm.canAdmin
FROM employees e
JOIN roles r ON e.roleId = r.id
JOIN role_modules rm ON rm.roleId = r.id
JOIN modules m ON m.id = rm.moduleId
WHERE e.userId = 'user_abc123';
```

## 📊 Success Metrics

### Expected Results
```
✅ User created in main database
✅ Tenant created in main database
✅ Tenant database created with all tables
✅ RBAC seeded (21 modules, 8 roles)
✅ Chart of accounts seeded (36 accounts)
✅ Owner employee created with:
   ├── Valid employee ID
   ├── Linked to user (userId set)
   ├── Administrator role assigned (roleId set)
   ├── Active status (isActive = true)
   ├── Hired date set (hiredAt = now)
   └── Full permissions (all modules, all operations)
```

## 🔧 Troubleshooting

### Issue: Employee Not Created
```bash
# Check logs for errors
# Look for: "⚠️ Error creating owner employee"

# Run fix script
npx tsx scripts/fix-missing-owner-employees-after-signup.ts
```

### Issue: Role Not Found
```bash
# Check if RBAC seeding ran
SELECT * FROM roles WHERE name = 'Administrator';

# If missing, run migration again
# Or use fix script
```

### Issue: User Not Linked
```bash
# Check userId in employee record
SELECT userId FROM employees WHERE email = 'owner@business.com';

# Should return user ID, not NULL
# If NULL, run fix script to link accounts
```

---

**Status**: ✅ FULLY IMPLEMENTED
**Version**: 1.0.1
**Last Updated**: 2024-12-07
