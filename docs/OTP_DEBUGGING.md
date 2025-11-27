# OTP Store Debugging Guide

## Issue: OTP Not Found or Expired

This happens when the in-memory OTP store is cleared between sending and verifying the OTP.

### Why This Happens in Development

1. **Next.js Hot Reload**: When you save a file, Next.js reloads modules, clearing the in-memory Map
2. **Server Restart**: Stopping and starting the dev server clears all memory
3. **Module Reload**: Importing the store multiple times can create separate instances

### Debug Tools Added

#### 1. Debug Endpoint
Visit: `http://localhost:3000/api/auth/debug-otp`

Shows:
- Store size
- All stored emails
- OTP codes (development only)
- Expiration times
- Current time

#### 2. Console Logs

**Send OTP logs:**
```
🗄️  OTP Store initialized at [time]
🔐 OTP sent to user@example.com: 123456
📦 OTP Store size: 1
⏰ OTP expires at: [time]
```

**Verify OTP logs:**
```
🔍 Checking OTP for email: user@example.com
📦 OTP Store size: 1
📧 Emails in store: [ 'user@example.com' ]
✅ Found OTP for user@example.com
⏰ Current time: [time]
⏰ Expires at: [time]
```

### How to Test Without Issues

**Option 1: No Edits During Test**
1. Start dev server
2. Complete entire signup flow (send → verify)
3. Don't save any files until complete
4. Don't restart server

**Option 2: Use Debug Endpoint**
1. Send OTP via signup form
2. Check `http://localhost:3000/api/auth/debug-otp`
3. Verify OTP is stored
4. If store is empty, resend OTP
5. Enter OTP immediately

**Option 3: Build and Run Production**
```powershell
npm run build
npm start
```
Production mode doesn't have hot reload, so store persists.

### Production Solution

For production, replace the in-memory Map with Redis:

```typescript
// lib/otp-store.ts
import { Redis } from 'ioredis'

const redis = new Redis(process.env.REDIS_URL)

export async function setOTP(email: string, data: OTPData) {
  await redis.setex(
    `otp:${email}`,
    600, // 10 minutes
    JSON.stringify(data)
  )
}

export async function getOTP(email: string) {
  const data = await redis.get(`otp:${email}`)
  return data ? JSON.parse(data) : null
}

export async function deleteOTP(email: string) {
  await redis.del(`otp:${email}`)
}
```

### Quick Workaround

If you keep hitting this issue, temporarily increase OTP expiration:

```typescript
// app/api/auth/send-otp/route.ts
const expiresAt = Date.now() + 30 * 60 * 1000 // 30 minutes instead of 10
```

Or disable hot reload temporarily:
```bash
# In package.json scripts
"dev": "next dev --turbo=false"
```

### Verification Checklist

Before reporting issues:
- [ ] Check debug endpoint shows OTP in store
- [ ] Check console shows "OTP Store size: 1" or more
- [ ] Check email matches exactly (case-sensitive)
- [ ] Check OTP hasn't expired (10 minutes)
- [ ] Check no files were saved between send and verify
- [ ] Check server wasn't restarted
- [ ] Try the flow in production build

### Files Modified

- `lib/otp-store.ts` - Added initialization log
- `app/api/auth/send-otp/route.ts` - Added debug logs
- `app/api/auth/verify-otp/route.ts` - Added debug logs
- `app/api/auth/debug-otp/route.ts` - New debug endpoint
