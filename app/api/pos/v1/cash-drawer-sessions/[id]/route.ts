import { NextRequest, NextResponse } from "next/server"
import { authenticatePosDevice } from "@/lib/pos-api-auth"
import { getTenantClientForPOS } from "@/lib/tenant-context"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-Key, X-Tenant-ID',
}

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders })
}

/**
 * GET /api/pos/v1/cash-drawer-sessions/[id]
 * Get a specific cash drawer session by ID
 * Authentication: Requires X-API-Key header
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const sessionId = params.id

    // Get tenantId from query parameter
    const tenantId = request.nextUrl.searchParams.get('tenantId')
    
    if (!tenantId) {
      return NextResponse.json(
        { error: 'tenantId query parameter is required' },
        { status: 400, headers: corsHeaders }
      )
    }

    // Authenticate POS device
    const auth = await authenticatePosDevice(request, tenantId)
    
    if (!auth.success) {
      return NextResponse.json(
        { error: auth.error || 'POS authentication failed' },
        { status: auth.statusCode || 401, headers: corsHeaders }
      )
    }

    // Get tenant database client
    const tenantDb = await getTenantClientForPOS(tenantId)

    // Fetch the session
    const session = await tenantDb.cashDrawerSession.findUnique({
      where: { id: sessionId },
      include: {
        store: {
          select: {
            id: true,
            name: true,
          },
        },
        posDevice: {
          select: {
            id: true,
            deviceCode: true,
            deviceName: true,
          },
        },
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        actions: {
          orderBy: {
            createdAt: 'desc',
          },
        },
      },
    })

    if (!session) {
      return NextResponse.json(
        { error: "Cash drawer session not found" },
        { status: 404, headers: corsHeaders }
      )
    }

    return NextResponse.json({
      success: true,
      data: session,
    }, { headers: corsHeaders })
  } catch (error: any) {
    console.error("[POS Cash Drawer Session] GET error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch cash drawer session" },
      { status: 500, headers: corsHeaders }
    )
  }
}

/**
 * PATCH /api/pos/v1/cash-drawer-sessions/[id]
 * Update a cash drawer session (close shift or update notes)
 * Authentication: Requires X-API-Key header
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const sessionId = params.id

    // Get tenantId from query parameter
    const tenantId = request.nextUrl.searchParams.get('tenantId')
    
    if (!tenantId) {
      return NextResponse.json(
        { error: 'tenantId query parameter is required' },
        { status: 400, headers: corsHeaders }
      )
    }

    // Authenticate POS device
    const auth = await authenticatePosDevice(request, tenantId)
    
    if (!auth.success) {
      return NextResponse.json(
        { error: auth.error || 'POS authentication failed' },
        { status: auth.statusCode || 401, headers: corsHeaders }
      )
    }

    // Get tenant database client
    const tenantDb = await getTenantClientForPOS(tenantId)

    // Parse request body
    const body = await request.json()
    const { action, closingFloat, notes, employeeId } = body

    // Fetch the session
    const session = await tenantDb.cashDrawerSession.findUnique({
      where: { id: sessionId },
    })

    if (!session) {
      return NextResponse.json(
        { error: "Cash drawer session not found" },
        { status: 404, headers: corsHeaders }
      )
    }

    if (action === "close") {
      // Close the session
      if (!session.isOpen) {
        return NextResponse.json(
          { error: "Session is already closed" },
          { status: 400, headers: corsHeaders }
        )
      }

      if (closingFloat === undefined) {
        return NextResponse.json(
          { error: "closingFloat is required to close session" },
          { status: 400, headers: corsHeaders }
        )
      }

      // Calculate expected float and variance
      const expectedFloat = 
        Number(session.openingFloat) +
        Number(session.totalCashSales) +
        Number(session.totalCashIn) -
        Number(session.totalCashOut) -
        Number(session.totalRefunds)

      const cashVariance = closingFloat - expectedFloat

      // Update session
      const updatedSession = await tenantDb.cashDrawerSession.update({
        where: { id: sessionId },
        data: {
          closingFloat,
          expectedFloat,
          cashVariance,
          isOpen: false,
          closedAt: new Date(),
          notes: notes || session.notes,
        },
        include: {
          store: {
            select: {
              id: true,
              name: true,
            },
          },
          posDevice: {
            select: {
              id: true,
              deviceCode: true,
              deviceName: true,
            },
          },
          employee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
          actions: {
            orderBy: {
              createdAt: 'desc',
            },
          },
        },
      })

      // Create CLOSE_SHIFT action
      await tenantDb.cashDrawerAction.create({
        data: {
          cashDrawerSessionId: sessionId,
          actionType: 'CLOSE_SHIFT',
          amount: closingFloat,
          notes: notes || 'Session closed',
          performedBy: employeeId || session.employeeId,
        },
      })

      return NextResponse.json({
        success: true,
        data: updatedSession,
      }, { headers: corsHeaders })
    } else {
      // Update notes only
      const updatedSession = await tenantDb.cashDrawerSession.update({
        where: { id: sessionId },
        data: {
          notes: notes || session.notes,
        },
        include: {
          store: {
            select: {
              id: true,
              name: true,
            },
          },
          posDevice: {
            select: {
              id: true,
              deviceCode: true,
              deviceName: true,
            },
          },
          employee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
        },
      })

      return NextResponse.json({
        success: true,
        data: updatedSession,
      }, { headers: corsHeaders })
    }
  } catch (error: any) {
    console.error("[POS Cash Drawer Session] PATCH error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to update cash drawer session" },
      { status: 500, headers: corsHeaders }
    )
  }
}

/**
 * DELETE /api/pos/v1/cash-drawer-sessions/[id]
 * Delete a cash drawer session (only closed sessions)
 * Authentication: Requires X-API-Key header
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const sessionId = params.id

    // Get tenantId from query parameter
    const tenantId = request.nextUrl.searchParams.get('tenantId')
    
    if (!tenantId) {
      return NextResponse.json(
        { error: 'tenantId query parameter is required' },
        { status: 400, headers: corsHeaders }
      )
    }

    // Authenticate POS device
    const auth = await authenticatePosDevice(request, tenantId)
    
    if (!auth.success) {
      return NextResponse.json(
        { error: auth.error || 'POS authentication failed' },
        { status: auth.statusCode || 401, headers: corsHeaders }
      )
    }

    // Get tenant database client
    const tenantDb = await getTenantClientForPOS(tenantId)

    // Check if session exists and is closed
    const session = await tenantDb.cashDrawerSession.findUnique({
      where: { id: sessionId },
    })

    if (!session) {
      return NextResponse.json(
        { error: "Cash drawer session not found" },
        { status: 404, headers: corsHeaders }
      )
    }

    if (session.isOpen) {
      return NextResponse.json(
        { error: "Cannot delete an open session. Close it first." },
        { status: 400, headers: corsHeaders }
      )
    }

    // Delete associated actions first
    await tenantDb.cashDrawerAction.deleteMany({
      where: { cashDrawerSessionId: sessionId },
    })

    // Delete the session
    await tenantDb.cashDrawerSession.delete({
      where: { id: sessionId },
    })

    return NextResponse.json({
      success: true,
      message: "Cash drawer session deleted successfully",
    }, { headers: corsHeaders })
  } catch (error: any) {
    console.error("[POS Cash Drawer Session] DELETE error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to delete cash drawer session" },
      { status: 500, headers: corsHeaders }
    )
  }
}
