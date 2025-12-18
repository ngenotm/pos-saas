import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET /api/tenant/projects/[id] - Get a single project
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
    const project = await (prisma as any).project.findUnique({
      where: { id },
      include: {
        client: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
          },
        },
        manager: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        tasks: {
          include: {
            assignee: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
          },
          orderBy: {
            createdAt: 'desc',
          },
        },
        timesheets: {
          include: {
            employee: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
            task: {
              select: {
                id: true,
                taskNumber: true,
                title: true,
              },
            },
          },
          orderBy: {
            date: 'desc',
          },
        },
        members: {
          include: {
            employee: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
        },
        _count: {
          select: {
            tasks: true,
            timesheets: true,
            comments: true,
          },
        },
      },
    })

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 })
    }

    return NextResponse.json(project)
  } catch (error) {
    console.error("Error fetching project:", error)
    return NextResponse.json(
      { error: "Failed to fetch project" },
      { status: 500 }
    )
  }
}

// PATCH /api/tenant/projects/[id] - Update a project
export async function PATCH(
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

    // Check if project exists
    const existingProject = await (prisma as any).project.findUnique({
      where: { id },
    })

    if (!existingProject) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 })
    }

    // Get employee ID if available
    const employee = await (prisma as any).employee.findFirst({
      where: { userId: session.user.id },
    })

    // Track changes for history logging
    const changedFields: Array<{
      field: string
      oldValue: string
      newValue: string
    }> = []

    // Prepare update data
    const updateData: any = {}

    if (body.name !== undefined) updateData.name = body.name
    if (body.description !== undefined) updateData.description = body.description
    if (body.clientId !== undefined) updateData.clientId = body.clientId || null
    if (body.managerId !== undefined) updateData.managerId = body.managerId || null
    
    // Track status changes
    if (body.status !== undefined && body.status !== existingProject.status) {
      updateData.status = body.status
      changedFields.push({
        field: "status",
        oldValue: existingProject.status,
        newValue: body.status,
      })
    }
    
    if (body.priority !== undefined && body.priority !== existingProject.priority) {
      updateData.priority = body.priority
      changedFields.push({
        field: "priority",
        oldValue: existingProject.priority,
        newValue: body.priority,
      })
    }
    
    if (body.startDate !== undefined) updateData.startDate = body.startDate ? new Date(body.startDate) : null
    if (body.endDate !== undefined) updateData.endDate = body.endDate ? new Date(body.endDate) : null
    if (body.actualStartDate !== undefined) updateData.actualStartDate = body.actualStartDate ? new Date(body.actualStartDate) : null
    if (body.actualEndDate !== undefined) updateData.actualEndDate = body.actualEndDate ? new Date(body.actualEndDate) : null
    if (body.budget !== undefined) updateData.budget = body.budget ? parseFloat(body.budget) : null
    if (body.currency !== undefined) updateData.currency = body.currency
    if (body.progress !== undefined) updateData.progress = parseInt(body.progress)
    if (body.isActive !== undefined) updateData.isActive = body.isActive
    
    // Track archival changes
    if (body.isArchived !== undefined && body.isArchived !== existingProject.isArchived) {
      updateData.isArchived = body.isArchived
      changedFields.push({
        field: "isArchived",
        oldValue: String(existingProject.isArchived),
        newValue: String(body.isArchived),
      })
    }
    
    if (body.tags !== undefined) updateData.tags = body.tags
    if (body.color !== undefined) updateData.color = body.color
    if (body.customFields !== undefined) updateData.customFields = body.customFields

    // Update project and log history in a transaction
    try {
      const project = await (prisma as any).$transaction(async (tx: any) => {
        // Update project
        const updatedProject = await tx.project.update({
          where: { id },
          data: updateData,
          include: {
            client: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
            manager: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
        })

        // Log changes to history only if update succeeded
        if (changedFields.length > 0) {
          const historyRecords = changedFields.map((change) => ({
            id: `ch_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            projectId: id,
            employeeId: employee?.id || null,
            action: change.field === "status" ? "STATUS_CHANGED" : 
                    change.field === "priority" ? "PRIORITY_CHANGED" :
                    change.field === "isArchived" && change.newValue === "true" ? "ARCHIVED" :
                    change.field === "isArchived" && change.newValue === "false" ? "UNARCHIVED" :
                    "UPDATED",
            field: change.field,
            oldValue: change.oldValue,
            newValue: change.newValue,
            reason: body.reason || null,
            createdAt: new Date(),
          }))

          await tx.projectHistory.createMany({
            data: historyRecords,
          })
        }

        return updatedProject
      })

      return NextResponse.json(project)
    } catch (updateError) {
      console.error("Error updating project or creating history:", updateError)
      // If transaction fails, nothing is committed - neither project update nor history
      throw updateError
    }
  } catch (error) {
    console.error("Error updating project:", error)
    return NextResponse.json(
      { error: "Failed to update project" },
      { status: 500 }
    )
  }
}

// DELETE /api/tenant/projects/[id] - Delete a project
export async function DELETE(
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

    // Check if project exists
    const existingProject = await (prisma as any).project.findUnique({
      where: { id },
    })

    if (!existingProject) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 })
    }

    // Delete project (cascade will delete related tasks, timesheets, etc.)
    await (prisma as any).project.delete({
      where: { id },
    })

    return NextResponse.json({ success: true, message: "Project deleted successfully" })
  } catch (error) {
    console.error("Error deleting project:", error)
    return NextResponse.json(
      { error: "Failed to delete project" },
      { status: 500 }
    )
  }
}
