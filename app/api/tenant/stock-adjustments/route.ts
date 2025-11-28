import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { getTenantClient } from '@/lib/tenant-context'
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
        { store: { name: { contains: search, mode: 'insensitive' } } },
        { notes: { contains: search, mode: 'insensitive' } },
        { referenceNumber: { contains: search, mode: 'insensitive' } },
      ]
    }

    // Get all adjustment transactions grouped by reference number (batch)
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
    const groupedAdjustments = transactions.reduce((acc, transaction) => {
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
      acc[refNumber].items.push(transaction)
      return acc
    }, {} as Record<string, any>)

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
      { error: 'Failed to fetch stock adjustments' },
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

    const body = await request.json()
    const { storeId, notes, items } = body

    // Validate required fields
    if (!storeId || !items || items.length === 0) {
      return NextResponse.json(
        { error: 'Store and items are required' },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Generate a unique reference number for this adjustment batch
    const referenceNumber = `ADJ-${Date.now()}`

    // Process each adjustment item
    const transactionPromises = items.map(async (item: any) => {
      const { productId, countedStock } = item

      // Get current product stock
      const product = await tenantDb.product.findUnique({
        where: { id: productId },
        select: { stock: true },
      })

      if (!product) {
        throw new Error(`Product ${productId} not found`)
      }

      const previousStock = product.stock
      const newStock = countedStock
      const difference = newStock - previousStock

      // Skip if no difference
      if (difference === 0) {
        return null
      }

      // Determine transaction type
      const type = difference > 0 ? 'IN' : 'OUT'
      const quantity = Math.abs(difference)

      // Create inventory transaction
      const transaction = await tenantDb.inventoryTransaction.create({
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
      })

      // Update product stock
      await tenantDb.product.update({
        where: { id: productId },
        data: { stock: newStock },
      })

      return transaction
    })

    const results = await Promise.all(transactionPromises)
    const transactions = results.filter((t) => t !== null)

    return NextResponse.json({
      success: true,
      referenceNumber,
      transactionsCreated: transactions.length,
      transactions,
    })
  } catch (error: any) {
    console.error('Error creating stock adjustment:', error)
    return NextResponse.json(
      { error: error.message || 'Failed to create stock adjustment' },
      { status: 500 }
    )
  }
}
