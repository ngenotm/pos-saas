# Next-Auth "Failed to Fetch" Error - Troubleshooting Guide

## 🐛 Error Details

```
[next-auth][error][CLIENT_FETCH_ERROR] 
Failed to fetch
url: "/api/auth/session"
```

This error occurs when the Next-Auth client cannot connect to the session API endpoint.

## ✅ Fixes Applied

### 1. Enhanced Error Handling in JWT Callback

**File:** `app/api/auth/[...nextauth]/route.ts`

**Added try-catch around tenant membership fetch:**
```typescript
async jwt({ token, user }) {
  if (user) {
    token.id = user.id
    token.role = user.role
    
    try {
      // Fetch tenant membership
      const membership = await mainPrisma.tenantMember.findFirst({
        where: { userId: user.id },
        include: { tenant: true },
      })
      
      if (membership) {
        token.tenantId = membership.tenantId
        token.tenantRole = membership.role
      }
    } catch (error) {
      console.error("Error fetching tenant membership:", error)
      // Continue without tenant info rather than failing the entire auth
    }
  }
  return token
}
```

### 2. Added Debug Mode

**Added:**
```typescript
session: {
  strategy: "jwt",
  maxAge: 30 * 24 * 60 * 60, // 30 days
},
secret: process.env.NEXTAUTH_SECRET,
debug: process.env.NODE_ENV === 'development', // ✅ Shows detailed logs in dev
```

### 3. Created Health Check Endpoint

**File:** `app/api/health/route.ts`

Simple endpoint to verify API routes are accessible:
```typescript
GET /api/health
// Returns: { status: 'ok', timestamp: '...', message: 'API is running' }
```

## 🔍 Common Causes & Solutions

### 1. Database Connection Issues

**Symptom:** Error occurs during JWT callback when fetching tenant membership

**Solution:**
- Check database connection string in `.env.local`
- Verify database is running
- Check Prisma client is generated: `npx prisma generate`

**Test:**
```bash
# Check database connection
psql -U postgres -d saas_pos_main -c "SELECT 1"
```

### 2. Missing Environment Variables

**Required variables in `.env.local`:**
```env
NEXTAUTH_SECRET=your-super-secret-key-change-this-in-production-min-32-chars
NEXTAUTH_URL=http://localhost:3000
DATABASE_URL=postgresql://...
```

**Verify:**
```bash
# Check environment variables are loaded
echo $NEXTAUTH_SECRET
echo $NEXTAUTH_URL
```

### 3. Server Not Running or Port Conflict

**Check if Next.js dev server is running:**
```bash
# Should show process on port 3000
netstat -ano | findstr :3000
```

**Restart dev server:**
```bash
npm run dev
# or
pnpm dev
```

### 4. Browser Cache Issues

**Clear browser data:**
1. Open DevTools (F12)
2. Go to Application tab
3. Clear Storage → Clear site data
4. Hard refresh (Ctrl+Shift+R)

### 5. CORS or Network Issues

**Check if API routes are accessible:**
```bash
# Test health check
curl http://localhost:3000/api/health

# Test NextAuth provider endpoint
curl http://localhost:3000/api/auth/providers
```

## 🧪 Testing Steps

### Step 1: Verify API is Running
```bash
# Open browser or use curl
curl http://localhost:3000/api/health
# Should return: {"status":"ok","timestamp":"...","message":"API is running"}
```

### Step 2: Check NextAuth Endpoints
```bash
# Providers endpoint
curl http://localhost:3000/api/auth/providers
# Should return: {"credentials":{...}}

# CSRF token endpoint
curl http://localhost:3000/api/auth/csrf
# Should return: {"csrfToken":"..."}
```

### Step 3: Check Browser Console
Open browser DevTools (F12) and check:
- **Console tab:** Look for detailed error messages
- **Network tab:** Check if `/api/auth/session` request is being made
  - Status code (should be 200)
  - Response data
  - Request headers

### Step 4: Check Server Logs
Look at your terminal where `npm run dev` is running:
- Any error messages?
- Database connection errors?
- JWT callback errors?

## 🔧 Quick Fixes

