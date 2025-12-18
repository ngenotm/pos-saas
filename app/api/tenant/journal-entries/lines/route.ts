import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { getTenantClient } from '@/lib/tenant-context'

// GET /api/tenant/journal-entries/lines - Get all journal entry lines with filters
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

    // Parse query parameters
    const searchParams = request.nextUrl.searchParams
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '50')
    const storeId = searchParams.get('storeId')
    const accountType = searchParams.get('accountType')
    const status = searchParams.get('status')
    const startDate = searchParams.get('startDate')
    const endDate = searchParams.get('endDate')
    const sortBy = searchParams.get('sortBy') || 'date'
    const sortOrder = searchParams.get('sortOrder') || 'desc'

    // Build where clause
    const where: any = {}

    // Filter by store
    if (storeId) {
      where.storeId = storeId
    }

    // Initialize nested objects
    const journalEntryFilter: any = {}
    const dateFilter: any = {}

    // Filter by journal entry status
    if (status && status !== 'all') {
      journalEntryFilter.status = status
    }

    // Filter by date range
    if (startDate) {
      dateFilter.gte = new Date(startDate)
    }
    if (endDate) {
      dateFilter.lte = new Date(endDate)
    }

    // Add date filter if any date is set
    if (startDate || endDate) {
      journalEntryFilter.date = dateFilter
    }

    // Add journal entry filter if any condition is set
    if (Object.keys(journalEntryFilter).length > 0) {
      where.journalEntry = journalEntryFilter
    }

    // Filter by account type
    if (accountType && accountType !== 'all') {
      where.account = {
        type: accountType,
      }
    }

    // Build order by
    let orderBy: any = {}
    switch (sortBy) {
      case 'date':
        orderBy = { journalEntry: { date: sortOrder } }
        break
      case 'entryNumber':
        orderBy = { journalEntry: { entryNumber: sortOrder } }
        break
      case 'account':
        orderBy = { account: { code: sortOrder } }
        break
      default:
        orderBy = { journalEntry: { date: sortOrder } }
    }

    // Count total
    const total = await tenantPrisma.journalEntryLine.count({ where })

    // Fetch lines
    const lines = await tenantPrisma.journalEntryLine.findMany({
      where,
      include: {
        journalEntry: {
          select: {
            id: true,
            entryNumber: true,
            date: true,
            description: true,
            reference: true,
            status: true,
          },
        },
        account: {
          select: {
            id: true,
            code: true,
            name: true,
            type: true,
            category: true,
          },
        },
      },
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
    })

    return NextResponse.json({
      lines,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    })
  } catch (error: any) {
    console.error('Error fetching journal entry lines:', error)
    return NextResponse.json(
      { error: 'Failed to fetch journal entry lines', details: error.message },
      { status: 500 }
    )
  }
}
