import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { getTenantClient } from '@/lib/tenant-context'
import { validateCanPostEntry } from '@/lib/journal-entry-validator'
import { updateAccountBalances } from '@/lib/update-account-balances'

// POST /api/tenant/journal-entries/[id]/post - Post a journal entry
export async function POST(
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

    // Get employee record for current user
    const employee = await tenantPrisma.employee.findUnique({
      where: { userId: session.user.id },
    })

    if (!employee) {
      return NextResponse.json(
        { error: 'Employee record not found for current user' },
        { status: 403 }
      )
    }

    // Get existing entry
    const existingEntry = await tenantPrisma.journalEntry.findUnique({
      where: { id: (await params).id },
      include: {
        lineItems: true,
      },
    })

    if (!existingEntry) {
      return NextResponse.json(
        { error: 'Journal entry not found' },
        { status: 404 }
      )
    }

    // Check if can post (must be DRAFT)
    validateCanPostEntry(existingEntry.status)

    // Update status to POSTED
    const postedEntry = await tenantPrisma.journalEntry.update({
      where: { id: (await params).id },
      data: {
        status: 'POSTED',
        approvedById: employee.id,
        approvedAt: new Date(),
      },
      include: {
        createdBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        approvedBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        lineItems: {
          include: {
            account: {
              select: {
                id: true,
                code: true,
                name: true,
              },
            },
          },
          orderBy: {
            lineNumber: 'asc',
          },
        },
      },
    })

    // Update account balances
    await updateAccountBalances(tenantPrisma, (await params).id, 'post')

    return NextResponse.json({
      success: true,
      entry: postedEntry,
      message: 'Journal entry posted successfully',
    })
  } catch (error: any) {
    console.error('Error posting journal entry:', error)

    // Handle validation errors
    if (error.name === 'JournalEntryValidationError') {
      return NextResponse.json(
        { error: error.message, type: 'validation_error' },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { error: 'Failed to post journal entry', details: error.message },
      { status: 500 }
    )
  }
}
