# 📋 Quick Start Guide - Tenant Signup

## Try It Now!

### Method 1: New Tenant Signup

1. **Go to Signup Page**
   ```
   http://localhost:3000/signup
   ```

2. **Step 1: Business Details**
   - Business Name: `Demo Coffee Shop`
   - Plan: Select `Starter` (or any plan)
   - Click **"Continue"**

3. **Step 2: Your Account**
   - Full Name: `Demo User`
   - Email: `demo@coffeeshop.com`
   - Password: `demo12345`
   - Confirm Password: `demo12345`
   - Click **"Create Account"**

4. **Success!**
   - ✅ Account created
   - ✅ Database created
   - ✅ Auto-logged in
   - ✅ Redirected to dashboard

### Method 2: Existing Admin Account

Already have the admin account? Just login:
- Email: `admin@possaas.com`
- Password: `admin123`

## Signup Flow Visualization

```
┌─────────────────────────────────────────────┐
│  STEP 1: Business Information               │
├─────────────────────────────────────────────┤
│                                             │
│  Business Name: [_____________________]     │
│                                             │
│  Select Plan:   [v Starter          ]       │
│                 • 1 store                   │
│                 • 5 users                   │
│                 • 100 products              │
│                                             │
│  [ Continue → ]                             │
│                                             │
└─────────────────────────────────────────────┘
              ↓
┌─────────────────────────────────────────────┐
│  STEP 2: Your Account                       │
├─────────────────────────────────────────────┤
│  Business: Demo Coffee Shop • Plan: Starter │
│                                             │
│  Full Name:  [_____________________]        │
│  Email:      [_____________________]        │
│  Password:   [_____________________]        │
│  Confirm:    [_____________________]        │
│                                             │
│  [ ← Back ]  [ Create Account ]             │
│                                             │
└─────────────────────────────────────────────┘
              ↓
┌─────────────────────────────────────────────┐
│  ✅ Success!                                 │
├─────────────────────────────────────────────┤
│  • User account created                     │
│  • Database: tenant_demo-coffee-shop_...    │
│  • Trial: 14 days                           │
│  • Auto-logged in                           │
│  • Redirecting to dashboard...              │
└─────────────────────────────────────────────┘
              ↓
┌─────────────────────────────────────────────┐
│  📊 DASHBOARD                                │
├─────────────────────────────────────────────┤
│  Welcome to your POS system!                │
│                                             │
│  Trial ends: December 8, 2025               │
│                                             │
│  Quick Actions:                             │
│  • Add Products                             │
│  • Invite Team Members                      │
│  • Process First Sale                       │
│  • Upgrade Plan                             │
└─────────────────────────────────────────────┘
```

## What Gets Created Behind the Scenes

```
User clicks "Create Account"
        ↓
API: POST /api/auth/signup
        ↓
┌──────────────────────────────────────┐
│ 1. Validate Input                    │
│    ✓ Check email format              │
│    ✓ Check password length           │
│    ✓ Check business name             │
└──────────────────────────────────────┘
        ↓
┌──────────────────────────────────────┐
│ 2. Check Uniqueness                  │
│    ✓ Email not already used          │
│    ✓ Business slug available         │
└──────────────────────────────────────┘
        ↓
┌──────────────────────────────────────┐
│ 3. Create Tenant Database            │
│    • Database: tenant_slug_timestamp │
│    • Run migrations                  │
│    • Get connection URL              │
└──────────────────────────────────────┘
        ↓
┌──────────────────────────────────────┐
│ 4. Database Transaction              │
│    INSERT INTO users (...)           │
│    INSERT INTO tenants (...)         │
│    INSERT INTO tenant_members (...)  │
│    INSERT INTO subscriptions (...)   │
└──────────────────────────────────────┘
        ↓
┌──────────────────────────────────────┐
│ 5. Response                          │
│    Status: 201 Created               │
│    Body: { user, tenant }            │
└──────────────────────────────────────┘
        ↓
Frontend: Auto-login with NextAuth
        ↓
Redirect: /dashboard
```

## Database Structure After Signup

### Main Database Tables:

**users:**
```
id    | email              | name       | role | isActive
------|-------------------|------------|------|----------
cm... | demo@coffee.com   | Demo User  | USER | true
```

**tenants:**
```
id    | name           | slug            | status | plan    | ownerId
------|----------------|-----------------|--------|---------|--------
cm... | Demo Coffee... | demo-coffee-... | TRIAL  | STARTER | cm...
```

**tenant_members:**
```
id    | tenantId | userId | role  | status
------|----------|--------|-------|--------
cm... | cm...    | cm...  | OWNER | ACTIVE
```

**subscriptions:**
```
id    | tenantId | plan    | status | amount | trialEndsAt
------|----------|---------|--------|--------|-------------
cm... | cm...    | STARTER | ACTIVE | 0.00   | 2025-12-08
```

### New Tenant Database:
```
tenant_demo-coffee-shop_1732434000000
    ├── stores
    ├── products
    ├── customers
    ├── orders
    ├── order_items
    └── inventory
```

## Testing Different Scenarios

### ✅ Successful Signup
```
Business: "Test Store"
Email: "test@example.com"
Password: "test12345"
Result: ✅ Success → Dashboard
```

### ❌ Email Already Exists
```
Email: "admin@possaas.com" (already exists)
Result: ❌ "Email already registered"
```

### ❌ Business Name Taken
```
Business: Same as existing tenant
Result: ❌ "Business name already taken"
```

### ❌ Weak Password
```
Password: "test" (too short)
Result: ❌ "Password must be at least 8 characters"
```

### ❌ Passwords Don't Match
```
Password: "test12345"
Confirm: "test123456"
Result: ❌ "Passwords do not match"
```

## Verify Signup Success

### Check in Browser:
1. After signup, should see dashboard
2. User menu shows your email
3. Can access `/select-tenant` to see your tenant

### Check in Database:
```sql
-- Your new user
SELECT * FROM users ORDER BY createdAt DESC LIMIT 1;

-- Your new tenant
SELECT * FROM tenants ORDER BY createdAt DESC LIMIT 1;

-- Your membership
SELECT * FROM tenant_members ORDER BY createdAt DESC LIMIT 1;

-- Your subscription
SELECT * FROM subscriptions ORDER BY createdAt DESC LIMIT 1;
```

### Check Tenant Database:
```bash
# List all databases
psql -U saas -l | grep tenant_

# Connect to tenant database
psql -U saas -d tenant_demo-coffee-shop_1732434000000

# List tables
\dt
```

## Common Issues & Solutions

### Issue: "Failed to create business database"
**Solution:** Check PostgreSQL user has CREATEDB permission:
```sql
ALTER USER saas CREATEDB;
```

### Issue: "Email already registered"
**Solution:** Use a different email or login with existing account

### Issue: Auto-login fails
**Solution:** Check NEXTAUTH_SECRET in `.env`, manually login at `/login`

### Issue: Redirect fails
**Solution:** Check middleware.ts and NextAuth configuration

## Next Steps After Signup

1. **Explore Dashboard**
   - View your business info
   - Check trial period

2. **Add Products**
   - Create your first product
   - Set up inventory

3. **Invite Team**
   - Add team members
   - Assign roles

4. **Process Sale**
   - Test POS functionality
   - Process first order

5. **Upgrade Plan**
   - Before trial ends
   - Choose suitable plan

## Support

Need help?
- Check `TENANT_SIGNUP_GUIDE.md` for detailed docs
- Check `SIGNUP_IMPLEMENTATION_COMPLETE.md` for technical details
- Review logs in terminal for errors

---

**🎉 You're all set! Start building your POS business today!**
