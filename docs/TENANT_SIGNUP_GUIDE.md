# 🚀 Tenant Signup System

## Overview
Complete self-service tenant signup system that automatically:
- Creates user account
- Creates tenant (business) with isolated database
- Sets up trial subscription (14 days)
- Auto-logs in the user
- Redirects to dashboard

## How It Works

### Step 1: Business Information
User provides:
- **Business Name** (required) - e.g., "My Coffee Shop"
- **Plan Selection** - Starter, Professional, or Enterprise

### Step 2: User Information  
User provides:
- **Full Name** (required)
- **Email** (required) - becomes login email
- **Password** (required, min 8 chars)
- **Confirm Password**

### Step 3: Account Creation
Backend automatically:
1. ✅ Validates email uniqueness
2. ✅ Validates business name (slug) uniqueness
3. ✅ Creates PostgreSQL database for tenant
4. ✅ Runs migrations on tenant database
5. ✅ Creates user in main database
6. ✅ Creates tenant in main database
7. ✅ Creates tenant membership (OWNER role)
8. ✅ Creates subscription record (14-day trial)
9. ✅ Auto-logs in the user
10. ✅ Redirects to dashboard

## API Endpoint

### POST /api/auth/signup

**Request Body:**
```json
{
  "email": "john@example.com",
  "password": "securePassword123",
  "name": "John Doe",
  "tenantName": "John's Coffee Shop",
  "plan": "STARTER"
}
```

**Success Response (201):**
```json
{
  "success": true,
  "user": {
    "id": "cm...",
    "email": "john@example.com",
    "name": "John Doe"
  },
  "tenant": {
    "id": "cm...",
    "name": "John's Coffee Shop",
    "slug": "johns-coffee-shop",
    "plan": "STARTER",
    "trialEndsAt": "2025-12-08T00:00:00.000Z"
  }
}
```

**Error Responses:**
- `400` - Validation error (missing fields, weak password, etc.)
- `400` - Email already registered
- `400` - Business name already taken
- `500` - Server error (database creation failed, etc.)

## Plans

### Starter Plan (Free Trial)
- 1 store location
- 5 team members
- 100 products
- 14-day free trial

### Professional Plan (Free Trial)
- 5 store locations
- 20 team members
- 1,000 products
- 14-day free trial

### Enterprise Plan (Free Trial)
- Unlimited stores
- 100 team members
- Unlimited products
- 14-day free trial

## Database Structure

### Per Tenant:
Each tenant gets:
- Unique PostgreSQL database
- Database name format: `tenant_{slug}_{timestamp}`
- Isolated data (products, orders, customers, etc.)
- Full schema from `prisma/schema-tenant.prisma`

### Main Database:
- User accounts
- Tenant metadata
- Subscriptions
- Tenant memberships
- Audit logs

## Testing the Signup Flow

### 1. Start Dev Server
```powershell
npm run dev
```

### 2. Navigate to Signup
Open: `http://localhost:3000/signup`

### 3. Fill in Business Info
- Business Name: "Test Coffee Shop"
- Plan: Select any plan
- Click "Continue"

### 4. Fill in User Info
- Full Name: "Test User"
- Email: "test@example.com"
- Password: "testpass123"
- Confirm Password: "testpass123"
- Click "Create Account"

### 5. Automatic Actions
- ✅ Account created
- ✅ Database `tenant_test-coffee-shop_xxxxx` created
- ✅ Logged in automatically
- ✅ Redirected to `/dashboard`

## Security Features

✅ **Password Requirements**
- Minimum 8 characters
- Hashed with bcrypt (10 salt rounds)

✅ **Email Validation**
- Must be valid email format
- Checked for uniqueness before creation

✅ **Slug Validation**
- Auto-generated from business name
- Lowercase, hyphenated
- Checked for uniqueness

✅ **Database Isolation**
- Each tenant has separate database
- No data mixing between tenants
- Full data isolation

## Trial Period

- **Duration:** 14 days
- **Start:** Immediately upon signup
- **Features:** Full access to selected plan
- **After Trial:** Status changes to EXPIRED (can be upgraded)

## Files Created/Modified

### New Files:
- ✅ `app/api/auth/signup/route.ts` - Signup API endpoint
- ✅ `components/tenant-signup-form.tsx` - Multi-step signup form

### Modified Files:
- ✅ `app/signup/page.tsx` - Updated to use TenantSignupForm

## Next Steps After Signup

Once signed up, users can:
1. Access their dashboard at `/dashboard`
2. View their tenant info at `/select-tenant`
3. Manage products, orders, customers in their POS system
4. Invite team members
5. Upgrade their plan before trial ends

## Troubleshooting

### "Email already registered"
- User already exists with that email
- Try different email or use login

### "Business name already taken"
- Another tenant already using that name
- Choose a different business name

### "Failed to create business database"
- PostgreSQL connection issue
- Check `MASTER_DATABASE_URL` in `.env`
- Ensure PostgreSQL is running

### Account created but login failed
- User can manually login at `/login`
- Database might have timeout issue
- Check NextAuth configuration

## Environment Variables Required

```env
# Main database
MAIN_DATABASE_URL="postgresql://user:pass@localhost:5432/pos_saas_main"

# Master database (for creating tenant databases)
MASTER_DATABASE_URL="postgresql://user:pass@localhost:5432/postgres"

# NextAuth
NEXTAUTH_SECRET="your-secret-key"
NEXTAUTH_URL="http://localhost:3000"
```

## Database Permissions

The PostgreSQL user needs:
- CREATE DATABASE permission
- GRANT permission on new databases
- Full access to main database

Grant permissions:
```sql
ALTER USER saas CREATEDB;
```

## Success! 🎉

Your tenant signup system is now fully functional and ready for production use!

Users can now:
- Self-register with their business
- Get their own isolated database
- Start using the POS system immediately
- Invite team members
- Manage their subscription
