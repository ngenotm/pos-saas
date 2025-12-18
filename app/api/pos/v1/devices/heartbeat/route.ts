/**
 * POST /api/pos/v1/devices/heartbeat
 * 
 * Device heartbeat to keep device online status updated and receive instructions
 * Requires device authentication (API key)
 * 
 * Request Body:
 *  {
 *     timestamp?: string,
 *     isOnline?: boolean,
 *     pendingSyncCount?: number,
 *     lastSyncAt?: string,
 *     acknowledgeInstructions?: string[], // Array of instruction IDs to acknowledge
 *     completeInstructions?: Array<{id: string, result?: any}>, // Completed instructions
 *     failInstructions?: Array<{id: string, error: string}> // Failed instructions
 *   } 
 * 
 * Response:
 *   {
 *     success: true,
 *     serverTime: string,
 *     configurationChanged: boolean,
 *     forceSync: boolean,
 *     instructions: [...], // Pending instructions for this device
 *     hasInstructions: boolean
 *   }
 */

import { NextRequest, NextResponse } from 'next/server'
import { getTenantClientForPOS } from '@/lib/tenant-context'
import { authenticatePosDevice } from '@/lib/pos-api-auth'

// CORS headers for POS API
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-Key, X-Tenant-ID',
}

/**
 * OPTIONS handler for CORS preflight
 */
export async function OPTIONS() {
  return new NextResponse(null, { status: 200, headers: corsHeaders })
}

export async function POST(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const tenantId = searchParams.get("tenantId")

    if (!tenantId) {
      return NextResponse.json(
        { error: "tenantId query parameter is required" },
        { status: 400, headers: corsHeaders }
      )
    }

    // Authenticate device
    const auth = await authenticatePosDevice(request, tenantId)
    if (!auth.success) {
      return NextResponse.json(
        { error: auth.error || "Unauthorized" },
        { status: auth.statusCode || 401, headers: corsHeaders }
      )
    }

    const device = auth.device!

    const body = await request.json()
    const { 
      timestamp, 
      isOnline = true, 
      pendingSyncCount = 0,
      lastSyncAt,
      acknowledgeInstructions,
      completeInstructions,
      failInstructions,
    } = body

    const tenantDb = await getTenantClientForPOS(tenantId)
    const now = new Date()

    // Process instruction acknowledgments
    if (acknowledgeInstructions && Array.isArray(acknowledgeInstructions) && acknowledgeInstructions.length > 0) {
      const ackCount = await tenantDb.posDeviceInstruction.updateMany({
        where: {
          id: { in: acknowledgeInstructions },
          deviceId: device.id,
          status: "PENDING",
        },
        data: {
          status: "ACKNOWLEDGED",
          acknowledgedAt: now,
        },
      })
      
      console.log(
        `[POS Heartbeat] Device ${device.deviceCode} acknowledged ${ackCount.count} instruction(s)`
      )
    }

    // Process completed instructions
    if (completeInstructions && Array.isArray(completeInstructions) && completeInstructions.length > 0) {
      for (const completion of completeInstructions) {
        await tenantDb.posDeviceInstruction.update({
          where: {
            id: completion.id,
            deviceId: device.id,
          },
          data: {
            status: "COMPLETED",
            completedAt: now,
            result: completion.result || null,
          },
        })
      }
      
      console.log(
        `[POS Heartbeat] Device ${device.deviceCode} completed ${completeInstructions.length} instruction(s)`
      )
    }

    // Process failed instructions
    if (failInstructions && Array.isArray(failInstructions) && failInstructions.length > 0) {
      for (const failure of failInstructions) {
        await tenantDb.posDeviceInstruction.update({
          where: {
            id: failure.id,
            deviceId: device.id,
          },
          data: {
            status: "FAILED",
            failedAt: now,
            errorMessage: failure.error || "Unknown error",
          },
        })
      }
      
      console.log(
        `[POS Heartbeat] Device ${device.deviceCode} failed ${failInstructions.length} instruction(s)`
      )
    }

    // Update device heartbeat
    await tenantDb.posDevice.update({
      where: { id: device.id },
      data: {
        isOnline,
        lastHeartbeatAt: now,
        lastActiveAt: now,
        ...(lastSyncAt && { lastSyncAt: new Date(lastSyncAt) }),
      },
    })

    // Cancel expired instructions
    const expiredCount = await tenantDb.posDeviceInstruction.updateMany({
      where: {
        deviceId: device.id,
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

    if (expiredCount.count > 0) {
      console.log(
        `[POS Heartbeat] Cancelled ${expiredCount.count} expired instruction(s) for device ${device.deviceCode}`
      )
    }

    // Get pending instructions for this device
    const pendingInstructions = await tenantDb.posDeviceInstruction.findMany({
      where: {
        deviceId: device.id,
        status: {
          in: ["PENDING", "ACKNOWLEDGED"],
        },
        OR: [
          { expiresAt: null },
          { expiresAt: { gt: now } },
        ],
      },
      orderBy: [
        { priority: "desc" }, // CRITICAL, HIGH, NORMAL, LOW
        { createdAt: "asc" },
      ],
      select: {
        id: true,
        instructionType: true,
        priority: true,
        status: true,
        payload: true,
        createdAt: true,
        expiresAt: true,
      },
    })

    if (pendingInstructions.length > 0) {
      console.log(
        `[POS Heartbeat] Device ${device.deviceCode} has ${pendingInstructions.length} pending instruction(s)`
      )
    }

    // Check if device configuration has changed
    const currentDevice = await tenantDb.posDevice.findUnique({
      where: { id: device.id },
      select: {
        updatedAt: true,
        lastHeartbeatAt: true,
        createdAt: true,
      },
    })

    const configurationChanged = currentDevice && 
      currentDevice.updatedAt > (currentDevice.lastHeartbeatAt || currentDevice.createdAt)

    return NextResponse.json({
      success: true,
      serverTime: now.toISOString(),
      configurationChanged,
      forceSync: pendingSyncCount > 100, // Force sync if too many pending items
      instructions: pendingInstructions,
      hasInstructions: pendingInstructions.length > 0,
    }, { headers: corsHeaders })
  } catch (error: any) {
    console.error('Heartbeat error:', error)
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'HEARTBEAT_FAILED',
          message: error.message || 'Failed to process heartbeat',
          timestamp: new Date().toISOString(),
        },
      },
      { status: 500, headers: corsHeaders }
    )
  }
}
