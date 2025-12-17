# POS Device Heartbeat System

## Overview

The heartbeat system monitors the online/offline status of POS devices in real-time. Devices send periodic "heartbeat" pings to the server, and the system automatically marks devices as offline if they stop responding.

## Architecture

### Components

1. **Heartbeat API Endpoint** (`/api/tenant/pos-devices/[id]/heartbeat`)
   - Receives heartbeat pings from POS devices
   - Updates `lastHeartbeatAt` and `isOnline` status
   - Optionally validates API key for security

2. **Heartbeat Monitor** (`lib/pos-heartbeat-monitor.ts`)
   - Utility functions to check device heartbeats
   - Marks devices offline after threshold period
   - Provides statistics and offline device lists

3. **Cron Job** (`/api/cron/check-device-heartbeats`)
   - Runs every 5 minutes via Vercel Cron
   - Checks all tenants and marks inactive devices offline
   - Protected by `CRON_SECRET` environment variable

4. **UI Dashboard** (`app/dashboard/pos-devices/page.tsx`)
   - Displays online/offline status with badges
   - Shows last heartbeat timestamp
   - Real-time visual indicators (pulsing green dot)

## Setup Instructions

### 1. Environment Variables

Add to your `.env` file:

```env
# Cron job security secret (generate a random string)
CRON_SECRET=your-super-secret-random-string-here
```

**Generate a secure secret:**
```bash
# Node.js
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# Or online: https://generate-secret.vercel.app/32
```

### 2. Database Schema

The following fields are already in the `PosDevice` model:

- `isOnline: Boolean` - Current online status
- `lastHeartbeatAt: DateTime?` - Last heartbeat timestamp
- `lastActiveAt: DateTime?` - Last active timestamp
- `apiKey: String` - Device API key for authentication

### 3. Vercel Cron Configuration

The `vercel.json` file is already configured to run the heartbeat check every 5 minutes:

```json
{
  "crons": [
    {
      "path": "/api/cron/check-device-heartbeats",
      "schedule": "*/5 * * * *"
    }
  ]
}
```

### 4. Deploy to Vercel

After deployment, add the `CRON_SECRET` environment variable in Vercel Dashboard:

1. Go to your project in Vercel
2. Navigate to Settings → Environment Variables
3. Add `CRON_SECRET` with your generated secret
4. Redeploy the application

## POS Device Integration

### Sending Heartbeats

Your POS device application should send heartbeat pings every 2-3 minutes:

```typescript
// Example POS device heartbeat implementation
class POSHeartbeat {
  private deviceId: string
  private tenantId: string
  private apiKey: string
  private intervalId?: NodeJS.Timeout

  constructor(deviceId: string, tenantId: string, apiKey: string) {
    this.deviceId = deviceId
    this.tenantId = tenantId
    this.apiKey = apiKey
  }

  start(intervalMinutes = 2) {
    // Send initial heartbeat
    this.sendHeartbeat()

    // Setup recurring heartbeat
    this.intervalId = setInterval(
      () => this.sendHeartbeat(),
      intervalMinutes * 60 * 1000
    )
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId)
    }
  }

  async sendHeartbeat() {
    try {
      const response = await fetch(
        `${API_URL}/api/tenant/pos-devices/${this.deviceId}/heartbeat?tenantId=${this.tenantId}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-API-Key": this.apiKey, // Optional but recommended
          },
          body: JSON.stringify({
            ipAddress: await this.getLocalIP(), // Optional
            macAddress: await this.getMacAddress(), // Optional
          }),
        }
      )

      if (!response.ok) {
        console.error("Heartbeat failed:", response.statusText)
      } else {
        const data = await response.json()
        console.log("Heartbeat sent:", data.timestamp)
      }
    } catch (error) {
      console.error("Heartbeat error:", error)
      // Don't throw - continue trying on next interval
    }
  }

  private async getLocalIP(): Promise<string | undefined> {
    // Implementation depends on your platform
    return undefined
  }

  private async getMacAddress(): Promise<string | undefined> {
    // Implementation depends on your platform
    return undefined
  }
}

// Usage
const heartbeat = new POSHeartbeat(deviceId, tenantId, apiKey)
heartbeat.start(2) // Send heartbeat every 2 minutes

