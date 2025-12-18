import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET - List purchase orders with filters and pagination
export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get("tenantId") || (session.user as any).tenantId

    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    // Pagination
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "10")
    const skip = (page - 1) * limit

    // Filters
    const supplierId = searchParams.get("supplierId")
    const storeId = searchParams.get("storeId")
    const status = searchParams.get("status")
    const search = searchParams.get("search")
    const startDate = searchParams.get("startDate")
    const endDate = searchParams.get("endDate")

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Build where clause
    const where: any = {}

    if (supplierId) {
      where.supplierId = supplierId
    }

    if (storeId) {
      where.storeId = storeId
    }

    if (status) {
      where.status = status as any
    }

    if (search) {
      where.OR = [
        { poNumber: { contains: search, mode: 'insensitive' } },
        { reference: { contains: search, mode: 'insensitive' } },
        { supplier: { name: { contains: search, mode: 'insensitive' } } },
      ]
    }

    if (startDate || endDate) {
      where.orderDate = {}
      if (startDate) {
        where.orderDate.gte = new Date(startDate)
      }
      if (endDate) {
        where.orderDate.lte = new Date(endDate)
      }
    }

    // Get purchase orders with pagination
    const [purchaseOrders, total] = await Promise.all([
      tenantDb.purchaseOrder.findMany({
        where,
        include: {
          supplier: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
            }
          },
          store: {
            select: {
              id: true,
              name: true,
            }
          },
          items: {
            select: {
              id: true,
              description: true,
              quantity: true,
              receivedQty: true,
              unitPrice: true,
              total: true,
            }
          }
        },
        orderBy: { orderDate: 'desc' },
        skip,
        take: limit,
      }),
      tenantDb.purchaseOrder.count({ where }),
    ])

    return NextResponse.json({
      purchaseOrders,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      }
    })

  } catch (error) {
    console.error("Error fetching purchase orders:", error)
    return NextResponse.json(
      { error: "Failed to fetch purchase orders" },
      { status: 500 }
    )
  }
}

// POST - Create new purchase order
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await req.json()
    const tenantId = body.tenantId || (session.user as any).tenantId

    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    // Basic validation
    if (!body.supplierId) {
      return NextResponse.json({ error: "Supplier is required" }, { status: 400 })
    }

    if (!body.storeId) {
      return NextResponse.json({ error: "Store is required" }, { status: 400 })
    }

    if (!body.items || body.items.length === 0) {
      return NextResponse.json({ error: "At least one item is required" }, { status: 400 })
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Verify supplier exists
    const supplier = await tenantDb.supplier.findUnique({
      where: { id: body.supplierId }
    })

    if (!supplier) {
      return NextResponse.json(
        { error: "Supplier not found" },
        { status: 404 }
      )
    }

    // Verify store exists
    const store = await tenantDb.store.findUnique({
      where: { id: body.storeId }
    })

    if (!store) {
      return NextResponse.json(
        { error: "Store not found" },
        { status: 404 }
      )
    }

    // Generate PO number
    const year = new Date().getFullYear()
    const lastPO = await tenantDb.purchaseOrder.findFirst({
      where: {
        storeId: body.storeId,
        poNumber: {
          startsWith: `PO-${year}-`
        }
      },
      orderBy: { createdAt: 'desc' }
    })

    let poNumber = `PO-${year}-0001`
    if (lastPO) {
      const lastNumber = parseInt(lastPO.poNumber.split('-')[2])
      const nextNumber = (lastNumber + 1).toString().padStart(4, '0')
      poNumber = `PO-${year}-${nextNumber}`
    }

    // Create purchase order with items and taxes
    const purchaseOrder = await tenantDb.purchaseOrder.create({
      data: {
        poNumber,
        supplierId: body.supplierId,
        storeId: body.storeId,
        orderDate: new Date(body.orderDate),
        expectedDate: body.expectedDate ? new Date(body.expectedDate) : null,
        reference: body.reference || null,
        subtotal: body.subtotal,
        taxAmount: body.taxAmount,
        total: body.total,
        status: body.status || 'DRAFT',
        notes: body.notes || null,
        createdBy: session.user.id,
        items: {
          create: body.items.map((item: any) => ({
            productId: item.productId || null,
            variantCombinationId: item.variantCombinationId || null,
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            subtotal: item.subtotal,
            taxAmount: item.taxAmount,
            total: item.total,
            receivedQty: 0,
            taxes: {
              create: item.taxes.map((tax: any) => ({
                taxId: tax.taxId,
                taxName: tax.taxName,
                taxRate: tax.taxRate,
                taxType: tax.taxType,
                taxAmount: tax.taxAmount,
              }))
            }
          }))
        }
      },
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          }
        },
        store: {
          select: {
            id: true,
            name: true,
          }
        },
        items: {
          include: {
            taxes: true,
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
              }
            }
          }
        }
      }
    })

    return NextResponse.json({ purchaseOrder }, { status: 201 })

  } catch (error) {
    console.error("Error creating purchase order:", error)
    return NextResponse.json(
      { error: "Failed to create purchase order" },
      { status: 500 }
    )
  }
}
