# POS Device Heartbeat & Instruction System

## Overview

This document describes the complete heartbeat and instruction system that enables remote management of POS devices. The system allows the API server to send commands/instructions to POS devices, which are received during periodic heartbeat calls.

## System Architecture

### Core Components

1. **Heartbeat Endpoint** - `POST /api/pos/v1/devices/heartbeat`
2. **Instruction Management API** - `/api/tenant/pos-devices/[id]/instructions`
3. **Database Schema** - `PosDeviceInstruction` model
4. **Automatic Cleanup** - Cron job for expired instructions

### How It Works

```
┌─────────────┐              ┌─────────────┐              ┌─────────────┐
│  POS Device │              │  API Server │              │  Admin UI   │
└──────┬──────┘              └──────┬──────┘              └──────┬──────┘
       │                             │                             │
       │  1. Send Heartbeat          │                             │
       │ (every 30-60s)              │                             │
       ├────────────────────────────>│                             │
       │                             │                             │
       │  2. Return Instructions     │                             │
       │  (PENDING status)           │                             │
       │<────────────────────────────┤                             │
       │                             │                             │
       │  3. Acknowledge Instruction │                             │
       ├────────────────────────────>│                             │
       │                             │                             │
       │  4. Execute Instruction     │                             │
       │  (SYNC, RESTART, etc.)      │                             │
       │                             │                             │
       │  5. Report Completion       │                             │
       │  or Failure                 │                             │
       ├────────────────────────────>│                             │
       │                             │                             │
       │                             │  6. Admin creates new       │
       │                             │     instruction             │
       │                             │<────────────────────────────┤
       │                             │                             │
       │  7. Next Heartbeat          │                             │
       │  receives new instruction   │                             │
       ├────────────────────────────>│                             │
       │<────────────────────────────┤                             │
```

## Database Schema

### PosDeviceInstruction Model

```prisma
model PosDeviceInstruction {
  id              String   @id @default(cuid())
  deviceId        String
  device          PosDevice @relation(fields: [deviceId], references: [id], onDelete: Cascade)
  
  // Instruction details
  instructionType String   // SYNC, RESTART, UPDATE_CONFIG, CLEAR_CACHE, PRINT_REPORT, CLOSE_SHIFT, SHOW_MESSAGE
  priority        String   @default("NORMAL") // LOW, NORMAL, HIGH, CRITICAL
  status          String   @default("PENDING") // PENDING, ACKNOWLEDGED, COMPLETED, FAILED, CANCELLED
  payload         Json?    // Additional instruction data
  
  // Tracking
  createdBy       String?  // User who created instruction
  createdAt       DateTime @default(now())
  acknowledgedAt  DateTime?
  completedAt     DateTime?
  failedAt        DateTime?
  
  // Results
  result          Json?    // Execution result from device
  errorMessage    String?  // Error if failed
  expiresAt       DateTime? // Instruction expiry
  
  @@index([deviceId, status])
  @@index([deviceId, createdAt])
  @@index([status, expiresAt])
  @@map("pos_device_instructions")
}
```

### Instruction Types

| Type | Description | Payload Example |
|------|-------------|-----------------|
| `SYNC` | Force master data sync | `{ fullSync: true }` |
| `RESTART` | Restart POS application | `{ reason: "Update applied" }` |
| `UPDATE_CONFIG` | Update device settings | `{ config: {...} }` |
| `CLEAR_CACHE` | Clear local cached data | `{ cacheTypes: ["products", "customers"] }` |
| `PRINT_REPORT` | Print specific reports | `{ reportType: "Z_REPORT", date: "2024-01-15" }` |
| `CLOSE_SHIFT` | Force shift closure | `{ shiftId: "xxx" }` |
| `SHOW_MESSAGE` | Display message to user | `{ title: "Alert", message: "...", severity: "warning" }` |

### Priority Levels

- **CRITICAL** - Execute immediately (e.g., security updates, emergency shutdown)
- **HIGH** - Execute soon (e.g., mandatory sync, config update)
- **NORMAL** - Execute when convenient (default)
- **LOW** - Execute when idle (e.g., cleanup tasks)

Instructions are returned in priority order (CRITICAL first, LOW last).

### Status Flow

```
PENDING → ACKNOWLEDGED → COMPLETED
                      ↘ FAILED
                      ↘ CANCELLED (by admin or expiry)
```

1. **PENDING** - Instruction created, waiting for device to receive it
2. **ACKNOWLEDGED** - Device received the instruction
3. **COMPLETED** - Device successfully executed the instruction
4. **FAILED** - Device failed to execute the instruction
5. **CANCELLED** - Instruction cancelled by admin or expired

