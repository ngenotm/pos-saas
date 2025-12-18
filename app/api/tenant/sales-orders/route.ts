import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET - List sales orders with filters and pagination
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
    const customerId = searchParams.get("customerId")
    const storeId = searchParams.get("storeId")
    const status = searchParams.get("status")
    const search = searchParams.get("search")
    const startDate = searchParams.get("startDate")
    const endDate = searchParams.get("endDate")

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Build where clause
    const where: any = {}

    if (customerId) {
      where.customerId = customerId
    }

    if (storeId) {
      where.storeId = storeId
    }

    if (status) {
      where.status = status as any
    }

    if (search) {
      where.OR = [
        { soNumber: { contains: search, mode: 'insensitive' } },
        { reference: { contains: search, mode: 'insensitive' } },
        { 
          customer: { 
            OR: [
              { firstName: { contains: search, mode: 'insensitive' } },
              { lastName: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
            ]
          } 
        },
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

    // Get sales orders with pagination
    const [salesOrders, total] = await Promise.all([
      tenantDb.salesOrder.findMany({
        where,
        include: {
          customer: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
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
          invoice: {
            select: {
              id: true,
              invoiceNumber: true,
              status: true,
            }
          },
          items: {
            select: {
              id: true,
              description: true,
              quantity: true,
              deliveredQty: true,
              unitPrice: true,
              total: true,
            }
          }
        },
        orderBy: { orderDate: 'desc' },
        skip,
        take: limit,
      }),
      tenantDb.salesOrder.count({ where }),
    ])

    return NextResponse.json({
      salesOrders,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      }
    })

  } catch (error) {
    console.error("Error fetching sales orders:", error)
    return NextResponse.json(
      { error: "Failed to fetch sales orders" },
      { status: 500 }
    )
  }
}

// POST - Create new sales order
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
    if (!body.customerId) {
      return NextResponse.json({ error: "Customer is required" }, { status: 400 })
    }

    if (!body.storeId) {
      return NextResponse.json({ error: "Store is required" }, { status: 400 })
    }

    if (!body.items || body.items.length === 0) {
      return NextResponse.json({ error: "At least one item is required" }, { status: 400 })
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Verify customer exists
    const customer = await tenantDb.customer.findUnique({
      where: { id: body.customerId }
    })

    if (!customer) {
      return NextResponse.json(
        { error: "Customer not found" },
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

    // Generate SO number
    const year = new Date().getFullYear()
    const lastSO = await tenantDb.salesOrder.findFirst({
      where: {
        storeId: body.storeId,
        soNumber: {
          startsWith: `SO-${year}-`
        }
      },
      orderBy: { createdAt: 'desc' }
    })

    let soNumber = `SO-${year}-0001`
    if (lastSO) {
      const lastNumber = parseInt(lastSO.soNumber.split('-')[2])
      const nextNumber = (lastNumber + 1).toString().padStart(4, '0')
      soNumber = `SO-${year}-${nextNumber}`
    }

    // Create sales order with items and taxes
    const salesOrder = await tenantDb.salesOrder.create({
      data: {
        soNumber,
        customerId: body.customerId,
        storeId: body.storeId,
        orderDate: new Date(body.orderDate),
        expectedDeliveryDate: body.expectedDeliveryDate ? new Date(body.expectedDeliveryDate) : null,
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
            deliveredQty: 0,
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
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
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

    return NextResponse.json({ salesOrder }, { status: 201 })

  } catch (error) {
    console.error("Error creating sales order:", error)
    return NextResponse.json(
      { error: "Failed to create sales order" },
      { status: 500 }
    )
  }
}
