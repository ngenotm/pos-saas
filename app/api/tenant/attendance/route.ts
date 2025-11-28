import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET - Get attendance records with filters
export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id || !session.user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const employeeId = searchParams.get("employeeId")
    const storeId = searchParams.get("storeId")
    const status = searchParams.get("status")
    const startDate = searchParams.get("startDate")
    const endDate = searchParams.get("endDate")
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "50")

    const tenantDb = await getTenantClient(session.user.id, session.user.tenantId)

    // Build where clause
    const where: any = {}

    if (employeeId) {
      where.employeeId = employeeId
    }

    if (storeId && storeId !== "all") {
      where.storeId = storeId
    }

    if (status && status !== "all") {
      where.status = status
    }

    if (startDate) {
      where.clockIn = {
        ...where.clockIn,
        gte: new Date(startDate)
      }
    }

    if (endDate) {
      where.clockIn = {
        ...where.clockIn,
        lte: new Date(endDate)
      }
    }

    // Get total count
    const total = await tenantDb.employeeAttendance.count({ where })

    // Get attendance records
    const attendances = await tenantDb.employeeAttendance.findMany({
      where,
      include: {
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            role: true,
          }
        },
        store: {
          select: {
            id: true,
            name: true,
          }
        }
      },
      orderBy: {
        clockIn: "desc"
      },
      skip: (page - 1) * limit,
      take: limit,
    })

    return NextResponse.json({
      attendances,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    })
  } catch (error) {
    console.error("Error fetching attendance:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

// POST - Clock in (create new attendance record)
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id || !session.user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await req.json()
    const { employeeId, storeId, status, notes } = body

    if (!employeeId) {
      return NextResponse.json(
        { error: "Employee ID is required" },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, session.user.tenantId)

    // Check if employee exists
    const employee = await tenantDb.employee.findUnique({
      where: { id: employeeId }
    })

    if (!employee) {
      return NextResponse.json(
        { error: "Employee not found" },
        { status: 404 }
      )
    }

    // Check if employee already has an active clock-in (no clock-out)
    const activeAttendance = await tenantDb.employeeAttendance.findFirst({
      where: {
        employeeId,
        clockOut: null
      }
    })

    if (activeAttendance) {
      return NextResponse.json(
        { 
          error: "Employee already clocked in",
          attendance: activeAttendance
        },
        { status: 400 }
      )
    }

    // Create new attendance record
    const attendance = await tenantDb.employeeAttendance.create({
      data: {
        employeeId,
        storeId: storeId || null,
        clockIn: new Date(),
        status: status || "PRESENT",
        notes: notes || null,
      },
      include: {
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            role: true,
          }
        },
        store: {
          select: {
            id: true,
            name: true,
          }
        }
      }
    })

    return NextResponse.json({
      success: true,
      attendance,
      message: "Clocked in successfully"
    })
  } catch (error) {
    console.error("Error clocking in:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
