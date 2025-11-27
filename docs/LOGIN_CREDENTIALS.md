# 🔐 Login Credentials

## Admin User
Use these credentials to log in:

**Email:** `admin@possaas.com`  
**Password:** `admin123`

## What Changed

✅ **Fixed NextAuth Configuration**
- Removed mock authentication
- Connected to real PostgreSQL database via Prisma
- Added user role to session
- Added proper error handling

✅ **Database Authentication Flow**
1. User submits email and password
2. NextAuth queries the `users` table in main database
3. Compares password with bcrypt hash
4. Creates JWT session with user ID and role
5. Returns session to client

## Features Now Working

- ✅ Real database authentication
- ✅ Password hashing with bcrypt
- ✅ User role included in session (SUPER_ADMIN, ADMIN, USER)
- ✅ Active user check (isActive field)
- ✅ Protected routes via middleware
- ✅ Logout functionality

## Login Flow

1. Go to: `http://localhost:3000/login`
2. Enter: `admin@possaas.com` / `admin123`
3. Click "Login"
4. Redirects to: `/dashboard`

## Testing Other Features

### Admin Panel
- URL: `http://localhost:3000/admin`
- Only accessible by ADMIN or SUPER_ADMIN roles
- Manage all tenants

### Tenant Selection
- URL: `http://localhost:3000/select-tenant`
- Shows all tenants user has access to
- Switch between tenants

### API Endpoints

**Get User Tenants:**
```
GET /api/tenants
Headers: Cookie with session token
```

**Admin - Get All Tenants:**
```
GET /api/admin/tenants
Headers: Cookie with session token (admin only)
```

## Session Data Structure

After login, your session contains:
```typescript
{
  user: {
    id: "cmicumkcm0000ikuunub6izmc",
    email: "admin@possaas.com",
    name: "Super Admin",
    role: "SUPER_ADMIN"
  }
}
```

## Next Steps

1. **Start Dev Server:** `npm run dev`
2. **Navigate to:** `http://localhost:3000`
3. **Click "Sign In"** or go to `/login`
4. **Use credentials above**
5. **Test the dashboard and admin panel**

## Troubleshooting

### "Invalid email or password"
- Check database connection in `.env`
- Verify user exists: `npx prisma studio`
- Check password is correct: `admin123`

### Session not persisting
- Clear browser cookies
- Check NEXTAUTH_SECRET in `.env`
- Restart dev server

### Database connection error
- Verify PostgreSQL is running
- Check MAIN_DATABASE_URL in `.env`
- Test connection: `npx prisma db push`

## Security Notes

⚠️ **For Production:**
- Change admin password immediately
- Use strong passwords (16+ characters)
- Enable 2FA
- Set up proper email verification
- Use HTTPS only
- Rotate NEXTAUTH_SECRET regularly
