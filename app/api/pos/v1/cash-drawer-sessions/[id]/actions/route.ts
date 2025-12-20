import { NextRequest, NextResponse } from "next/server"
import { authenticatePosDevice } from "@/lib/pos-api-auth"
import { getTenantClientForPOS } from "@/lib/tenant-context"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-Key, X-Tenant-ID',
}

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders })
}

/**
 * GET /api/pos/v1/cash-drawer-sessions/[id]/actions
 * Get all actions for a specific cash drawer session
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

    // Optional filter by action type
    const actionType = request.nextUrl.searchParams.get("actionType")
    
    const where: any = { cashDrawerSessionId: sessionId }
    if (actionType) {
      where.actionType = actionType
    }

    // Fetch actions
    const actions = await tenantDb.cashDrawerAction.findMany({
      where,
      orderBy: {
        createdAt: 'desc',
      },
    })

    return NextResponse.json({
      success: true,
      data: actions,
    }, { headers: corsHeaders })
  } catch (error: any) {
    console.error("[POS Cash Drawer Actions] GET error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch cash drawer actions" },
      { status: 500, headers: corsHeaders }
    )
  }
}

/**
 * POST /api/pos/v1/cash-drawer-sessions/[id]/actions
 * Add a new action to a cash drawer session
 * Authentication: Requires X-API-Key header
 */
export async function POST(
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
    const { actionType, amount, orderId, paymentId, reason, notes, performedBy } = body

    // Validation
    if (!actionType || amount === undefined) {
      return NextResponse.json(
        { error: "Missing required fields: actionType, amount" },
        { status: 400, headers: corsHeaders }
      )
    }

    // Validate action type
    const validActionTypes = [
      'OPEN_SHIFT',
      'CLOSE_SHIFT',
      'CASH_IN',
      'CASH_OUT',
      'PAYOUT',
      'SALE',
      'REFUND',
    ]

    if (!validActionTypes.includes(actionType)) {
      return NextResponse.json(
        { error: `Invalid actionType. Must be one of: ${validActionTypes.join(', ')}` },
        { status: 400, headers: corsHeaders }
      )
    }

    // Check if session exists and is open
    const session = await tenantDb.cashDrawerSession.findUnique({
      where: { id: sessionId },
    })

    if (!session) {
      return NextResponse.json(
        { error: "Cash drawer session not found" },
        { status: 404, headers: corsHeaders }
      )
    }

    if (!session.isOpen) {
      return NextResponse.json(
        { error: "Cannot add actions to a closed session" },
        { status: 400, headers: corsHeaders }
      )
    }

    // Create the action
    const action = await tenantDb.cashDrawerAction.create({
      data: {
        cashDrawerSessionId: sessionId,
        actionType,
        amount,
        orderId: orderId || null,
        paymentId: paymentId || null,
        reason: reason || null,
        notes: notes || null,
        performedBy: performedBy || session.employeeId,
      },
    })

    // Update session totals based on action type
    const updateData: any = {}

    switch (actionType) {
      case 'CASH_IN':
        updateData.totalCashIn = Number(session.totalCashIn) + amount
        break
      case 'CASH_OUT':
      case 'PAYOUT':
        updateData.totalCashOut = Number(session.totalCashOut) + amount
        break
      case 'SALE':
        updateData.totalCashSales = Number(session.totalCashSales) + amount
        break
      case 'REFUND':
        updateData.totalRefunds = Number(session.totalRefunds) + amount
        break
    }

    // Update session if needed
    if (Object.keys(updateData).length > 0) {
      await tenantDb.cashDrawerSession.update({
        where: { id: sessionId },
        data: updateData,
      })
    }

    return NextResponse.json({
      success: true,
      data: action,
    }, { status: 201, headers: corsHeaders })
  } catch (error: any) {
    console.error("[POS Cash Drawer Actions] POST error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to create cash drawer action" },
      { status: 500, headers: corsHeaders }
    )
  }
}
