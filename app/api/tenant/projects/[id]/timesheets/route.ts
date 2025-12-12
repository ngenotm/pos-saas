import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET /api/tenant/projects/[id]/timesheets - Get all timesheets for a project
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const searchParams = request.nextUrl.searchParams
    const tenantId = searchParams.get("tenantId") || (session.user as any).tenantId

    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    const prisma = await getTenantClient(session.user.id, tenantId)
    
    const timesheets = await (prisma as any).timesheet.findMany({
      where: { projectId: id },
      include: {
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        task: {
          select: {
            id: true,
            taskNumber: true,
            title: true,
          },
        },
        project: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
      orderBy: {
        date: 'desc',
      },
    })

    return NextResponse.json(timesheets)
  } catch (error) {
    console.error("Error fetching timesheets:", error)
    return NextResponse.json(
      { error: "Failed to fetch timesheets" },
      { status: 500 }
    )
  }
}

// POST /api/tenant/projects/[id]/timesheets - Create a new timesheet for a project
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const tenantId = request.headers.get("x-tenant-id") || (session.user as any).tenantId

    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    const body = await request.json()
    const prisma = await getTenantClient(session.user.id, tenantId)

    // Validate required fields
    if (!body.date || !body.hours || !body.employeeId) {
      return NextResponse.json(
        { error: "Date, hours, and employee are required" },
        { status: 400 }
      )
    }

    // Check if project exists
    const project = await (prisma as any).project.findUnique({
      where: { id },
    })

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 })
    }

    // Create timesheet
    const timesheet = await (prisma as any).timesheet.create({
      data: {
        date: new Date(body.date),
        hours: parseFloat(body.hours),
        description: body.description,
        status: body.status || "DRAFT",
        projectId: id,
        taskId: body.taskId || null,
        employeeId: body.employeeId,
        billable: body.isBillable !== undefined ? body.isBillable : true,
      },
      include: {
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        task: {
          select: {
            id: true,
            taskNumber: true,
            title: true,
          },
        },
        project: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
    })

    return NextResponse.json(timesheet, { status: 201 })
  } catch (error) {
    console.error("Error creating timesheet:", error)
    return NextResponse.json(
      { error: "Failed to create timesheet" },
      { status: 500 }
    )
  }
}
