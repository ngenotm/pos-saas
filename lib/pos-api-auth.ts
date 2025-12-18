import { NextRequest, NextResponse } from "next/server"
import { getTenantClientForPOS } from "@/lib/tenant-context"
import crypto from "crypto"

export interface PosAuthResult {
  success: boolean
  deviceId?: string
  device?: {
    id: string
    deviceName: string
    deviceCode: string
    storeId: string
    allowedUserIds: string[]
    isActive: boolean
    isOnline: boolean
    allowPayment: boolean
    allowRefund: boolean
    allowDiscount: boolean
    allowVoid: boolean
  }
  error?: string
  statusCode?: number
}

/**
 * Authenticate POS device using API key
 * Validates the API key, checks device status, and updates heartbeat
 * 
 * @param request - Next.js request object
 * @param tenantId - Tenant ID
 * @returns Authentication result with device info or error
 */
export async function authenticatePosDevice(
  request: NextRequest,
  tenantId: string
): Promise<PosAuthResult> {
  try {
    // Get API key from header (support both X-API-Key and Authorization Bearer)
    const apiKey = 
      request.headers.get("x-api-key") || 
      request.headers.get("authorization")?.replace("Bearer ", "")

    if (!apiKey) {
      return {
        success: false,
        error: "API key is required. Provide X-API-Key header or Authorization Bearer token.",
        statusCode: 401,
      }
    }

    // Validate API key format
    if (!apiKey.startsWith("pos_") || apiKey.length < 20) {
      return {
        success: false,
        error: "Invalid API key format. Expected format: pos_[64 hex characters]",
        statusCode: 401,
      }
    }

    // Hash the API key to compare with stored hash
    const apiKeyHash = crypto.createHash("sha256").update(apiKey).digest("hex")

    // Get tenant database connection (no userId required for POS authentication)
    const tenantDb = await getTenantClientForPOS(tenantId)

    // Find device by API key hash
    const device = await tenantDb.posDevice.findFirst({
      where: {
        apiKeyHash,
      },
      select: {
        id: true,
        deviceName: true,
        deviceCode: true,
        storeId: true,
        allowedUserIds: true,
        isActive: true,
        isOnline: true,
        allowPayment: true,
        allowRefund: true,
        allowDiscount: true,
        allowVoid: true,
      },
    })

    if (!device) {
      return {
        success: false,
        error: "Invalid API key. Device not found.",
        statusCode: 401,
      }
    }

    // Check if device is active
    if (!device.isActive) {
      return {
        success: false,
        error: "Device is disabled. Please contact administrator.",
        statusCode: 403,
      }
    }

    // Update last heartbeat and online status (device is making a request)
    await tenantDb.posDevice.update({
      where: { id: device.id },
      data: {
        lastHeartbeatAt: new Date(),
        lastActiveAt: new Date(),
        isOnline: true,
      },
    }).catch(err => {
      // Don't fail auth if heartbeat update fails
      console.warn("Failed to update device heartbeat:", err)
    })

    return {
      success: true,
      deviceId: device.id,
      device,
    }
  } catch (error: any) {
    console.error("POS authentication error:", error)
    return {
      success: false,
      error: "Authentication failed. Please try again.",
      statusCode: 500,
    }
  }
}

/**
 * Check if device has permission for specific action
 * 
 * @param device - Authenticated device info
 * @param permission - Permission to check (payment, refund, discount, void)
 * @returns True if device has permission, false otherwise
 */
export function checkDevicePermission(
  device: PosAuthResult["device"],
  permission: "payment" | "refund" | "discount" | "void"
): boolean {
  if (!device) return false

  switch (permission) {
    case "payment":
      return device.allowPayment
    case "refund":
      return device.allowRefund
    case "discount":
      return device.allowDiscount
    case "void":
      return device.allowVoid
    default:
      return false
  }
}

/**
 * Helper to create unauthorized response
 * 
 * @param message - Error message
 * @param statusCode - HTTP status code (default: 401)
 * @returns NextResponse with error
 */
export function createUnauthorizedResponse(
  message: string, 
  statusCode: number = 401
): NextResponse {
  return NextResponse.json(
    {
      error: message,
      statusCode,
      timestamp: new Date().toISOString(),
    },
    { status: statusCode }
  )
}

/**
 * Middleware to require POS authentication for API routes
 * Usage: const auth = await requirePosAuth(request, tenantId)
 * 
 * @param request - Next.js request
 * @param tenantId - Tenant ID
 * @returns Device info or throws unauthorized response
 */
export async function requirePosAuth(
  request: NextRequest,
  tenantId: string
): Promise<PosAuthResult["device"]> {
  const auth = await authenticatePosDevice(request, tenantId)
  
  if (!auth.success) {
    throw createUnauthorizedResponse(auth.error || "Unauthorized", auth.statusCode)
  }
  
  return auth.device!
}
