import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET /api/tenant/tasks - List tasks with filters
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
    const search = searchParams.get("search")
    const status = searchParams.get("status")
    const priority = searchParams.get("priority")
    const assigneeId = searchParams.get("assigneeId")
    const reporterId = searchParams.get("reporterId")
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "50")
    const skip = (page - 1) * limit

    const prisma = await getTenantClient(session.user.id, tenantId)

    // Build where clause
    const where: any = {}

    if (projectId) {
      where.projectId = projectId
    }

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { taskNumber: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ]
    }

    if (status) {
      where.status = status as any
    }

    if (priority) {
      where.priority = priority as any
    }

    if (assigneeId) {
      where.assigneeId = assigneeId
    }

    if (reporterId) {
      where.reporterId = reporterId
    }

    // Fetch tasks with pagination
    const [tasks, total] = await Promise.all([
      (prisma as any).task.findMany({
        where,
        include: {
          project: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
          assignee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          reporter: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          parentTask: {
            select: {
              id: true,
              title: true,
              taskNumber: true,
            },
          },
          _count: {
            select: {
              subTasks: true,
              timesheets: true,
              comments: true,
            },
          },
        },
        orderBy: [
          { sortOrder: 'asc' },
          { createdAt: 'desc' },
        ],
        skip,
        take: limit,
      }),
      (prisma as any).task.count({ where }),
    ])

    return NextResponse.json({
      tasks,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    })
  } catch (error) {
    console.error("Error fetching tasks:", error)
    return NextResponse.json(
      { error: "Failed to fetch tasks" },
      { status: 500 }
    )
  }
}

// POST /api/tenant/tasks - Create a new task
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
      parentTaskId,
      title,
      description,
      taskNumber,
      assigneeId,
      reporterId,
      status,
      priority,
      startDate,
      dueDate,
      estimatedHours,
      tags,
      labels,
      customFields,
    } = body

    // Validation
    if (!projectId || !title || !taskNumber) {
      return NextResponse.json(
        { error: "Project ID, title, and task number are required" },
        { status: 400 }
      )
    }

    const prisma = await getTenantClient(session.user.id, tenantId)

    // Check if task number exists in project
    const existingTask = await (prisma as any).task.findFirst({
      where: {
        projectId,
        taskNumber,
      },
    })

    if (existingTask) {
      return NextResponse.json(
        { error: "Task number already exists in this project" },
        { status: 400 }
      )
    }

    // Create task
    const task = await (prisma as any).task.create({
      data: {
        projectId,
        parentTaskId: parentTaskId || null,
        title,
        description,
        taskNumber,
        assigneeId: assigneeId || null,
        reporterId: reporterId || session.user.id,
        status: status || 'TODO',
        priority: priority || 'MEDIUM',
        startDate: startDate ? new Date(startDate) : null,
        dueDate: dueDate ? new Date(dueDate) : null,
        estimatedHours: estimatedHours ? parseFloat(estimatedHours) : null,
        tags: tags || [],
        labels: labels || [],
        customFields: customFields || null,
      },
      include: {
        project: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        assignee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        reporter: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    })

    // Create history entry
    await (prisma as any).taskHistory.create({
      data: {
        taskId: task.id,
        employeeId: session.user.id,
        action: 'CREATED',
        newValue: JSON.stringify({ title, status: task.status }),
      },
    })

    return NextResponse.json(task, { status: 201 })
  } catch (error) {
    console.error("Error creating task:", error)
    return NextResponse.json(
      { error: "Failed to create task" },
      { status: 500 }
    )
  }
}
