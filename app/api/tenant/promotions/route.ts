import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET - List promotions with pagination and search
export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "10")
    const search = searchParams.get("search") || ""
    const isActive = searchParams.get("isActive")
    const promotionType = searchParams.get("promotionType")
    
    // Get tenantId from query params or session
    const tenantId = searchParams.get("tenantId") || (session.user as any).tenantId

    if (!tenantId) {
      console.error("No tenant ID found:", { sessionUser: session.user })
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    const where = {} as any

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } }
      ]
    }

    if (isActive !== null && isActive !== undefined && isActive !== "") {
      where.isActive = isActive === "true"
    }

    if (promotionType) {
      where.promotionType = promotionType
    }

    const total = await tenantDb.promotion.count({ where })

    const promotions = await tenantDb.promotion.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        products: {
          include: {
            product: true
          }
        },
        categories: {
          include: {
            category: true
          }
        },
        store: true,
        conditions: {
          include: {
            productX: true,
            productY: true
          }
        }
      }
    })

    return NextResponse.json({
      promotions,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    })
  } catch (error: any) {
    console.error("Error fetching promotions:", error)
    return NextResponse.json({ 
      error: error.message || "Failed to fetch promotions",
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined
    }, { status: 500 })
  }
}

// POST - Create new promotion
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    
    const body = await req.json()
    const { 
      tenantId, 
      name, 
      description, 
      promotionType,
      discountType,
      discountValue,
      minQuantity,
      maxQuantity,
      minAmount,
      maxAmount,
      startDate,
      endDate,
      isActive,
      storeId,
      maxUses,
      applicableProducts,
      applicableCategories,
      conditions
    } = body

    if (!name || !promotionType) {
      return NextResponse.json({ error: "Name and promotion type are required" }, { status: 400 })
    }

    if (!tenantId) {
      return NextResponse.json({ error: "Tenant ID is required" }, { status: 400 })
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // If no storeId provided, get the first store
    let finalStoreId = storeId
    if (!finalStoreId) {
      const firstStore = await tenantDb.store.findFirst({ where: { isActive: true } })
      if (!firstStore) {
        return NextResponse.json({ error: "No active store found" }, { status: 400 })
      }
      finalStoreId = firstStore.id
    }

    // Create promotion
    const promotion = await tenantDb.promotion.create({
      data: {
        name,
        description: description || null,
        promotionType,
        discountType: discountType || 'percentage',
        discountValue: discountValue || 0,
        minQuantity: minQuantity || null,
        maxQuantity: maxQuantity || null,
        minAmount: minAmount || null,
        maxAmount: maxAmount || null,
        startDate: startDate ? new Date(startDate) : new Date(),
        endDate: endDate ? new Date(endDate) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
        isActive: isActive !== undefined ? isActive : true,
        storeId: finalStoreId,
        maxUses: maxUses || null,
        products: applicableProducts && applicableProducts.length > 0 ? {
          create: applicableProducts.map((productId: string) => ({
            productId
          }))
        } : undefined,
        categories: applicableCategories && applicableCategories.length > 0 ? {
          create: applicableCategories.map((categoryId: string) => ({
            categoryId
          }))
        } : undefined,
        conditions: conditions && conditions.length > 0 ? {
          create: conditions.map((condition: any) => ({
            productXId: condition.productXId || null,
            operator: condition.operator || "greater_than_or_eql",
            quantityX: condition.quantityX || 1,
            productYId: condition.productYId || null,
            quantityY: condition.quantityY || null,
            isActive: condition.isActive !== undefined ? condition.isActive : true
          }))
        } : undefined
      },
      include: {
        products: {
          include: {
            product: true
          }
        },
        categories: {
          include: {
            category: true
          }
        },
        store: true,
        conditions: {
          include: {
            productX: true,
            productY: true
          }
        }
      }
    })

    return NextResponse.json(promotion, { status: 201 })
  } catch (error: any) {
    console.error("Error creating promotion:", error)
    return NextResponse.json({ error: error.message || "Failed to create promotion" }, { status: 500 })
  }
}