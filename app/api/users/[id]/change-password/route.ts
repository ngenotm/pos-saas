import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import prisma from "@/lib/prisma-main"
import bcrypt from "bcryptjs"

// PUT - Change user password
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
        { error: "Insufficient permissions. Only owners and admins can change passwords." },
        { status: 403 }
      )
    }

    const userId = (await params).id
    const body = await req.json()
    const { newPassword } = body

    if (!newPassword) {
      return NextResponse.json(
        { error: "New password is required" },
        { status: 400 }
      )
    }

    if (newPassword.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters" },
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

    // Prevent changing your own password through this endpoint (should use profile)
    if (userId === session.user.id) {
      return NextResponse.json(
        { error: "Cannot change your own password here. Use profile settings." },
        { status: 400 }
      )
    }

    // Hash the new password
    const hashedPassword = await bcrypt.hash(newPassword, 10)

    // Update user password
    await prisma.user.update({
      where: { id: userId },
      data: {
        password: hashedPassword,
      }
    })

    return NextResponse.json({
      success: true,
      message: "Password changed successfully"
    })
  } catch (error) {
    console.error("Error changing password:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
