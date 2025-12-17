/**
 * POS API Middleware
 * 
 * This module provides middleware functions for:
 * - API key validation
 * - Device authentication
 * - Employee session verification
 */

import { NextRequest, NextResponse } from 'next/server'
import { verifyDeviceApiKey, verifySessionToken } from './pos-auth'
import mainPrisma from './prisma-main'

// ====================================
// TYPES
// ====================================

export interface PosDevice {
  id: string
  deviceName: string
  deviceCode: string
  deviceType: string | null
  storeId: string
  isActive: boolean
  configuration: {
    allowDiscounts: boolean
    maxDiscountPercent: number | null
    requireManagerForDiscount: boolean
    requireCustomerForOrders: boolean
    autoLogoutMinutes: number
    printReceiptAutomatically: boolean
    printKitchenTicket: boolean
    allowRefunds: boolean
    requireManagerForRefund: boolean
    allowCashDrawerOpen: boolean
    requireManagerForCashDrawer: boolean
    allowSuspendOrder: boolean
    allowTips: boolean
    suggestedTipPercents: number[]
    enableOfflineMode: boolean
    syncIntervalMinutes: number
    receipt: {
      logoUrl: string | null
      headerText: string | null
      footerText: string | null
      showTaxBreakdown: boolean
      showEmployeeName: boolean
    }
    hardware: {
      printerType: string | null
      printerConnectionType: string | null
      printerIpAddress: string | null
      cashDrawerEnabled: boolean
      barcodeReaderEnabled: boolean
      cardReaderEnabled: boolean
      cardReaderType: string | null
    }
  }
  store: {
    id: string
    name: string
    address: string | null
    city: string | null
    state: string | null
    zipCode: string | null
    phone: string | null
    email: string | null
    taxRate: number | null
    isActive: boolean
  }
}

export interface EmployeeSession {
  id: string
  token: string
  employee: {
    id: string
    firstName: string
    lastName: string
    email: string | null
    role: string
    isActive: boolean
    permissions: {
      canProcessRefunds: boolean
      canApplyDiscounts: boolean
      canOpenCashDrawer: boolean
      canVoidOrders: boolean
      canAccessReports: boolean
      maxDiscountPercent: number | null
    }
  }
  posDevice: {
    id: string
    deviceName: string
    deviceCode: string
    storeId: string
  }
}

export interface PosContext {
  tenantId: string
  device: PosDevice
  session?: EmployeeSession
}

// ====================================
// MIDDLEWARE FUNCTIONS
// ====================================

/**
 * Extract and validate API key from request headers
 */
export async function validateApiKey(
  request: NextRequest
): Promise<{ valid: boolean; tenantId?: string; device?: any; error?: string }> {
  const apiKey = request.headers.get('X-API-Key') || request.headers.get('x-api-key')

  if (!apiKey) {
    return { valid: false, error: 'MISSING_API_KEY' }
  }

  // Extract tenant ID from query params or headers
  const url = new URL(request.url)
  let tenantId = url.searchParams.get('tenantId') || request.headers.get('X-Tenant-ID')

  // If no tenant ID provided, try to find it from API key
  if (!tenantId) {
    // Find tenant by API key (slower, but works)
    const tenants = await mainPrisma.tenant.findMany({
      where: { status: 'ACTIVE' },
      select: { id: true, databaseUrl: true },
    })

    for (const tenant of tenants) {
      const device = await verifyDeviceApiKey(apiKey, tenant.id)
      if (device) {
        return {
          valid: true,
          tenantId: tenant.id,
          device,
        }
      }
    }

    return { valid: false, error: 'INVALID_API_KEY' }
  }

  // Verify API key for the specific tenant
  const device = await verifyDeviceApiKey(apiKey, tenantId)

  if (!device) {
    return { valid: false, error: 'INVALID_API_KEY' }
  }

  if (!device.isActive) {
    return { valid: false, error: 'DEVICE_INACTIVE' }
  }

  return {
    valid: true,
    tenantId,
    device,
  }
}

/**
 * Extract and validate employee session token
 */
export async function validateEmployeeSession(
  request: NextRequest,
  tenantId: string
): Promise<{ valid: boolean; session?: EmployeeSession; error?: string }> {
  const token =
    request.headers.get('X-Employee-Token') || request.headers.get('x-employee-token')

  if (!token) {
    return { valid: false, error: 'MISSING_SESSION_TOKEN' }
  }

  const session = await verifySessionToken(token, tenantId)

  if (!session) {
    return { valid: false, error: 'INVALID_SESSION_TOKEN' }
  }

  if (!session.employee.isActive) {
    return { valid: false, error: 'EMPLOYEE_INACTIVE' }
  }

  return {
    valid: true,
    session: session as any,
  }
}

/**
 * Middleware wrapper for POS API routes that require device authentication
 */
export function withDeviceAuth(
  handler: (request: NextRequest, context: PosContext) => Promise<NextResponse>
) {
  return async (request: NextRequest, ...args: any[]) => {
    const validation = await validateApiKey(request)

    if (!validation.valid) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: validation.error,
            message: getErrorMessage(validation.error || ''),
            timestamp: new Date().toISOString(),
          },
        },
        { status: 401 }
      )
    }

    const context: PosContext = {
      tenantId: validation.tenantId!,
      device: validation.device,
    }

    return handler(request, context, ...args)
  }
}

/**
 * Middleware wrapper for POS API routes that require both device and employee authentication
 */
export function withEmployeeAuth(
  handler: (request: NextRequest, context: PosContext) => Promise<NextResponse>
) {
  return async (request: NextRequest, ...args: any[]) => {
    // First validate device
    const deviceValidation = await validateApiKey(request)

    if (!deviceValidation.valid) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: deviceValidation.error,
            message: getErrorMessage(deviceValidation.error || ''),
            timestamp: new Date().toISOString(),
          },
        },
        { status: 401 }
      )
    }

    // Then validate employee session
    const sessionValidation = await validateEmployeeSession(
      request,
      deviceValidation.tenantId!
    )

    if (!sessionValidation.valid) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: sessionValidation.error,
            message: getErrorMessage(sessionValidation.error || ''),
            timestamp: new Date().toISOString(),
          },
        },
        { status: 401 }
      )
    }

    const context: PosContext = {
      tenantId: deviceValidation.tenantId!,
      device: deviceValidation.device,
      session: sessionValidation.session,
    }

    return handler(request, context, ...args)
  }
}

/**
 * Get user-friendly error message
 */
function getErrorMessage(code: string): string {
  const messages: Record<string, string> = {
    MISSING_API_KEY: 'API key is required. Please provide X-API-Key header.',
    INVALID_API_KEY: 'Invalid or expired API key.',
    DEVICE_INACTIVE: 'This device has been deactivated.',
    MISSING_SESSION_TOKEN: 'Employee session token is required. Please login first.',
    INVALID_SESSION_TOKEN: 'Invalid or expired session token. Please login again.',
    EMPLOYEE_INACTIVE: 'Employee account is deactivated.',
  }

  return messages[code] || 'An error occurred'
}

/**
 * Extract device ID from headers
 */
export function getDeviceId(request: NextRequest): string | null {
  return request.headers.get('X-Device-ID') || request.headers.get('x-device-id')
}

/**
 * Extract IP address from request
 */
export function getIpAddress(request: NextRequest): string {
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0] ||
    request.headers.get('x-real-ip') ||
    'unknown'
  )
}

/**
 * Extract user agent from request
 */
export function getUserAgent(request: NextRequest): string {
  return request.headers.get('user-agent') || 'unknown'
}