// Stop when app closes
window.addEventListener('beforeunload', () => heartbeat.stop())
```

## Configuration

### Heartbeat Timing

- **Recommended interval**: 2-5 minutes
- **Offline threshold**: 5 minutes (configured in cron job)
- **Cron check frequency**: Every 5 minutes

If a device doesn't send a heartbeat for 5 minutes, it will be marked offline on the next cron run (within 5-10 minutes total).

### Adjusting Thresholds

To change the offline threshold, edit the cron job:

```typescript
// app/api/cron/check-device-heartbeats/route.ts
const results = await checkAllTenantsHeartbeats(5) // Change this number
```

## API Endpoints

### POST `/api/tenant/pos-devices/[id]/heartbeat`

Send a heartbeat ping for a device.

**Query Parameters:**
- `tenantId` (required) - Tenant ID

**Headers:**
- `X-API-Key` (optional) - Device API key for authentication
- `Content-Type: application/json`

**Request Body:**
```json
{
  "ipAddress": "192.168.1.100",  // Optional
  "macAddress": "00:11:22:33:44:55"  // Optional
}
```

**Response:**
```json
{
  "success": true,
  "timestamp": "2025-12-17T12:34:56.789Z",
  "device": {
    "id": "device_123",
    "deviceCode": "POS01",
    "isOnline": true,
    "lastHeartbeatAt": "2025-12-17T12:34:56.789Z"
  }
}
```

### GET `/api/cron/check-device-heartbeats`

Cron job endpoint to check all devices (protected by `CRON_SECRET`).

**Headers:**
- `Authorization: Bearer YOUR_CRON_SECRET`

**Response:**
```json
{
  "success": true,
  "timestamp": "2025-12-17T12:35:00.000Z",
  "duration": "234ms",
  "summary": {
    "tenantsChecked": 5,
    "totalDevicesMarkedOffline": 2,
    "errors": 0
  },
  "results": [
    {
      "tenantId": "tenant_123",
      "tenantName": "Acme Corp",
      "devicesMarkedOffline": 1
    }
  ]
}
```

## Monitoring

### Dashboard View

The POS Devices dashboard shows:
- **Online Badge**: Green badge with pulsing dot
- **Offline Badge**: Gray badge
- **Last Heartbeat**: Relative time (e.g., "2m ago") + full timestamp

### Programmatic Monitoring

Use the monitoring utilities:

```typescript
import { getDeviceStats, getOfflineDevices } from '@/lib/pos-heartbeat-monitor'

// Get statistics
const stats = await getDeviceStats(tenantId)
console.log(stats)
// { total: 10, online: 8, offline: 2, active: 10, inactive: 0 }

// Get offline devices
const offlineDevices = await getOfflineDevices(tenantId)
console.log(offlineDevices)
// [{ id: "...", deviceCode: "POS01", lastHeartbeatAt: "...", ... }]
```

## Troubleshooting

### Devices Not Going Online

1. **Check API key**: Ensure the device is using the correct `apiKey`
2. **Verify endpoint**: Confirm the heartbeat URL is correct
3. **Check network**: Ensure the device can reach the server
4. **Review logs**: Check server logs for errors

### Devices Not Going Offline

1. **Wait for cron**: It can take up to 10 minutes (2 missed heartbeats + cron delay)
2. **Check Vercel Cron**: Verify the cron job is running in Vercel dashboard
3. **Verify CRON_SECRET**: Ensure environment variable is set correctly

### Manual Testing

Test the heartbeat endpoint manually:

```bash
# Send a test heartbeat
curl -X POST "https://your-domain.com/api/tenant/pos-devices/DEVICE_ID/heartbeat?tenantId=TENANT_ID" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: YOUR_API_KEY" \
  -d '{"ipAddress": "192.168.1.100"}'

# Test the cron job (replace with your CRON_SECRET)
curl "https://your-domain.com/api/cron/check-device-heartbeats" \
  -H "Authorization: Bearer YOUR_CRON_SECRET"
```

## Future Enhancements

- [ ] Alert notifications when critical devices go offline
- [ ] Heartbeat history tracking
- [ ] Device health metrics (latency, packet loss)
- [ ] Batch heartbeat endpoint for multiple devices
- [ ] Real-time websocket status updates
- [ ] Offline mode data sync queue

## Security Considerations

1. **API Key Validation**: The heartbeat endpoint optionally validates the device API key
2. **Cron Protection**: The cron job requires `CRON_SECRET` in Authorization header
3. **Rate Limiting**: Consider adding rate limiting for production
4. **HTTPS Only**: Always use HTTPS in production

## Related Files

- `app/api/tenant/pos-devices/[id]/heartbeat/route.ts` - Heartbeat API endpoint
- `app/api/cron/check-device-heartbeats/route.ts` - Cron job handler
- `lib/pos-heartbeat-monitor.ts` - Core monitoring utilities
- `app/dashboard/pos-devices/page.tsx` - Dashboard UI
- `vercel.json` - Cron job configuration
- `prisma/schema-tenant.prisma` - Database schema
