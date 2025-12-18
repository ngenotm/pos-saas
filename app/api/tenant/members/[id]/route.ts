import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import mainPrisma from '@/lib/prisma-main'
import { getTenantClient } from '@/lib/tenant-context'

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const tenantId = session.user.tenantId
    
    if (!tenantId) {
      return NextResponse.json(
        { error: 'No tenant selected' },
        { status: 400 }
      )
    }

    // Check if user has permission
    const currentMember = await mainPrisma.tenantMember.findUnique({
      where: {
        tenantId_userId: {
          tenantId,
          userId: session.user.id,
        },
      },
    })

    if (!currentMember || (currentMember.role !== 'OWNER' && currentMember.role !== 'ADMIN')) {
      return NextResponse.json(
        { error: 'Only owners and admins can update members' },
        { status: 403 }
      )
    }

    const body = await request.json()
    const { role, status } = body

    // Get the member to update
    const member = await mainPrisma.tenantMember.findUnique({
      where: { id: (await params).id },
      include: {
        user: true,
      },
    })

    if (!member || member.tenantId !== tenantId) {
      return NextResponse.json(
        { error: 'Member not found' },
        { status: 404 }
      )
    }

    // Prevent changing own role/status
    if (member.userId === session.user.id) {
      return NextResponse.json(
        { error: 'You cannot change your own role or status' },
        { status: 400 }
      )
    }

    // Prevent removing the last owner
    if (member.role === 'OWNER' && role !== 'OWNER') {
      const ownerCount = await mainPrisma.tenantMember.count({
        where: {
          tenantId,
          role: 'OWNER',
          status: 'ACTIVE',
        },
      })

      if (ownerCount <= 1) {
        return NextResponse.json(
          { error: 'Cannot change role of the last owner' },
          { status: 400 }
        )
      }
    }

    // Update member
    const updatedMember = await mainPrisma.tenantMember.update({
      where: { id: (await params).id },
      data: {
        role: role || member.role,
        status: status || member.status,
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
          },
        },
      },
    })

    return NextResponse.json(updatedMember)
  } catch (error) {
    console.error('Error updating member:', error)
    return NextResponse.json(
      { error: 'Failed to update member' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const tenantId = session.user.tenantId
    
    if (!tenantId) {
      return NextResponse.json(
        { error: 'No tenant selected' },
        { status: 400 }
      )
    }

    // Check if user has permission
    const currentMember = await mainPrisma.tenantMember.findUnique({
      where: {
        tenantId_userId: {
          tenantId,
          userId: session.user.id,
        },
      },
    })

    if (!currentMember || (currentMember.role !== 'OWNER' && currentMember.role !== 'ADMIN')) {
      return NextResponse.json(
        { error: 'Only owners and admins can remove members' },
        { status: 403 }
      )
    }

    // Get the member to remove
    const member = await mainPrisma.tenantMember.findUnique({
      where: { id: (await params).id },
    })

    if (!member || member.tenantId !== tenantId) {
      return NextResponse.json(
        { error: 'Member not found' },
        { status: 404 }
      )
    }

    // Prevent removing self
    if (member.userId === session.user.id) {
      return NextResponse.json(
        { error: 'You cannot remove yourself' },
        { status: 400 }
      )
    }

    // Prevent removing the last owner
    if (member.role === 'OWNER') {
      const ownerCount = await mainPrisma.tenantMember.count({
        where: {
          tenantId,
          role: 'OWNER',
          status: 'ACTIVE',
        },
      })

      if (ownerCount <= 1) {
        return NextResponse.json(
          { error: 'Cannot remove the last owner' },
          { status: 400 }
        )
      }
    }

    // Get tenant database client
    const tenantPrisma = await getTenantClient(session.user.id, tenantId)

    // First, deactivate the employee in the tenant database if they have one
    if (member.userId) {
      try {
        const employee = await tenantPrisma.employee.findUnique({
          where: { userId: member.userId }
        })

        if (employee) {
          await tenantPrisma.employee.update({
            where: { userId: member.userId },
            data: { isActive: false }
          })
          console.log(`Deactivated employee for userId: ${member.userId}`)
        }
      } catch (error) {
        console.error('Error deactivating employee:', error)
        // Continue with member deletion even if employee update fails
      }
    }

    // Delete member
    await mainPrisma.tenantMember.delete({
      where: { id: (await params).id },
    })

    return NextResponse.json({ message: 'Member removed successfully' })
  } catch (error) {
    console.error('Error removing member:', error)
    return NextResponse.json(
      { error: 'Failed to remove member' },
      { status: 500 }
    )
  }
}