## API Endpoints

### 1. Heartbeat Endpoint (POS Device)

**POST** `/api/pos/v1/devices/heartbeat?tenantId={tenantId}`

**Authentication:** Requires `X-API-Key` header with device API key

**Request Body:**
```json
{
  "timestamp": "2024-01-15T10:30:00Z",
  "isOnline": true,
  "pendingSyncCount": 5,
  "lastSyncAt": "2024-01-15T09:00:00Z",
  "acknowledgeInstructions": ["inst_123"], // IDs to acknowledge
  "completeInstructions": [
    {
      "id": "inst_456",
      "result": { "syncedRecords": 150 }
    }
  ],
  "failInstructions": [
    {
      "id": "inst_789",
      "error": "Failed to connect to printer"
    }
  ]
}
```

**Response:**
```json
{
  "success": true,
  "serverTime": "2024-01-15T10:30:05Z",
  "configurationChanged": false,
  "forceSync": false,
  "hasInstructions": true,
  "instructions": [
    {
      "id": "inst_new",
      "instructionType": "SYNC",
      "priority": "HIGH",
      "status": "PENDING",
      "payload": { "fullSync": true },
      "createdAt": "2024-01-15T10:29:00Z",
      "expiresAt": "2024-01-15T11:29:00Z"
    }
  ]
}
```

**Features:**
- Updates device `lastHeartbeatAt` and `isOnline` status
- Processes instruction acknowledgments, completions, and failures
- Cancels expired instructions
- Returns pending instructions sorted by priority
- CORS enabled for cross-origin requests

### 2. Create Instruction (Admin)

**POST** `/api/tenant/pos-devices/{deviceId}/instructions`

**Authentication:** Requires user session

**Request Body:**
```json
{
  "instructionType": "SYNC",
  "priority": "HIGH",
  "payload": {
    "fullSync": true,
    "reason": "Manual refresh requested"
  },
  "expiresInMinutes": 30
}
```

**Response:**
```json
{
  "success": true,
  "instruction": {
    "id": "inst_abc123",
    "deviceId": "dev_xyz",
    "instructionType": "SYNC",
    "priority": "HIGH",
    "status": "PENDING",
    "payload": { "fullSync": true },
    "createdBy": "user_123",
    "createdAt": "2024-01-15T10:30:00Z",
    "expiresAt": "2024-01-15T11:00:00Z"
  },
  "device": {
    "id": "dev_xyz",
    "deviceCode": "POS01",
    "deviceName": "Main Counter",
    "isOnline": true,
    "lastHeartbeatAt": "2024-01-15T10:29:45Z"
  }
}
```

**Validation:**
- `instructionType` must be one of: SYNC, RESTART, UPDATE_CONFIG, CLEAR_CACHE, PRINT_REPORT, CLOSE_SHIFT, SHOW_MESSAGE
- `priority` must be one of: LOW, NORMAL, HIGH, CRITICAL
- `expiresInMinutes` defaults to 30 if not provided
- Device must exist and belong to tenant

### 3. Get Instruction History (Admin)

**GET** `/api/tenant/pos-devices/{deviceId}/instructions?status=PENDING&limit=50&offset=0`

**Authentication:** Requires user session

**Query Parameters:**
- `status` (optional) - Filter by status
- `limit` (optional) - Results per page (default: 50, max: 100)
- `offset` (optional) - Pagination offset (default: 0)

**Response:**
```json
{
  "success": true,
  "instructions": [
    {
      "id": "inst_123",
      "instructionType": "SYNC",
      "priority": "NORMAL",
      "status": "COMPLETED",
      "payload": { "fullSync": false },
      "createdBy": "user_456",
      "createdAt": "2024-01-15T09:00:00Z",
      "acknowledgedAt": "2024-01-15T09:00:15Z",
      "completedAt": "2024-01-15T09:01:30Z",
      "result": { "syncedRecords": 150 },
      "expiresAt": "2024-01-15T09:30:00Z"
    }
  ],
  "device": {
    "id": "dev_xyz",
    "deviceCode": "POS01",
    "deviceName": "Main Counter",
    "isOnline": true,
    "lastHeartbeatAt": "2024-01-15T10:29:45Z"
  },
  "pagination": {
    "total": 125,
    "limit": 50,
    "offset": 0,
    "hasMore": true
  }
}
```

### 4. Cancel Instruction (Admin)

**PATCH** `/api/tenant/pos-devices/{deviceId}/instructions?instructionId={instructionId}`

**Authentication:** Requires user session

