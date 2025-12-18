import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { getTenantClient } from '@/lib/tenant-context'

// GET /api/tenant/accounts/[id] - Get account by ID
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const tenantId = session.user.tenantId
    if (!tenantId) {
      return NextResponse.json({ error: 'No tenant selected' }, { status: 400 })
    }

    const tenantPrisma = await getTenantClient(session.user.id, tenantId)

    const account = await tenantPrisma.account.findUnique({
      where: { id: (await params).id },
      include: {
        parent: {
          select: {
            id: true,
            code: true,
            name: true,
          },
        },
        children: {
          select: {
            id: true,
            code: true,
            name: true,
            type: true,
            balance: true,
            isActive: true,
          },
          orderBy: {
            code: 'asc',
          },
        },
        journalLines: {
          take: 10,
          orderBy: {
            createdAt: 'desc',
          },
          include: {
            journalEntry: {
              select: {
                id: true,
                entryNumber: true,
                date: true,
                description: true,
                status: true,
              },
            },
          },
        },
      },
    })

    if (!account) {
      return NextResponse.json({ error: 'Account not found' }, { status: 404 })
    }

    return NextResponse.json({ account })
  } catch (error: any) {
    console.error('Error fetching account:', error)
    return NextResponse.json(
      { error: 'Failed to fetch account', details: error.message },
      { status: 500 }
    )
  }
}

// PATCH /api/tenant/accounts/[id] - Update account
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const tenantId = session.user.tenantId
    if (!tenantId) {
      return NextResponse.json({ error: 'No tenant selected' }, { status: 400 })
    }

    const tenantPrisma = await getTenantClient(session.user.id, tenantId)

    // Check if account exists
    const existingAccount = await tenantPrisma.account.findUnique({
      where: { id: (await params).id },
    })

    if (!existingAccount) {
      return NextResponse.json({ error: 'Account not found' }, { status: 404 })
    }

    const body = await request.json()
    const { code, name, type, category, description, parentId, isActive } = body

    // If code is being changed, check for duplicates
    if (code && code !== existingAccount.code) {
      const duplicateAccount = await tenantPrisma.account.findUnique({
        where: { code },
      })

      if (duplicateAccount) {
        return NextResponse.json(
          { error: `Account with code '${code}' already exists` },
          { status: 409 }
        )
      }
    }

    // Update account
    const updatedAccount = await tenantPrisma.account.update({
      where: { id: (await params).id },
      data: {
        ...(code && { code }),
        ...(name && { name }),
        ...(type && { type }),
        ...(category && { category }),
        ...(description !== undefined && { description }),
        ...(parentId !== undefined && { parentId }),
        ...(isActive !== undefined && { isActive }),
      },
      include: {
        parent: {
          select: {
            id: true,
            code: true,
            name: true,
          },
        },
      },
    })

    return NextResponse.json({
      success: true,
      account: updatedAccount,
      message: 'Account updated successfully',
    })
  } catch (error: any) {
    console.error('Error updating account:', error)
    return NextResponse.json(
      { error: 'Failed to update account', details: error.message },
      { status: 500 }
    )
  }
}

// DELETE /api/tenant/accounts/[id] - Delete account
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const tenantId = session.user.tenantId
    if (!tenantId) {
      return NextResponse.json({ error: 'No tenant selected' }, { status: 400 })
    }

    const tenantPrisma = await getTenantClient(session.user.id, tenantId)

    // Check if account exists
    const existingAccount = await tenantPrisma.account.findUnique({
      where: { id: (await params).id },
      include: {
        journalLines: true,
        children: true,
      },
    })

    if (!existingAccount) {
      return NextResponse.json({ error: 'Account not found' }, { status: 404 })
    }

    // Check if account has journal entries
    if (existingAccount.journalLines.length > 0) {
      return NextResponse.json(
        {
          error: 'Cannot delete account with existing journal entries. Consider deactivating it instead.',
        },
        { status: 400 }
      )
    }

    // Check if account has children
    if (existingAccount.children.length > 0) {
      return NextResponse.json(
        {
          error: 'Cannot delete account with child accounts. Delete child accounts first.',
        },
        { status: 400 }
      )
    }

    // Delete account
    await tenantPrisma.account.delete({
      where: { id: (await params).id },
    })

    return NextResponse.json({
      success: true,
      message: 'Account deleted successfully',
    })
  } catch (error: any) {
    console.error('Error deleting account:', error)
    return NextResponse.json(
      { error: 'Failed to delete account', details: error.message },
      { status: 500 }
    )
  }
}
