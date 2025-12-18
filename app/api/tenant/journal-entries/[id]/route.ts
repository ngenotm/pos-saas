import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { getTenantClient } from '@/lib/tenant-context'
import {
  validateCanModifyEntry,
  validateCreateJournalEntry,
} from '@/lib/journal-entry-validator'

// GET /api/tenant/journal-entries/[id] - Get journal entry by ID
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

    const entry = await tenantPrisma.journalEntry.findUnique({
      where: { id: (await params).id },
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
                type: true,
              },
            },
          },
          orderBy: {
            lineNumber: 'asc',
          },
        },
      },
    })

    if (!entry) {
      return NextResponse.json(
        { error: 'Journal entry not found' },
        { status: 404 }
      )
    }

    // Transform the response to match frontend expectations
    const response = {
      ...entry,
      lines: entry.lineItems, // Rename lineItems to lines
      lineItems: undefined, // Remove lineItems
    }

    return NextResponse.json(response)
  } catch (error: any) {
    console.error('Error fetching journal entry:', error)
    return NextResponse.json(
      { error: 'Failed to fetch journal entry', details: error.message },
      { status: 500 }
    )
  }
}

// PATCH /api/tenant/journal-entries/[id] - Update draft journal entry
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

    // Get existing entry
    const existingEntry = await tenantPrisma.journalEntry.findUnique({
      where: { id: (await params).id },
    })

    if (!existingEntry) {
      return NextResponse.json(
        { error: 'Journal entry not found' },
        { status: 404 }
      )
    }

    // Check if can modify (must be DRAFT)
    validateCanModifyEntry(existingEntry.status)

    const body = await request.json()
    const { date, description, reference, lines } = body

    // Validate the updated entry
    const entryData = {
      date: new Date(date),
      description,
      lines: lines.map((line: any) => ({
        accountId: line.accountId,
        description: line.description,
        debit: parseFloat(line.debit) || 0,
        credit: parseFloat(line.credit) || 0,
      })),
    }

    await validateCreateJournalEntry(entryData, tenantPrisma)

    // Delete existing lines and create new ones
    await tenantPrisma.journalEntryLine.deleteMany({
      where: { journalEntryId: (await params).id },
    })

    // Update entry
    const updatedEntry = await tenantPrisma.journalEntry.update({
      where: { id: (await params).id },
      data: {
        date: entryData.date,
        description,
        reference: reference || null,
        lineItems: {
          create: lines.map((line: any, index: number) => ({
            accountId: line.accountId,
            description: line.description || null,
            debit: parseFloat(line.debit) || 0,
            credit: parseFloat(line.credit) || 0,
            lineNumber: index + 1,
          })),
        },
      },
      include: {
        createdBy: {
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
      entry: updatedEntry,
      message: 'Journal entry updated successfully',
    })
  } catch (error: any) {
    console.error('Error updating journal entry:', error)

    // Handle validation errors
    if (error.name === 'JournalEntryValidationError') {
      return NextResponse.json(
        { error: error.message, type: 'validation_error' },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { error: 'Failed to update journal entry', details: error.message },
      { status: 500 }
    )
  }
}

// DELETE /api/tenant/journal-entries/[id] - Delete draft journal entry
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

    // Get existing entry
    const existingEntry = await tenantPrisma.journalEntry.findUnique({
      where: { id: (await params).id },
    })

    if (!existingEntry) {
      return NextResponse.json(
        { error: 'Journal entry not found' },
        { status: 404 }
      )
    }

    // Check if can delete (must be DRAFT)
    validateCanModifyEntry(existingEntry.status)

    // Delete entry (lines will be cascade deleted)
    await tenantPrisma.journalEntry.delete({
      where: { id: (await params).id },
    })

    return NextResponse.json({
      success: true,
      message: 'Journal entry deleted successfully',
    })
  } catch (error: any) {
    console.error('Error deleting journal entry:', error)

    // Handle validation errors
    if (error.name === 'JournalEntryValidationError') {
      return NextResponse.json(
        { error: error.message, type: 'validation_error' },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { error: 'Failed to delete journal entry', details: error.message },
      { status: 500 }
    )
  }
}
