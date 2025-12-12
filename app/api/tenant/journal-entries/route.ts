import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { getTenantClient } from '@/lib/tenant-context'
import { generateJournalEntryNumber } from '@/lib/journal-entry-number'
import { validateCreateJournalEntry } from '@/lib/journal-entry-validator'

// GET /api/tenant/journal-entries - List journal entries
export async function GET(request: NextRequest) {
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

    // Get query parameters for filtering
    const searchParams = request.nextUrl.searchParams
    const storeId = searchParams.get('storeId')
    const status = searchParams.get('status')
    const startDate = searchParams.get('startDate')
    const endDate = searchParams.get('endDate')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const skip = (page - 1) * limit

    // Build filter
    const where: any = {}
    
    // Filter by storeId (required)
    if (storeId) {
      where.storeId = storeId
    }
    
    if (status) {
      where.status = status
    }
    if (startDate || endDate) {
      where.date = {}
      if (startDate) where.date.gte = new Date(startDate)
      if (endDate) where.date.lte = new Date(endDate)
    }

    // Fetch entries with pagination
    const [entries, total] = await Promise.all([
      tenantPrisma.journalEntry.findMany({
        where,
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
        orderBy: {
          date: 'desc',
        },
        skip,
        take: limit,
      }),
      tenantPrisma.journalEntry.count({ where }),
    ])

    return NextResponse.json({
      entries,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    })
  } catch (error: any) {
    console.error('Error fetching journal entries:', error)
    return NextResponse.json(
      { error: 'Failed to fetch journal entries', details: error.message },
      { status: 500 }
    )
  }
}

// POST /api/tenant/journal-entries - Create new journal entry
export async function POST(request: NextRequest) {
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

    const body = await request.json()
    const { storeId, date, description, reference, lines } = body

    // Validate storeId
    if (!storeId) {
      return NextResponse.json(
        { error: 'Store ID is required' },
        { status: 400 }
      )
    }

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

    // Validate the journal entry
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

    // Generate entry number
    const entryNumber = await generateJournalEntryNumber(tenantPrisma)

    // Create journal entry
    const entry = await tenantPrisma.journalEntry.create({
      data: {
        storeId,
        entryNumber,
        date: entryData.date,
        description,
        reference: reference || null,
        status: 'DRAFT',
        createdById: employee.id,
        lineItems: {
          create: lines.map((line: any, index: number) => ({
            storeId,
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
      entry,
      message: 'Journal entry created successfully',
    })
  } catch (error: any) {
    console.error('Error creating journal entry:', error)
    
    // Handle validation errors
    if (error.name === 'JournalEntryValidationError') {
      return NextResponse.json(
        { error: error.message, type: 'validation_error' },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { error: 'Failed to create journal entry', details: error.message },
      { status: 500 }
    )
  }
}
