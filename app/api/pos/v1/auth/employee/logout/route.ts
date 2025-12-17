/**
 * POST /api/pos/v1/auth/employee/logout
 * 
 * Employee logout - ends the employee session
 * Requires: X-API-Key, X-Device-ID, and X-Employee-Token headers
 */

import { NextRequest, NextResponse } from 'next/server'
import { withEmployeeAuth, PosContext } from '@/lib/pos-middleware'
import { endEmployeeSession } from '@/lib/pos-auth'

async function handler(request: NextRequest, context: PosContext) {
  try {
    const session = context.session!

    // Calculate session duration
    const startedAt = new Date(session.startedAt)
    const endedAt = new Date()
    const durationMs = endedAt.getTime() - startedAt.getTime()
    const hours = Math.floor(durationMs / (1000 * 60 * 60))
    const minutes = Math.floor((durationMs % (1000 * 60 * 60)) / (1000 * 60))

    // End the session
    await endEmployeeSession(session.token, context.tenantId)

    return NextResponse.json({
      success: true,
      session: {
        sessionId: session.id,
        startedAt: startedAt.toISOString(),
        endedAt: endedAt.toISOString(),
        duration: `${hours}h ${minutes}m`,
      },
      message: 'Logged out successfully',
    })
  } catch (error: any) {
    console.error('Employee logout error:', error)
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'LOGOUT_FAILED',
          message: error.message || 'Employee logout failed',
          timestamp: new Date().toISOString(),
        },
      },
      { status: 500 }
    )
  }
}

export const POST = withEmployeeAuth(handler)
