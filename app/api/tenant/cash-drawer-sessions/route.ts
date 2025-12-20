import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET - List cash drawer sessions with pagination and filters
export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    // Get query parameters
    const { searchParams } = new URL(req.url)
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "10")
    const storeId = searchParams.get("storeId") || ""
    const employeeId = searchParams.get("employeeId") || ""
    const posDeviceId = searchParams.get("posDeviceId") || ""
    const isOpen = searchParams.get("isOpen") || ""
    const dateFrom = searchParams.get("dateFrom") || ""
    const dateTo = searchParams.get("dateTo") || ""
    
    // Get tenant from session or query
    const tenantId = searchParams.get("tenantId") || session.user.tenantId
    
    if (!tenantId) {
      return NextResponse.json(
        { error: "No tenant selected" },
        { status: 400 }
      )
    }

    // Get tenant database client
    const tenantDb = await getTenantClient(session.user.id, tenantId)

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

    // Date range filter
    if (dateFrom || dateTo) {
      where.openedAt = {}
      if (dateFrom) {
        where.openedAt.gte = new Date(dateFrom)
      }
      if (dateTo) {
        where.openedAt.lte = new Date(dateTo)
      }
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
          take: 5, // Last 5 actions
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
    })
  } catch (error: any) {
    console.error("[Cash Drawer Sessions] GET error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch cash drawer sessions" },
      { status: 500 }
    )
  }
}

// POST - Create a new cash drawer session (open shift)
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const body = await req.json()
    const { storeId, posDeviceId, employeeId, openingFloat, notes } = body

    // Validation
    if (!storeId || !employeeId || openingFloat === undefined) {
      return NextResponse.json(
        { error: "Missing required fields: storeId, employeeId, openingFloat" },
        { status: 400 }
      )
    }

    // Get tenant from session
    const tenantId = session.user.tenantId
    
    if (!tenantId) {
      return NextResponse.json(
        { error: "No tenant selected" },
        { status: 400 }
      )
    }

    // Get tenant database client
    const tenantDb = await getTenantClient(session.user.id, tenantId)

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
        { status: 409 }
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
        notes,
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

    // Create opening action
    await tenantDb.cashDrawerAction.create({
      data: {
        cashDrawerSessionId: newSession.id,
        actionType: 'OPEN_SHIFT',
        amount: openingFloat,
        performedBy: employeeId,
        notes: 'Opening shift',
      },
    })

    return NextResponse.json({
      success: true,
      data: newSession,
      message: "Cash drawer session opened successfully",
    })
  } catch (error: any) {
    console.error("[Cash Drawer Sessions] POST error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to create cash drawer session" },
      { status: 500 }
    )
  }
}
