import { NextRequest, NextResponse } from "next/server"
import { getTenantClient } from "@/lib/tenant-context"

/**
 * POST /api/tenant/pos-devices/[id]/heartbeat
 * 
 * Receives heartbeat pings from POS devices to track online status
 * POS devices should call this endpoint every 2-5 minutes
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { searchParams } = new URL(request.url)
    const tenantId = searchParams.get("tenantId")
    const body = await request.json()

    if (!tenantId) {
      return NextResponse.json(
        { error: "Tenant ID is required" },
        { status: 400 }
      )
    }

    const deviceId = (await params).id

    // Get tenant database connection
    // Note: In production, you might want to authenticate via session or API key
    const tenantDb = await getTenantClient("system", tenantId)

    // Verify device exists
    const device = await tenantDb.posDevice.findUnique({
      where: { id: deviceId },
      select: { 
        id: true, 
        deviceCode: true,
        apiKey: true,
        isActive: true,
      },
    })

    if (!device) {
      return NextResponse.json(
        { error: "Device not found" },
        { status: 404 }
      )
    }

    if (!device.isActive) {
      return NextResponse.json(
        { error: "Device is not active" },
        { status: 403 }
      )
    }

    // Optional: Verify API key for security
    const providedApiKey = request.headers.get("x-api-key")
    if (providedApiKey && providedApiKey !== device.apiKey) {
      return NextResponse.json(
        { error: "Invalid API key" },
        { status: 401 }
      )
    }

    // Update device heartbeat and online status
    const updatedDevice = await tenantDb.posDevice.update({
      where: { id: deviceId },
      data: {
        lastHeartbeatAt: new Date(),
        isOnline: true,
        lastActiveAt: new Date(),
        // Optionally update network info from request body
        ...(body.ipAddress && { ipAddress: body.ipAddress }),
        ...(body.macAddress && { macAddress: body.macAddress }),
      },
      select: {
        id: true,
        deviceCode: true,
        isOnline: true,
        lastHeartbeatAt: true,
        lastActiveAt: true,
      },
    })

    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      device: {
        id: updatedDevice.id,
        deviceCode: updatedDevice.deviceCode,
        isOnline: updatedDevice.isOnline,
        lastHeartbeatAt: updatedDevice.lastHeartbeatAt,
      },
    })
  } catch (error: any) {
    console.error("Heartbeat error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to process heartbeat" },
      { status: 500 }
    )
  }
}
