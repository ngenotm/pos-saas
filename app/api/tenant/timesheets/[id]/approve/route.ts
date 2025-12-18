import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// PATCH /api/tenant/timesheets/[id]/approve - Approve a timesheet entry
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const tenantId = request.headers.get("x-tenant-id") || (session.user as any).tenantId

    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    const prisma = await getTenantClient(session.user.id, tenantId)

    // Check if timesheet exists
    const timesheet = await (prisma as any).timesheet.findUnique({
      where: { id: (await params).id },
    })

    if (!timesheet) {
      return NextResponse.json({ error: "Timesheet not found" }, { status: 404 })
    }

    if (timesheet.status !== 'SUBMITTED') {
      return NextResponse.json(
        { error: "Only submitted timesheets can be approved" },
        { status: 400 }
      )
    }

    // Approve timesheet
    const updatedTimesheet = await (prisma as any).timesheet.update({
      where: { id: (await params).id },
      data: {
        status: 'APPROVED',
        approvedBy: session.user.id,
        approvedAt: new Date(),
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
        approver: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    })

    return NextResponse.json(updatedTimesheet)
  } catch (error) {
    console.error("Error approving timesheet:", error)
    return NextResponse.json(
      { error: "Failed to approve timesheet" },
      { status: 500 }
    )
  }
}