**Response:**
```json
{
  "success": true,
  "instruction": {
    "id": "inst_123",
    "status": "CANCELLED",
    "errorMessage": "Cancelled by user",
    "failedAt": "2024-01-15T10:30:00Z"
  }
}
```

**Validation:**
- Can only cancel instructions with status PENDING or ACKNOWLEDGED
- Instruction must belong to the specified device

## POS Client Implementation

### Heartbeat Loop (Pseudo-code)

```typescript
class POSHeartbeatManager {
  private intervalSeconds = 30
  private pendingResults: InstructionResult[] = []
  
  async startHeartbeat() {
    setInterval(async () => {
      await this.sendHeartbeat()
    }, this.intervalSeconds * 1000)
  }
  
  async sendHeartbeat() {
    try {
      const response = await fetch(`${API_URL}/pos/v1/devices/heartbeat?tenantId=${TENANT_ID}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': this.apiKey,
        },
        body: JSON.stringify({
          timestamp: new Date().toISOString(),
          isOnline: true,
          pendingSyncCount: this.getPendingSyncCount(),
          lastSyncAt: this.lastSyncAt?.toISOString(),
          acknowledgeInstructions: this.getAcknowledgedIds(),
          completeInstructions: this.getCompletedResults(),
          failInstructions: this.getFailedResults(),
        }),
      })
      
      const data = await response.json()
      
      if (data.hasInstructions) {
        for (const instruction of data.instructions) {
          await this.processInstruction(instruction)
        }
      }
      
      // Clear sent results
      this.pendingResults = []
      
    } catch (error) {
      console.error('Heartbeat failed:', error)
    }
  }
  
  async processInstruction(instruction) {
    // Acknowledge immediately
    this.acknowledgeInstruction(instruction.id)
    
    try {
      // Execute based on type
      let result
      switch (instruction.instructionType) {
        case 'SYNC':
          result = await this.syncData(instruction.payload)
          this.completeInstruction(instruction.id, result)
          break
          
        case 'RESTART':
          this.completeInstruction(instruction.id, { restarted: true })
          await this.restartApplication()
          break
          
        case 'UPDATE_CONFIG':
          result = await this.updateConfig(instruction.payload)
          this.completeInstruction(instruction.id, result)
          break
          
        case 'CLEAR_CACHE':
          result = await this.clearCache(instruction.payload)
          this.completeInstruction(instruction.id, result)
          break
          
        case 'PRINT_REPORT':
          result = await this.printReport(instruction.payload)
          this.completeInstruction(instruction.id, result)
          break
          
        case 'CLOSE_SHIFT':
          result = await this.closeShift(instruction.payload)
          this.completeInstruction(instruction.id, result)
          break
          
        case 'SHOW_MESSAGE':
          this.showMessage(instruction.payload)
          this.completeInstruction(instruction.id, { shown: true })
          break
      }
    } catch (error) {
      this.failInstruction(instruction.id, error.message)
    }
  }
  
  acknowledgeInstruction(id: string) {
    this.pendingResults.push({ id, status: 'acknowledged' })
  }
  
  completeInstruction(id: string, result: any) {
    this.pendingResults.push({ id, status: 'completed', result })
  }
  
  failInstruction(id: string, error: string) {
    this.pendingResults.push({ id, status: 'failed', error })
  }
}
```

## Automatic Cleanup

The existing cron job at `app/api/cron/check-device-heartbeats/route.ts` should be updated to also handle instruction expiry:

```typescript
// Add to existing cron job
async function cleanupExpiredInstructions() {
  const now = new Date()
  
  // Cancel expired instructions across all tenants
  for (const tenant of tenants) {
    const tenantDb = await getTenantClientForPOS(tenant.id)
    
    const cancelledCount = await tenantDb.posDeviceInstruction.updateMany({
      where: {
        status: {
          in: ["PENDING", "ACKNOWLEDGED"],
        },
        expiresAt: {
          lte: now,
        },
      },
      data: {
        status: "CANCELLED",
        errorMessage: "Instruction expired",
        failedAt: now,
      },
    })
    
    if (cancelledCount.count > 0) {
      console.log(`Cancelled ${cancelledCount.count} expired instructions for tenant ${tenant.id}`)
    }
  }
}
```

## Best Practices

### For API Server Admins

1. **Set Appropriate Expiry Times**
   - CRITICAL instructions: 5-10 minutes
   - HIGH instructions: 15-30 minutes
   - NORMAL instructions: 30-60 minutes
   - LOW instructions: 1-24 hours

2. **Monitor Instruction Status**
   - Check if devices are acknowledging instructions
   - Investigate FAILED instructions
   - Cancel outdated PENDING instructions

3. **Use Priority Wisely**
   - CRITICAL for emergencies only (security, critical bugs)
   - HIGH for important operations (mandatory sync, config updates)
   - NORMAL for routine operations (default)
   - LOW for background tasks

### For POS Client Developers

1. **Heartbeat Interval**
   - Recommended: 30-60 seconds
   - Don't set too low (causes server load)
   - Don't set too high (delays instruction delivery)

2. **Error Handling**
   - Always acknowledge instructions before execution
   - Report failures with detailed error messages
   - Handle network failures gracefully
   - Retry failed heartbeats with exponential backoff

3. **Instruction Execution**
   - Execute CRITICAL instructions immediately
   - Queue lower-priority instructions if busy
   - Set reasonable timeouts for operations
   - Provide detailed result data

4. **Offline Mode**
   - Queue instruction results when offline
   - Send queued results when back online
   - Don't lose instruction acknowledgments

## Security Considerations

1. **Authentication**
   - All endpoints require authentication (API key for devices, session for admins)
   - API keys should be rotated periodically
   - Store API keys securely on devices

2. **Authorization**
   - Admins can only create instructions for devices in their tenant
   - Devices can only receive instructions for themselves
   - Validate instruction types and payloads

3. **Instruction Validation**
   - Validate payload structure before execution
   - Sanitize user input in SHOW_MESSAGE payloads
   - Verify UPDATE_CONFIG changes against allowed values

4. **Audit Trail**
   - Track who created each instruction
   - Log instruction execution results
   - Monitor failed instructions for security issues

## Monitoring & Troubleshooting

### Common Issues

**Issue:** Device not receiving instructions
- **Check:** Device `isOnline` status
- **Check:** Device `lastHeartbeatAt` timestamp
- **Check:** Instruction `expiresAt` hasn't passed
- **Check:** Network connectivity

**Issue:** Instructions stuck in ACKNOWLEDGED
- **Check:** Device logs for execution errors
- **Check:** Instruction payload is valid
- **Check:** Device has required permissions

**Issue:** Too many expired instructions
- **Check:** Heartbeat interval is appropriate
- **Check:** Expiry time is reasonable
- **Check:** Device is online regularly

### Metrics to Monitor

1. **Heartbeat Frequency**
   - Average time between heartbeats per device
   - Devices with irregular heartbeats

2. **Instruction Success Rate**
   - COMPLETED vs FAILED ratio
   - Average time to completion

3. **Expiry Rate**
   - Percentage of instructions that expire
   - Devices with high expiry rates

4. **Execution Time**
   - Time from PENDING to COMPLETED
   - Instructions taking too long

## Migration Notes

### Database Migration

Run the SQL migration to create the `pos_device_instructions` table:

```bash
# Assuming you have the migration file
# prisma/migrations/add_pos_device_instructions.sql
psql -U postgres -d your_database -f prisma/migrations/add_pos_device_instructions.sql
```

### Prisma Generation

Generate Prisma Client with the new model:

```bash
npx prisma generate --schema=./prisma/schema-tenant.prisma
```

### Testing

1. Test heartbeat endpoint with curl:
```bash
curl -X POST "http://localhost:3000/api/pos/v1/devices/heartbeat?tenantId=xxx" \
  -H "X-API-Key: your-device-api-key" \
  -H "Content-Type: application/json" \
  -d '{"timestamp":"2024-01-15T10:00:00Z","isOnline":true}'
```

2. Create test instruction via admin API
3. Verify device receives instruction in next heartbeat
4. Test instruction execution and result reporting

## Future Enhancements

1. **Instruction Chaining** - Execute instructions in sequence
2. **Conditional Instructions** - Execute based on device state
3. **Bulk Instructions** - Send to multiple devices at once
4. **Instruction Templates** - Pre-defined instruction configurations
5. **Real-time Notifications** - WebSocket for instant delivery
6. **Instruction History Analytics** - Dashboard with success rates, trends
7. **Scheduled Instructions** - Execute at specific times
8. **Device Groups** - Send instructions to device groups

## Conclusion

The POS device heartbeat and instruction system provides a robust, scalable solution for remote device management. It uses a simple polling pattern that works reliably across network conditions, with proper error handling, status tracking, and automatic cleanup.

**Key Benefits:**
- ✅ Remote device control without VPN or complex infrastructure
- ✅ Priority-based instruction execution
- ✅ Comprehensive status tracking and audit trail
- ✅ Automatic expiry and cleanup
- ✅ Graceful handling of offline devices
- ✅ Extensible instruction types

For questions or issues, refer to the API logs or contact the development team.
