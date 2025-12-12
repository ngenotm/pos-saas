import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET /api/tenant/timesheets - List timesheets with filters
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const searchParams = request.nextUrl.searchParams
    const tenantId = searchParams.get("tenantId") || (session.user as any).tenantId

    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    const projectId = searchParams.get("projectId")
    const taskId = searchParams.get("taskId")
    const employeeId = searchParams.get("employeeId")
    const status = searchParams.get("status")
    const startDate = searchParams.get("startDate")
    const endDate = searchParams.get("endDate")
    const billable = searchParams.get("billable")
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "50")
    const skip = (page - 1) * limit

    const prisma = await getTenantClient(session.user.id, tenantId)

    // Build where clause
    const where: any = {}

    if (projectId) {
      where.projectId = projectId
    }

    if (taskId) {
      where.taskId = taskId
    }

    if (employeeId) {
      where.employeeId = employeeId
    }

    if (status) {
      where.status = status as any
    }

    if (billable !== null) {
      where.billable = billable === 'true'
    }

    if (startDate && endDate) {
      where.date = {
        gte: new Date(startDate),
        lte: new Date(endDate),
      }
    } else if (startDate) {
      where.date = {
        gte: new Date(startDate),
      }
    } else if (endDate) {
      where.date = {
        lte: new Date(endDate),
      }
    }

    // Fetch timesheets with pagination
    const [timesheets, total] = await Promise.all([
      (prisma as any).timesheet.findMany({
        where,
        include: {
          project: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
          task: {
            select: {
              id: true,
              title: true,
              taskNumber: true,
            },
          },
          employee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          approver: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
        },
        orderBy: { date: 'desc' },
        skip,
        take: limit,
      }),
      (prisma as any).timesheet.count({ where }),
    ])

    // Calculate totals
    const totals = await (prisma as any).timesheet.aggregate({
      where,
      _sum: {
        hours: true,
        totalAmount: true,
      },
    })

    return NextResponse.json({
      timesheets,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      summary: {
        totalHours: totals._sum.hours || 0,
        totalAmount: totals._sum.totalAmount || 0,
      },
    })
  } catch (error) {
    console.error("Error fetching timesheets:", error)
    return NextResponse.json(
      { error: "Failed to fetch timesheets" },
      { status: 500 }
    )
  }
}

// POST /api/tenant/timesheets - Create a new timesheet entry
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const tenantId = request.headers.get("x-tenant-id") || (session.user as any).tenantId

    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    const body = await request.json()
    const {
      projectId,
      taskId,
      employeeId,
      date,
      startTime,
      endTime,
      hours,
      description,
      notes,
      billable,
      hourlyRate,
      status,
    } = body

    // Validation
    if (!projectId || !employeeId || !date || !hours) {
      return NextResponse.json(
        { error: "Project ID, employee ID, date, and hours are required" },
        { status: 400 }
      )
    }

    if (parseFloat(hours) <= 0 || parseFloat(hours) > 24) {
      return NextResponse.json(
        { error: "Hours must be between 0 and 24" },
        { status: 400 }
      )
    }

    const prisma = await getTenantClient(session.user.id, tenantId)

    // Calculate total amount if hourly rate provided
    const hoursDecimal = parseFloat(hours)
    const rate = hourlyRate ? parseFloat(hourlyRate) : null
    const totalAmount = rate ? hoursDecimal * rate : null

    // Create timesheet entry
    const timesheet = await (prisma as any).timesheet.create({
      data: {
        projectId,
        taskId: taskId || null,
        employeeId,
        date: new Date(date),
        startTime: startTime ? new Date(startTime) : null,
        endTime: endTime ? new Date(endTime) : null,
        hours: hoursDecimal,
        description,
        notes,
        billable: billable !== undefined ? billable : true,
        hourlyRate: rate,
        totalAmount,
        status: status || 'DRAFT',
      },
      include: {
        project: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        task: {
          select: {
            id: true,
            title: true,
            taskNumber: true,
          },
        },
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    })

    // Update task actual hours if task is specified
    if (taskId) {
      await (prisma as any).task.update({
        where: { id: taskId },
        data: {
          actualHours: {
            increment: hoursDecimal,
          },
        },
      })
    }

    return NextResponse.json(timesheet, { status: 201 })
  } catch (error) {
    console.error("Error creating timesheet:", error)
    return NextResponse.json(
      { error: "Failed to create timesheet" },
      { status: 500 }
    )
  }
}
