import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET /api/tenant/gift-cards - List gift cards
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const tenantId = searchParams.get("tenantId") || session.user.tenantId
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "10")
    const search = searchParams.get("search") || ""
    const status = searchParams.get("status") || ""

    if (!tenantId) {
      return NextResponse.json(
        { error: "No tenant selected" },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)
    const skip = (page - 1) * limit

    // Build where clause
    const where: any = {}
    
    if (search) {
      where.OR = [
        { cardNumber: { contains: search, mode: "insensitive" } },
        { recipientName: { contains: search, mode: "insensitive" } },
        { recipientEmail: { contains: search, mode: "insensitive" } },
      ]
    }

    if (status) {
      where.status = status
    }

    const [giftCards, total] = await Promise.all([
      tenantDb.giftCard.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          customer: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          transactions: {
            take: 5,
            orderBy: { createdAt: "desc" },
          },
        },
      }),
      tenantDb.giftCard.count({ where }),
    ])

    return NextResponse.json({
      giftCards,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    })
  } catch (error) {
    console.error("Error fetching gift cards:", error)
    return NextResponse.json(
      { error: "Failed to fetch gift cards" },
      { status: 500 }
    )
  }
}

// POST /api/tenant/gift-cards - Create gift card
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { tenantId, ...data } = body
    const finalTenantId = tenantId || session.user.tenantId

    if (!finalTenantId) {
      return NextResponse.json(
        { error: "No tenant selected" },
        { status: 400 }
      )
    }

    // Generate card number if not provided
    if (!data.cardNumber) {
      data.cardNumber = `GC${Date.now()}${Math.floor(Math.random() * 10000)}`
    }

    // Set current balance to initial balance
    data.currentBalance = data.initialBalance

    const tenantDb = await getTenantClient(session.user.id, finalTenantId)
    const giftCard = await tenantDb.giftCard.create({
      data,
      include: {
        customer: true,
      },
    })

    // Create initial transaction
    await tenantDb.giftCardTransaction.create({
      data: {
        giftCardId: giftCard.id,
        type: "ISSUE",
        amount: giftCard.initialBalance,
        balanceBefore: 0,
        balanceAfter: giftCard.initialBalance,
        notes: "Gift card issued",
      },
    })

    return NextResponse.json(giftCard, { status: 201 })
  } catch (error: any) {
    console.error("Error creating gift card:", error)
    return NextResponse.json(
      { error: error.message || "Failed to create gift card" },
      { status: 500 }
    )
  }
}
