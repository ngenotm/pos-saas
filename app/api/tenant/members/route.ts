import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import mainPrisma from '@/lib/prisma-main'

export async function GET(request: NextRequest) {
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

    const searchParams = request.nextUrl.searchParams
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '10')
    const search = searchParams.get('search') || ''
    const role = searchParams.get('role') || ''
    const status = searchParams.get('status') || ''

    // Build where clause
    const where: any = {
      tenantId,
    }

    if (role && role !== 'all') {
      where.role = role
    }

    if (status && status !== 'all') {
      where.status = status
    }

    // Get tenant members with user details
    const members = await mainPrisma.tenantMember.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
            isActive: true,
            createdAt: true,
          },
        },
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    // Filter by search term if provided
    let filteredMembers = members
    if (search) {
      filteredMembers = members.filter((member) => {
        const searchLower = search.toLowerCase()
        return (
          member.user.email?.toLowerCase().includes(searchLower) ||
          member.user.name?.toLowerCase().includes(searchLower) ||
          member.role.toLowerCase().includes(searchLower)
        )
      })
    }

    // Pagination
    const total = filteredMembers.length
    const totalPages = Math.ceil(total / limit)
    const paginatedMembers = filteredMembers.slice((page - 1) * limit, page * limit)

    // Get inviter names for each member
    const membersWithInviterNames = await Promise.all(
      paginatedMembers.map(async (member) => {
        let inviterName = null
        if (member.invitedBy) {
          const inviter = await mainPrisma.user.findUnique({
            where: { id: member.invitedBy },
            select: { name: true, email: true },
          })
          inviterName = inviter?.name || inviter?.email || 'Unknown'
        }
        return {
          ...member,
          inviterName,
        }
      })
    )

    // Get current user's role
    const currentMember = await mainPrisma.tenantMember.findUnique({
      where: {
        tenantId_userId: {
          tenantId,
          userId: session.user.id,
        },
      },
      select: {
        role: true,
      },
    })

    return NextResponse.json({
      members: membersWithInviterNames,
      currentUserRole: currentMember?.role || null,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    })
  } catch (error) {
    console.error('Error fetching tenant members:', error)
    return NextResponse.json(
      { error: 'Failed to fetch tenant members' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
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

    // Check if user has permission (only OWNER and ADMIN can invite)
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
        { error: 'Only owners and admins can invite members' },
        { status: 403 }
      )
    }

    const body = await request.json()
    const { email, role } = body

    if (!email || !role) {
      return NextResponse.json(
        { error: 'Email and role are required' },
        { status: 400 }
      )
    }

    // Check if user exists
    let user = await mainPrisma.user.findUnique({
      where: { email },
    })

    // If user doesn't exist, create invitation (in a real app, you'd send an email)
    if (!user) {
      return NextResponse.json(
        { error: 'User not found. They need to create an account first.' },
        { status: 404 }
      )
    }

    // Check if already a member
    const existingMember = await mainPrisma.tenantMember.findUnique({
      where: {
        tenantId_userId: {
          tenantId,
          userId: user.id,
        },
      },
    })

    if (existingMember) {
      return NextResponse.json(
        { error: 'User is already a member of this tenant' },
        { status: 409 }
      )
    }

    // Create tenant member
    const member = await mainPrisma.tenantMember.create({
      data: {
        tenantId,
        userId: user.id,
        role,
        status: 'ACTIVE',
        invitedBy: session.user.id,
        joinedAt: new Date(),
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

    return NextResponse.json(member, { status: 201 })
  } catch (error) {
    console.error('Error inviting member:', error)
    return NextResponse.json(
      { error: 'Failed to invite member' },
      { status: 500 }
    )
  }
}
