/**
 * POST /api/pos/v1/devices/heartbeat
 * 
 * Device heartbeat to keep device online status updated
 * Requires device authentication (API key)
 */

import { NextRequest, NextResponse } from 'next/server'
import { withDeviceAuth, PosContext } from '@/lib/pos-middleware'
import { getTenantClientForPOS } from '@/lib/tenant-context'

async function handler(request: NextRequest, context: PosContext) {
  try {
    const body = await request.json()
    const { timestamp, isOnline = true, pendingSyncCount = 0 } = body

    const tenantDb = await getTenantClientForPOS(context.tenantId)

    // Update device heartbeat
    await tenantDb.posDevice.update({
      where: { id: context.device.id },
      data: {
        isOnline,
        lastHeartbeatAt: new Date(),
        lastActiveAt: new Date(),
      },
    })

    // Check if device configuration has changed (simplified - you could add a configVersion field)
    const currentDevice = await tenantDb.posDevice.findUnique({
      where: { id: context.device.id },
      select: {
        updatedAt: true,
      },
    })

    const configurationChanged = currentDevice && 
      currentDevice.updatedAt > (context.device.lastHeartbeatAt || context.device.createdAt)

    return NextResponse.json({
      success: true,
      serverTime: new Date().toISOString(),
      configurationChanged,
      forceSync: pendingSyncCount > 100, // Force sync if too many pending items
    })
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
      { status: 500 }
    )
  }
}

export const POST = withDeviceAuth(handler)
