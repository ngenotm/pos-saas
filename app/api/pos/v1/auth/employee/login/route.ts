/**
 * POST /api/pos/v1/auth/employee/login
 * 
 * Employee PIN login - authenticates employee and creates a session
 * Requires: X-API-Key and X-Device-ID headers
 */

import { NextRequest, NextResponse } from 'next/server'
import { withDeviceAuth, PosContext, getDeviceId, getIpAddress, getUserAgent } from '@/lib/pos-middleware'
import { verifyEmployeePin, createEmployeeSession } from '@/lib/pos-auth'
import { getTenantClientForPOS } from '@/lib/tenant-context'

async function handler(request: NextRequest, context: PosContext) {
  try {
    const body = await request.json()
    const { pin, storeId } = body

    // Validate required fields
    if (!pin || !storeId) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'PIN and storeId are required',
            timestamp: new Date().toISOString(),
          },
        },
        { status: 400 }
      )
    }

    // Verify device belongs to this store
    if (context.device.storeId !== storeId) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'STORE_MISMATCH',
            message: 'Device does not belong to the specified store',
            timestamp: new Date().toISOString(),
          },
        },
        { status: 403 }
      )
    }

    // Verify employee PIN
    const pinVerification = await verifyEmployeePin(pin, storeId, context.tenantId)

    if (!pinVerification.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: pinVerification.error,
            message: pinVerification.message || 'Invalid PIN',
            timestamp: new Date().toISOString(),
          },
        },
        { status: 401 }
      )
    }

    // Create employee session
    const session = await createEmployeeSession(
      pinVerification.employee!.id,
      context.device.id,
      context.tenantId,
      {
        ipAddress: getIpAddress(request),
        userAgent: getUserAgent(request),
      }
    )

    // Check if cash drawer is open for this device
    const tenantDb = await getTenantClientForPOS(context.tenantId)
    const openCashDrawer = await tenantDb.cashDrawerSession.findFirst({
      where: {
        posDeviceId: context.device.id,
        isOpen: true,
      },
      orderBy: {
        openedAt: 'desc',
      },
    })

    // Calculate session expiration
    const expiresAt = new Date()
    expiresAt.setMinutes(expiresAt.getMinutes() + context.device.configuration.autoLogoutMinutes)

    return NextResponse.json({
      success: true,
      session: {
        sessionId: session.id,
        token: session.token,
        employee: {
          id: session.employee.id,
          firstName: session.employee.firstName,
          lastName: session.employee.lastName,
          role: session.employee.role,
          profileImage: null, // TODO: Add profile image URL
          permissions: pinVerification.employee!.permissions,
        },
        startedAt: session.startedAt.toISOString(),
        expiresAt: expiresAt.toISOString(),
      },
      cashDrawer: {
        isOpen: !!openCashDrawer,
        requiresOpening: !openCashDrawer && context.device.configuration.cashDrawerEnabled,
        lastSessionId: openCashDrawer?.id || null,
      },
    })
  } catch (error: any) {
    console.error('Employee login error:', error)
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'LOGIN_FAILED',
          message: error.message || 'Employee login failed',
          timestamp: new Date().toISOString(),
        },
      },
      { status: 500 }
    )
  }
}

export const POST = withDeviceAuth(handler)
