import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET - List inventory transactions with pagination and filters
export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(req.url)
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "10")
    const search = searchParams.get("search") || ""
    const type = searchParams.get("type") || ""
    
    const tenantId = searchParams.get("tenantId") || session.user.tenantId
    
    if (!tenantId) {
      return NextResponse.json(
        { error: "No tenant selected" },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Build where clause
    const where: any = {}
    
    if (search) {
      where.OR = [
        { product: { name: { contains: search, mode: 'insensitive' } } },
        { product: { sku: { contains: search, mode: 'insensitive' } } },
        { referenceNumber: { contains: search, mode: 'insensitive' } },
        { reason: { contains: search, mode: 'insensitive' } },
      ]
    }
    
    if (type && (type === "IN" || type === "OUT")) {
      where.type = type
    }

    // Get total count
    const total = await tenantDb.inventoryTransaction.count({ where })

    // Get paginated transactions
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
        variantCombination: {
          select: {
            id: true,
            sku: true,
            options: {
              select: {
                option: {
                  select: {
                    value: true,
                    displayOrder: true,
                    template: {
                      select: {
                        name: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
        store: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      skip: (page - 1) * limit,
      take: limit,
    })

    return NextResponse.json({
      transactions,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    })
  } catch (error: any) {
    console.error("Error fetching inventory transactions:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch inventory transactions" },
      { status: 500 }
    )
  }
}

// POST - Create new inventory transaction and update product stock
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const body = await req.json()
    const {
      tenantId,
      productId,
      variantCombinationId, // NEW: Support for variant combinations
      storeId,
      type,
      quantity,
      reason,
      referenceNumber,
      notes,
    } = body

    // Validation
    if (!productId || !storeId || !type || !quantity) {
      return NextResponse.json(
        { error: "Product, store, type, and quantity are required" },
        { status: 400 }
      )
    }

    if (!tenantId) {
      return NextResponse.json(
        { error: "Tenant ID is required" },
        { status: 400 }
      )
    }

    if (type !== "IN" && type !== "OUT") {
      return NextResponse.json(
        { error: "Type must be either IN or OUT" },
        { status: 400 }
      )
    }

    if (quantity <= 0) {
      return NextResponse.json(
        { error: "Quantity must be greater than 0" },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Get current stock based on whether it's a variant or not
    let previousStock: number
    let newStock: number
    let productName: string
    let variantLabel: string | null = null

    if (variantCombinationId) {
      // Handle variant combination stock
      const variant = await tenantDb.productVariantCombination.findUnique({
        where: { id: variantCombinationId },
        include: {
          product: {
            select: {
              id: true,
              name: true,
              sku: true,
            },
          },
          options: {
            include: {
              option: {
                include: {
                  template: {
                    select: {
                      name: true,
                    },
                  },
                },
              },
            },
          },
        },
      })

      if (!variant) {
        return NextResponse.json(
          { error: "Variant combination not found" },
          { status: 404 }
        )
      }

      previousStock = variant.stock
      productName = variant.product.name
      variantLabel = variant.options.map(o => o.option.value).join(" + ")

      // Calculate new stock
      if (type === "IN") {
        newStock = previousStock + quantity
      } else {
        newStock = previousStock - quantity
        if (newStock < 0) {
          return NextResponse.json(
            { error: `Insufficient stock for variant (${variantLabel}). Current: ${previousStock}, requested: ${quantity}` },
            { status: 400 }
          )
        }
      }

      // Create transaction and update variant stock
      const [transaction] = await Promise.all([
        tenantDb.inventoryTransaction.create({
          data: {
            productId,
            variantCombinationId, // Store variant reference
            storeId,
            type,
            quantity,
            previousStock,
            newStock,
            reason: reason || null,
            referenceNumber: referenceNumber || null,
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
            variantCombination: {
              select: {
                id: true,
                sku: true,
                options: {
                  select: {
                    option: {
                      select: {
                        value: true,
                        displayOrder: true,
                        template: {
                          select: {
                            name: true,
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
            store: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        }),
        tenantDb.productVariantCombination.update({
          where: { id: variantCombinationId },
          data: { stock: newStock },
        }),
      ])

      return NextResponse.json(transaction, { status: 201 })
    } else {
      // Handle regular product stock
      const product = await tenantDb.product.findUnique({
        where: { id: productId },
        select: { 
          stock: true,
          name: true,
          sku: true,
        },
      })

      if (!product) {
        return NextResponse.json(
          { error: "Product not found" },
          { status: 404 }
        )
      }

      previousStock = product.stock
      productName = product.name

      // Calculate new stock
      if (type === "IN") {
        newStock = previousStock + quantity
      } else {
        newStock = previousStock - quantity
        if (newStock < 0) {
          return NextResponse.json(
            { error: `Insufficient stock. Current: ${previousStock}, requested: ${quantity}` },
            { status: 400 }
          )
        }
      }

      // Create transaction and update product stock
      const [transaction] = await Promise.all([
        tenantDb.inventoryTransaction.create({
          data: {
            productId,
            variantCombinationId: null,
            storeId,
            type,
            quantity,
            previousStock,
            newStock,
            reason: reason || null,
            referenceNumber: referenceNumber || null,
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
            store: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        }),
        tenantDb.product.update({
          where: { id: productId },
          data: { stock: newStock },
        }),
      ])

      return NextResponse.json(transaction, { status: 201 })
    }
  } catch (error: any) {
    console.error("Error creating inventory transaction:", error)
    return NextResponse.json(
      { error: error.message || "Failed to create inventory transaction" },
      { status: 500 }
    )
  }
}
