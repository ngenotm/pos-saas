import { NextRequest, NextResponse } from "next/server"
import { authenticatePosDevice } from "@/lib/pos-api-auth"
import { getTenantClientForPOS } from "@/lib/tenant-context"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-Key, X-Tenant-ID',
}

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders })
}

/**
 * GET /api/pos/v1/cash-drawer-sessions
 * List cash drawer sessions with filters
 * Authentication: Requires X-API-Key header
 */
export async function GET(request: NextRequest) {
  try {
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

    // Get query parameters for filtering
    const page = parseInt(request.nextUrl.searchParams.get("page") || "1")
    const limit = parseInt(request.nextUrl.searchParams.get("limit") || "10")
    const storeId = request.nextUrl.searchParams.get("storeId") || ""
    const employeeId = request.nextUrl.searchParams.get("employeeId") || ""
    const posDeviceId = request.nextUrl.searchParams.get("posDeviceId") || ""
    const isOpen = request.nextUrl.searchParams.get("isOpen") || ""

    // Build where clause
    const where: any = {}
    
    if (storeId) {
      where.storeId = storeId
    }
    
    if (employeeId) {
      where.employeeId = employeeId
    }

    if (posDeviceId) {
      where.posDeviceId = posDeviceId
    }

    if (isOpen === "true") {
      where.isOpen = true
    } else if (isOpen === "false") {
      where.isOpen = false
    }

    // Get total count
    const total = await tenantDb.cashDrawerSession.count({ where })

    // Get paginated results
    const sessions = await tenantDb.cashDrawerSession.findMany({
      where,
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
          select: {
            id: true,
            actionType: true,
            amount: true,
            createdAt: true,
          },
          orderBy: {
            createdAt: 'desc',
          },
          take: 5,
        },
      },
      orderBy: { openedAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    })

    return NextResponse.json({
      success: true,
      data: sessions,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    }, { headers: corsHeaders })
  } catch (error: any) {
    console.error("[POS Cash Drawer Sessions] GET error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch cash drawer sessions" },
      { status: 500, headers: corsHeaders }
    )
  }
}

/**
 * POST /api/pos/v1/cash-drawer-sessions
 * Create a new cash drawer session (open shift)
 * Authentication: Requires X-API-Key header
 */
export async function POST(request: NextRequest) {
  try {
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
    const { storeId, posDeviceId, employeeId, openingFloat, notes } = body

    // Validation
    if (!storeId || !employeeId || openingFloat === undefined) {
      return NextResponse.json(
        { error: "Missing required fields: storeId, employeeId, openingFloat" },
        { status: 400, headers: corsHeaders }
      )
    }

    // Check if there's already an open session for this employee/device
    const existingOpenSession = await tenantDb.cashDrawerSession.findFirst({
      where: {
        isOpen: true,
        OR: [
          { employeeId },
          posDeviceId ? { posDeviceId } : {},
        ],
      },
    })

    if (existingOpenSession) {
      return NextResponse.json(
        { 
          error: "Employee or device already has an open cash drawer session",
          existingSession: existingOpenSession,
        },
        { status: 409, headers: corsHeaders }
      )
    }

    // Generate session number
    const today = new Date()
    const year = today.getFullYear()
    const lastSession = await tenantDb.cashDrawerSession.findFirst({
      orderBy: { createdAt: 'desc' },
      select: { sessionNumber: true },
    })

    let nextNumber = 1
    if (lastSession?.sessionNumber) {
      const match = lastSession.sessionNumber.match(/CDS-\d{4}-(\d+)/)
      if (match) {
        nextNumber = parseInt(match[1]) + 1
      }
    }

    const sessionNumber = `CDS-${year}-${String(nextNumber).padStart(3, '0')}`

    // Create the session
    const newSession = await tenantDb.cashDrawerSession.create({
      data: {
        storeId,
        posDeviceId: posDeviceId || null,
        employeeId,
        sessionNumber,
        openingFloat,
        notes: notes || null,
        isOpen: true,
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

    // Create OPEN_SHIFT action
    const openAction = await tenantDb.cashDrawerAction.create({
      data: {
        cashDrawerSessionId: newSession.id,
        actionType: 'OPEN_SHIFT',
        amount: openingFloat,
        notes: 'Session opened',
        performedBy: employeeId,
      },
    })

    return NextResponse.json({
      success: true,
      data: {
        ...newSession,
        actions: [openAction],
      },
    }, { status: 201, headers: corsHeaders })
  } catch (error: any) {
    console.error("[POS Cash Drawer Sessions] POST error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to create cash drawer session" },
      { status: 500, headers: corsHeaders }
    )
  }
}
