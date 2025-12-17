# 🚀 Quick Start: POS Heartbeat System

## ✅ What's Been Implemented

The complete POS device heartbeat monitoring system has been implemented and is ready to use!

## 🔧 Setup (Required)

### Step 1: Add Environment Variable

Add this to your `.env.local` file:

```env
CRON_SECRET=<generate-a-random-secret>
```

**Generate a secure secret:**
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Step 2: Deploy to Vercel (Production)

1. Push your code to GitHub
2. Deploy via Vercel
3. In Vercel Dashboard:
   - Go to **Settings → Environment Variables**
   - Add `CRON_SECRET` with your generated secret
   - Redeploy

The cron job will automatically run every 5 minutes!

## 📖 How to Use

### View Device Status

1. Go to **Dashboard → POS Devices**
2. You'll see:
   - 🟢 **Online** badge (green, pulsing) for active devices
   - ⚫ **Offline** badge (gray) for inactive devices
   - **Last Heartbeat** column showing when device last checked in

### Integrate with POS Devices

See the example client implementation in:
- `docs/pos-heartbeat-client-example.ts`

Basic usage:
```typescript
const heartbeat = new POSHeartbeat({
  deviceId: 'your-device-id',
  tenantId: 'your-tenant-id',
  apiKey: 'your-api-key',
  apiBaseUrl: 'https://your-domain.com',
})

heartbeat.start() // Sends heartbeat every 2 minutes
```

## 📚 Full Documentation

- **Complete Guide**: `docs/POS_HEARTBEAT_SYSTEM.md`
- **Implementation Summary**: `docs/POS_HEARTBEAT_IMPLEMENTATION_SUMMARY.md`
- **Client Example**: `docs/pos-heartbeat-client-example.ts`

## 🧪 Test It

### Local Testing

```bash
# Test heartbeat endpoint
curl -X POST "http://localhost:3000/api/tenant/pos-devices/DEVICE_ID/heartbeat?tenantId=TENANT_ID" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: YOUR_API_KEY" \
  -d '{"ipAddress": "192.168.1.100"}'

# Test cron job (after setting CRON_SECRET)
curl "http://localhost:3000/api/cron/check-device-heartbeats" \
  -H "Authorization: Bearer YOUR_CRON_SECRET"
```

## 🎯 What Happens Now

1. **POS devices send heartbeats** every 2-3 minutes to `/api/tenant/pos-devices/[id]/heartbeat`
2. **Server updates status** - marks device as online, records timestamp
3. **Cron job runs** every 5 minutes - marks devices offline if no heartbeat in last 5 minutes
4. **Dashboard shows status** - real-time online/offline badges with last heartbeat time

## ⏱️ Timing

- **Heartbeat Interval**: 2-3 minutes (recommended for POS devices)
- **Offline Detection**: 5 minutes of no heartbeat
- **Cron Frequency**: Every 5 minutes
- **Max Offline Detection Time**: 5-10 minutes

## 🆘 Troubleshooting

**Devices not going online?**
- Check API key is correct
- Verify heartbeat endpoint URL
- Check network connectivity
- Review server logs

**Devices not going offline?**
- Wait 5-10 minutes (2 missed heartbeats + cron delay)
- Verify Vercel cron is running
- Check `CRON_SECRET` is set correctly

**Need more help?**
See `docs/POS_HEARTBEAT_SYSTEM.md` for detailed troubleshooting.

## 📁 Files Created

- ✅ `app/api/tenant/pos-devices/[id]/heartbeat/route.ts` - Heartbeat endpoint
- ✅ `lib/pos-heartbeat-monitor.ts` - Monitoring utilities
- ✅ `app/api/cron/check-device-heartbeats/route.ts` - Cron job
- ✅ `vercel.json` - Cron configuration
- ✅ Updated `app/dashboard/pos-devices/page.tsx` - UI with status badges
- ✅ Documentation files in `docs/`

## 🎉 You're All Set!

Just add the `CRON_SECRET` environment variable and you're ready to go!
