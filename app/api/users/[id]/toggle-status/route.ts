import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import prisma from "@/lib/prisma-main"
import { getTenantClient } from "@/lib/tenant-context"

// PUT - Toggle user active status (enable/disable)
export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id || !session.user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Check if current user has permission (OWNER or ADMIN only)
    const currentMember = await prisma.tenantMember.findUnique({
      where: {
        tenantId_userId: {
          tenantId: session.user.tenantId,
          userId: session.user.id,
        }
      }
    })

    if (!currentMember || (currentMember.role !== "OWNER" && currentMember.role !== "ADMIN")) {
      return NextResponse.json(
        { error: "Insufficient permissions. Only owners and admins can enable/disable users." },
        { status: 403 }
      )
    }

    const userId = (await params).id
    const body = await req.json()
    const { isActive } = body

    if (typeof isActive !== "boolean") {
      return NextResponse.json(
        { error: "isActive must be a boolean" },
        { status: 400 }
      )
    }

    // Check if user exists
    const user = await prisma.user.findUnique({
      where: { id: userId }
    })

    if (!user) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      )
    }

    // Verify the target user is a member of the current tenant
    const targetMember = await prisma.tenantMember.findUnique({
      where: {
        tenantId_userId: {
          tenantId: session.user.tenantId,
          userId: userId,
        }
      }
    })

    if (!targetMember) {
      return NextResponse.json(
        { error: "User is not a member of your tenant" },
        { status: 403 }
      )
    }

    // Prevent disabling yourself
    if (userId === session.user.id) {
      return NextResponse.json(
        { error: "Cannot disable your own account" },
        { status: 400 }
      )
    }

    // Prevent disabling the last active owner
    if (!isActive && targetMember.role === "OWNER") {
      const activeOwners = await prisma.tenantMember.count({
        where: {
          tenantId: session.user.tenantId,
          role: "OWNER",
          user: {
            isActive: true
          }
        }
      })

      if (activeOwners <= 1) {
        return NextResponse.json(
          { error: "Cannot disable the last active owner of the tenant" },
          { status: 400 }
        )
      }
    }

    // Update user status
    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        isActive,
      }
    })

    // Also update the employee status in the tenant database if they have an employee record
    try {
      const tenantPrisma = await getTenantClient(session.user.id, session.user.tenantId)
      
      const employee = await tenantPrisma.employee.findUnique({
        where: { userId: userId }
      })

      if (employee) {
        await tenantPrisma.employee.update({
          where: { userId: userId },
          data: { isActive }
        })
        console.log(`Synced employee status for userId: ${userId}, isActive: ${isActive}`)
      }
    } catch (error) {
      console.error('Error syncing employee status:', error)
      // Continue even if employee sync fails - user status is already updated
    }

    return NextResponse.json({
      success: true,
      message: `User ${isActive ? "enabled" : "disabled"} successfully`,
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
        name: updatedUser.name,
        isActive: updatedUser.isActive,
      }
    })
  } catch (error) {
    console.error("Error toggling user status:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