### Fix 1: Restart Development Server
```bash
# Stop server (Ctrl+C)
# Clear Next.js cache
rm -rf .next
# Restart
npm run dev
```

### Fix 2: Regenerate Prisma Client
```bash
npx prisma generate
npx prisma generate --schema=./prisma/schema-tenant.prisma
```

### Fix 3: Check Database Connection
```bash
# Test main database
npx prisma db pull

# Check if migrations are applied
npx prisma migrate status
```

### Fix 4: Verify Environment Variables
```typescript
// Add temporary log in route.ts to verify
console.log('NEXTAUTH_SECRET exists:', !!process.env.NEXTAUTH_SECRET)
console.log('NEXTAUTH_URL:', process.env.NEXTAUTH_URL)
console.log('DATABASE_URL exists:', !!process.env.DATABASE_URL)
```

## 📋 Debugging Checklist

- [ ] Development server is running (`npm run dev`)
- [ ] Port 3000 is not blocked by firewall
- [ ] `/api/health` endpoint returns 200 OK
- [ ] `/api/auth/providers` returns provider config
- [ ] `NEXTAUTH_SECRET` is set in `.env.local`
- [ ] `NEXTAUTH_URL` is set to `http://localhost:3000`
- [ ] Database is running and accessible
- [ ] Prisma client is generated
- [ ] Browser cache is cleared
- [ ] No CORS errors in console
- [ ] Server logs show no errors

## 🔍 Advanced Debugging

### Enable Verbose Logging

Add to `app/api/auth/[...nextauth]/route.ts`:
```typescript
export const authOptions: NextAuthOptions = {
  debug: true, // ✅ Already added
  logger: {
    error(code, metadata) {
      console.error('[NextAuth Error]', code, metadata)
    },
    warn(code) {
      console.warn('[NextAuth Warn]', code)
    },
    debug(code, metadata) {
      console.log('[NextAuth Debug]', code, metadata)
    }
  },
  // ... rest of config
}
```

### Check Session Strategy

Verify JWT strategy is working:
```typescript
// In your component
import { useSession } from 'next-auth/react'

export default function Component() {
  const { data: session, status } = useSession()
  
  console.log('Session status:', status) // 'loading' | 'authenticated' | 'unauthenticated'
  console.log('Session data:', session)
  
  // ...
}
```

### Test Direct API Call

```typescript
// In browser console
fetch('/api/auth/session')
  .then(r => r.json())
  .then(data => console.log('Session:', data))
  .catch(err => console.error('Error:', err))
```

## 🚨 Critical Issues

### Database Query Timeout

If the JWT callback takes too long:
```typescript
// Add timeout to tenant membership fetch
const membershipPromise = mainPrisma.tenantMember.findFirst({
  where: { userId: user.id },
  include: { tenant: true },
})

const membership = await Promise.race([
  membershipPromise,
  new Promise((_, reject) => 
    setTimeout(() => reject(new Error('Timeout')), 5000)
  )
])
```

### Too Many Database Connections

Check active connections:
```sql
SELECT count(*) FROM pg_stat_activity WHERE state = 'active';
```

Solution:
```typescript
// Add connection pool limit in prisma/schema.prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
  connectionLimit = 10
}
```

## 📚 Related Files

- `app/api/auth/[...nextauth]/route.ts` - NextAuth configuration
- `app/api/health/route.ts` - Health check endpoint
- `.env.local` - Environment variables
- `lib/prisma-main.ts` - Main Prisma client

## 🎯 Expected Behavior After Fix

1. **Console logs in development:**
   ```
   [NextAuth Debug] session callback called
   [NextAuth Debug] jwt callback called
   ```

2. **Browser DevTools Network:**
   ```
   GET /api/auth/session → 200 OK
   Response: {"user":{"id":"...","email":"...","name":"..."},...}
   ```

3. **No errors in terminal or console**

4. **Session loads successfully in components**

## 📞 Still Having Issues?

1. Check full error stack trace in console
2. Verify database connection string format
3. Check if other API routes work (`/api/health`)
4. Try different browser or incognito mode
5. Check server logs for specific error messages

---

**Last Updated:** December 18, 2025  
**Status:** ✅ Enhanced error handling and debugging  
**Impact:** Critical - Affects user authentication
