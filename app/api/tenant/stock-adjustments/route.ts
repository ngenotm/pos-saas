import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { getTenantClient } from '@/lib/tenant-context'
import mainPrisma from '@/lib/prisma-main'

// GET /api/tenant/stock-adjustments - List stock adjustments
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

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Get user info for display
    const user = await mainPrisma.user.findUnique({
      where: { id: session.user.id },
      select: { name: true, email: true },
    })

    // Build where clause for transactions with reason 'Stock Adjustment'
    const where: any = {
      reason: 'Stock Adjustment',
    }

    if (search) {
      where.OR = [
        { store: { name: { contains: search, mode: 'insensitive' as any } } },
        { notes: { contains: search, mode: 'insensitive' as any } },
        { referenceNumber: { contains: search, mode: 'insensitive' as any } },
      ]
    }

    // Get all adjustment transactions
    const transactions = await tenantDb.inventoryTransaction.findMany({
      where,
      include: {
        product: {
          select: {
            id: true,
            name: true,
            sku: true,
          },
        },
        store: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    // Group transactions by reference number (each adjustment creates multiple transactions)
    const groupedAdjustments = transactions.reduce((acc: Record<string, any>, transaction: any) => {
      const refNumber = transaction.referenceNumber || transaction.id
      if (!acc[refNumber]) {
        acc[refNumber] = {
          id: refNumber,
          storeId: transaction.storeId,
          store: transaction.store,
          adjustedBy: user?.name || user?.email || 'Unknown',
          notes: transaction.notes,
          createdAt: transaction.createdAt,
          items: [],
        }
      }
      acc[refNumber].items.push({
        id: transaction.id,
        product: transaction.product,
        previousStock: transaction.previousStock,
        newStock: transaction.newStock,
        quantity: transaction.quantity,
        type: transaction.type,
      })
      return acc
    }, {})

    const adjustmentsList = Object.values(groupedAdjustments)

    // Pagination
    const total = adjustmentsList.length
    const totalPages = Math.ceil(total / limit)
    const paginatedAdjustments = adjustmentsList.slice((page - 1) * limit, page * limit)

    return NextResponse.json({
      adjustments: paginatedAdjustments,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    })
  } catch (error) {
    console.error('Error fetching stock adjustments:', error)
    return NextResponse.json(
      { error: 'Failed to fetch stock adjustments', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}

// POST /api/tenant/stock-adjustments - Create new stock adjustment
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

    const body = await request.json()
    const { storeId, notes, items } = body

    // Validate required fields
    if (!storeId) {
      return NextResponse.json(
        { error: 'Store is required' },
        { status: 400 }
      )
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: 'At least one item is required' },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Verify store exists
    const store = await tenantDb.store.findUnique({
      where: { id: storeId },
    })

    if (!store) {
      return NextResponse.json(
        { error: 'Store not found' },
        { status: 404 }
      )
    }

    // Generate a unique reference number for this adjustment batch
    const referenceNumber = `ADJ-${Date.now()}`

    // Validate all items first
    for (const item of items) {
      if (!item.productId || item.countedStock === undefined || item.countedStock === null) {
        return NextResponse.json(
          { error: 'Each item must have productId and countedStock' },
          { status: 400 }
        )
      }

      if (item.countedStock < 0) {
        return NextResponse.json(
          { error: 'Counted stock cannot be negative' },
          { status: 400 }
        )
      }

      const product = await tenantDb.product.findUnique({
        where: { id: item.productId },
      })

      if (!product) {
        return NextResponse.json(
          { error: `Product with ID ${item.productId} not found` },
          { status: 404 }
        )
      }
    }

    // Process each adjustment item in a transaction
    const result = await tenantDb.$transaction(async (tx: any) => {
      const createdTransactions = []

      for (const item of items) {
        const { productId, countedStock } = item

        // Get current product stock
        const product = await tx.product.findUnique({
          where: { id: productId },
          select: { stock: true, name: true, sku: true },
        })

        if (!product) {
          throw new Error(`Product ${productId} not found`)
        }

        const previousStock = product.stock
        const newStock = parseInt(countedStock.toString())
        const difference = newStock - previousStock

        // Skip if no difference
        if (difference === 0) {
          continue
        }

        // Determine transaction type
        const type = difference > 0 ? 'IN' : 'OUT'
        const quantity = Math.abs(difference)

        // Create inventory transaction
        const transaction = await tx.inventoryTransaction.create({
          data: {
            productId,
            storeId,
            type,
            quantity,
            previousStock,
            newStock,
            reason: 'Stock Adjustment',
            referenceNumber,
            notes: notes || null,
          },
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
              },
            },
          },
        })

        // Update product stock
        await tx.product.update({
          where: { id: productId },
          data: { stock: newStock },
        })

        createdTransactions.push(transaction)
      }

      return createdTransactions
    })

    if (result.length === 0) {
      return NextResponse.json(
        { error: 'No stock changes detected. All counted stocks match current stocks.' },
        { status: 400 }
      )
    }

    return NextResponse.json({
      success: true,
      referenceNumber,
      transactionsCreated: result.length,
      transactions: result,
      message: `Successfully adjusted stock for ${result.length} product(s)`,
    })
  } catch (error: any) {
    console.error('Error creating stock adjustment:', error)
    return NextResponse.json(
      { error: error.message || 'Failed to create stock adjustment' },
      { status: 500 }
    )
  }
}
