import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

/**
 * POST /api/tenant/pos-devices/[id]/instructions
 * 
 * Create a new instruction for a POS device
 * 
 * Authentication: Requires user session
 * 
 * Request Body:
 *   {
 *     instructionType: string, // SYNC, RESTART, UPDATE_CONFIG, CLEAR_CACHE, PRINT_REPORT, CLOSE_SHIFT, SHOW_MESSAGE
 *     priority?: string, // LOW, NORMAL, HIGH, CRITICAL (default: NORMAL)
 *     payload?: any, // Additional instruction data
 *     expiresInMinutes?: number // Expiry time in minutes (default: 30)
 *   }
 * 
 * Response:
 *   {
 *     success: true,
 *     instruction: { ... }
 *   }
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const tenantId = searchParams.get("tenantId")

    if (!tenantId) {
      return NextResponse.json(
        { error: "tenantId query parameter is required" },
        { status: 400 }
      )
    }

    const deviceId = params.id
    const body = await request.json()

    const {
      instructionType,
      priority = "NORMAL",
      payload,
      expiresInMinutes = 30,
    } = body

    // Validate instruction type
    const validTypes = [
      "SYNC",
      "RESTART",
      "UPDATE_CONFIG",
      "CLEAR_CACHE",
      "PRINT_REPORT",
      "CLOSE_SHIFT",
      "SHOW_MESSAGE",
    ]
    if (!validTypes.includes(instructionType)) {
      return NextResponse.json(
        { error: `Invalid instruction type. Must be one of: ${validTypes.join(", ")}` },
        { status: 400 }
      )
    }

    // Validate priority
    const validPriorities = ["LOW", "NORMAL", "HIGH", "CRITICAL"]
    if (!validPriorities.includes(priority)) {
      return NextResponse.json(
        { error: `Invalid priority. Must be one of: ${validPriorities.join(", ")}` },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check if device exists and belongs to tenant
    const device = await tenantDb.posDevice.findUnique({
      where: { id: deviceId },
      select: {
        id: true,
        deviceCode: true,
        deviceName: true,
        isOnline: true,
        lastHeartbeatAt: true,
      },
    })

    if (!device) {
      return NextResponse.json(
        { error: "Device not found" },
        { status: 404 }
      )
    }

    // Calculate expiry time
    const now = new Date()
    const expiresAt = new Date(now.getTime() + expiresInMinutes * 60 * 1000)

    // Create instruction
    const instruction = await tenantDb.posDeviceInstruction.create({
      data: {
        deviceId,
        instructionType,
        priority,
        payload: payload || null,
        createdBy: session.user.id,
        expiresAt,
        status: "PENDING",
      },
    })

    console.log(
      `[Instruction] Created ${instructionType} instruction for device ${device.deviceCode} (Priority: ${priority}, Expires: ${expiresAt.toISOString()})`
    )

    return NextResponse.json({
      success: true,
      instruction,
      device: {
        id: device.id,
        deviceCode: device.deviceCode,
        deviceName: device.deviceName,
        isOnline: device.isOnline,
        lastHeartbeatAt: device.lastHeartbeatAt,
      },
    })
  } catch (error: any) {
    console.error("[Instruction] Create error:", error)
    return NextResponse.json(
      {
        error: "Failed to create instruction",
        message: error.message,
      },
      { status: 500 }
    )
  }
}

/**
 * GET /api/tenant/pos-devices/[id]/instructions
 * 
 * Get instruction history for a POS device
 * 
 * Authentication: Requires user session
 * 
 * Query Parameters:
 *   - status?: string - Filter by status (PENDING, ACKNOWLEDGED, COMPLETED, FAILED, CANCELLED)
 *   - limit?: number - Limit results (default: 50)
 *   - offset?: number - Offset for pagination (default: 0)
 * 
 * Response:
 *   {
 *     success: true,
 *     instructions: [...],
 *     device: { ... },
 *     pagination: { total, limit, offset }
 *   }
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const deviceId = params.id
    const { searchParams } = new URL(request.url)
    
    const tenantId = searchParams.get("tenantId")
    if (!tenantId) {
      return NextResponse.json(
        { error: "tenantId query parameter is required" },
        { status: 400 }
      )
    }

    const status = searchParams.get("status")
    const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 100)
    const offset = parseInt(searchParams.get("offset") || "0")

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check if device exists
    const device = await tenantDb.posDevice.findUnique({
      where: { id: deviceId },
      select: {
        id: true,
        deviceCode: true,
        deviceName: true,
        isOnline: true,
        lastHeartbeatAt: true,
      },
    })

    if (!device) {
      return NextResponse.json(
        { error: "Device not found" },
        { status: 404 }
      )
    }

    // Build where clause
    const where: any = {
      deviceId,
    }

    if (status) {
      const validStatuses = ["PENDING", "ACKNOWLEDGED", "COMPLETED", "FAILED", "CANCELLED"]
      if (validStatuses.includes(status)) {
        where.status = status
      }
    }

    // Get total count
    const total = await tenantDb.posDeviceInstruction.count({ where })

    // Get instructions
    const instructions = await tenantDb.posDeviceInstruction.findMany({
      where,
      orderBy: [
        { createdAt: "desc" },
      ],
      take: limit,
      skip: offset,
    })

    return NextResponse.json({
      success: true,
      instructions,
      device,
      pagination: {
        total,
        limit,
        offset,
        hasMore: offset + limit < total,
      },
    })
  } catch (error: any) {
    console.error("[Instruction] Get error:", error)
    return NextResponse.json(
      {
        error: "Failed to get instructions",
        message: error.message,
      },
      { status: 500 }
    )
  }
}

/**
 * PATCH /api/tenant/pos-devices/[id]/instructions/[instructionId]
 * 
 * Cancel a pending instruction
 * 
 * Authentication: Requires user session
 * 
 * Response:
 *   {
 *     success: true,
 *     instruction: { ... }
 *   }
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const tenantId = searchParams.get("tenantId")
    const instructionId = searchParams.get("instructionId")

    if (!tenantId) {
      return NextResponse.json(
        { error: "tenantId query parameter is required" },
        { status: 400 }
      )
    }

    if (!instructionId) {
      return NextResponse.json(
        { error: "instructionId query parameter is required" },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check if instruction exists and belongs to device
    const instruction = await tenantDb.posDeviceInstruction.findFirst({
      where: {
        id: instructionId,
        deviceId: params.id,
      },
    })

    if (!instruction) {
      return NextResponse.json(
        { error: "Instruction not found" },
        { status: 404 }
      )
    }

    // Can only cancel pending or acknowledged instructions
    if (!["PENDING", "ACKNOWLEDGED"].includes(instruction.status)) {
      return NextResponse.json(
        { error: `Cannot cancel instruction with status: ${instruction.status}` },
        { status: 400 }
      )
    }

    // Cancel instruction
    const updatedInstruction = await tenantDb.posDeviceInstruction.update({
      where: { id: instructionId },
      data: {
        status: "CANCELLED",
        errorMessage: "Cancelled by user",
        failedAt: new Date(),
      },
    })

    console.log(
      `[Instruction] Cancelled instruction ${instructionId} by user ${session.user.id}`
    )

    return NextResponse.json({
      success: true,
      instruction: updatedInstruction,
    })
  } catch (error: any) {
    console.error("[Instruction] Cancel error:", error)
    return NextResponse.json(
      {
        error: "Failed to cancel instruction",
        message: error.message,
      },
      { status: 500 }
    )
  }
}
