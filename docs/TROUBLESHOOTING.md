# 🚨 Quick Fix: Prisma Client Error

## Problem
```
Error creating payment: TypeError: Cannot read properties of undefined (reading 'create')
```

This error occurs because the dev server is using an old cached version of the Prisma client that doesn't include the new `Payment` model.

## Solution

### Step 1: Stop the Dev Server
Press `Ctrl+C` in the terminal where `npm run dev` is running.

### Step 2: Regenerate Prisma Client
```bash
npx prisma generate
```

### Step 3: Restart Dev Server
```bash
npm run dev
```

That's it! The error should be fixed.

## Alternative: Quick Restart Script

Create a file `restart-dev.ps1`:
```powershell
# Stop all node processes
Get-Process | Where-Object {$_.ProcessName -eq "node"} | Stop-Process -Force

# Regenerate Prisma
npx prisma generate

# Start dev server
npm run dev
```

Run it:
```bash
.\restart-dev.ps1
```

## Why This Happens

1. Prisma generates TypeScript types based on your schema
2. When you add a new model (like `Payment`), you need to regenerate the client
3. Running dev server caches the old client in memory
4. Restarting loads the new client with the `Payment` model

## Verify It's Fixed

After restarting, check if payment works:

1. Go to Subscription page
2. Select a plan
3. Click "Pay with Midtrans"
4. You should see the Midtrans popup (no error)

## Still Having Issues?

### Clear Node Modules and Reinstall
```bash
rm -rf node_modules
rm -rf .next
npm install
npx prisma generate
npm run dev
```

### Check Environment Variables
Make sure `.env.local` has:
```env
MIDTRANS_SERVER_KEY=SB-Mid-server-xxxxxxxxxxxxx
MIDTRANS_CLIENT_KEY=SB-Mid-client-xxxxxxxxxxxxx
NEXT_PUBLIC_MIDTRANS_CLIENT_KEY=SB-Mid-client-xxxxxxxxxxxxx
```

### Verify Database Migration Ran
```bash
npx prisma migrate status
```

If pending migrations:
```bash
npx prisma migrate dev
```

## Quick Debug Checklist

- [ ] Dev server stopped (Ctrl+C)
- [ ] Ran `npx prisma generate`
- [ ] Dev server restarted (`npm run dev`)
- [ ] Checked environment variables
- [ ] Verified database migration

Once you restart the dev server, the error will be gone! ✅
