import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { getTenantClient } from '@/lib/tenant-context'
import { validateCanVoidEntry } from '@/lib/journal-entry-validator'
import { updateAccountBalances } from '@/lib/update-account-balances'

// POST /api/tenant/journal-entries/[id]/void - Void a journal entry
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

    // Check if can void (must be POSTED)
    validateCanVoidEntry(existingEntry.status)

    // Reverse account balances first
    await updateAccountBalances(tenantPrisma, (await params).id, 'void')

    // Update status to VOID
    const voidedEntry = await tenantPrisma.journalEntry.update({
      where: { id: (await params).id },
      data: {
        status: 'VOID',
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

    return NextResponse.json({
      success: true,
      entry: voidedEntry,
      message: 'Journal entry voided successfully',
    })
  } catch (error: any) {
    console.error('Error voiding journal entry:', error)

    // Handle validation errors
    if (error.name === 'JournalEntryValidationError') {
      return NextResponse.json(
        { error: error.message, type: 'validation_error' },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { error: 'Failed to void journal entry', details: error.message },
      { status: 500 }
    )
  }
}
