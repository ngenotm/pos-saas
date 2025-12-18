import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET /api/tenant/projects/[id]/members - Get all team members for a project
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
    
    const members = await (prisma as any).projectMember.findMany({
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
        project: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    })

    return NextResponse.json(members)
  } catch (error) {
    console.error("Error fetching team members:", error)
    return NextResponse.json(
      { error: "Failed to fetch team members" },
      { status: 500 }
    )
  }
}

// POST /api/tenant/projects/[id]/members - Add a team member to a project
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
    if (!body.employeeId || !body.role) {
      return NextResponse.json(
        { error: "Employee and role are required" },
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

    // Check if member already exists
    const existingMember = await (prisma as any).projectMember.findFirst({
      where: {
        projectId: id,
        employeeId: body.employeeId,
      },
    })

    if (existingMember) {
      return NextResponse.json(
        { error: "Employee is already a member of this project" },
        { status: 400 }
      )
    }

    // Add member
    const member = await (prisma as any).projectMember.create({
      data: {
        projectId: id,
        employeeId: body.employeeId,
        role: body.role,
        hourlyRate: body.hourlyRate ? parseFloat(body.hourlyRate) : null,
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
        project: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
    })

    return NextResponse.json(member, { status: 201 })
  } catch (error) {
    console.error("Error adding team member:", error)
    return NextResponse.json(
      { error: "Failed to add team member" },
      { status: 500 }
    )
  }
}

// DELETE /api/tenant/projects/[id]/members/[memberId] - Remove a team member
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
    const memberId = searchParams.get("memberId")

    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    if (!memberId) {
      return NextResponse.json({ error: "Member ID is required" }, { status: 400 })
    }

    const prisma = await getTenantClient(session.user.id, tenantId)

    // Check if member exists
    const member = await (prisma as any).projectMember.findUnique({
      where: { id: memberId },
    })

    if (!member || member.projectId !== id) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 })
    }

    // Delete member
    await (prisma as any).projectMember.delete({
      where: { id: memberId },
    })

    return NextResponse.json({ success: true, message: "Member removed successfully" })
  } catch (error) {
    console.error("Error removing team member:", error)
    return NextResponse.json(
      { error: "Failed to remove team member" },
      { status: 500 }
    )
  }
}
