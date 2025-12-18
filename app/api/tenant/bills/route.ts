import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET - List bills with filters and pagination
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
        { billNumber: { contains: search, mode: 'insensitive' } },
        { reference: { contains: search, mode: 'insensitive' } },
        { supplier: { name: { contains: search, mode: 'insensitive' } } },
      ]
    }

    if (startDate || endDate) {
      where.billDate = {}
      if (startDate) {
        where.billDate.gte = new Date(startDate)
      }
      if (endDate) {
        where.billDate.lte = new Date(endDate)
      }
    }

    // Get bills with pagination
    const [bills, total] = await Promise.all([
      tenantDb.bill.findMany({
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
              unitPrice: true,
              total: true,
            }
          },
          _count: {
            select: {
              payments: true,
            }
          }
        },
        orderBy: { billDate: 'desc' },
        skip,
        take: limit,
      }),
      tenantDb.bill.count({ where }),
    ])

    // Transform bills to match UI expectations
    const transformedBills = bills.map(bill => ({
      ...bill,
      amountPaid: bill.paidAmount,
      amountDue: bill.balanceDue,
    }))

    return NextResponse.json({
      bills: transformedBills,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      }
    })

  } catch (error) {
    console.error("Error fetching bills:", error)
    return NextResponse.json(
      { error: "Failed to fetch bills" },
      { status: 500 }
    )
  }
}

// POST - Create new bill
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

    // Simple validation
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

    // Generate bill number
    const year = new Date().getFullYear()
    const lastBill = await tenantDb.bill.findFirst({
      where: {
        storeId: body.storeId,
        billNumber: {
          startsWith: `BILL-${year}-`
        }
      },
      orderBy: { createdAt: 'desc' }
    })

    let billNumber = body.billNumber || `BILL-${year}-0001`
    if (!body.billNumber && lastBill) {
      const lastNumber = parseInt(lastBill.billNumber.split('-')[2])
      const nextNumber = (lastNumber + 1).toString().padStart(4, '0')
      billNumber = `BILL-${year}-${nextNumber}`
    }

    // Create bill with items and taxes
    const bill = await tenantDb.bill.create({
      data: {
        billNumber,
        supplierId: body.supplierId,
        storeId: body.storeId,
        billDate: body.billDate ? new Date(body.billDate) : new Date(),
        dueDate: body.dueDate ? new Date(body.dueDate) : null,
        reference: body.reference || null,
        subtotal: parseFloat(body.subtotal) || 0,
        taxAmount: parseFloat(body.taxAmount) || 0,
        total: parseFloat(body.total) || 0,
        balanceDue: parseFloat(body.total) || 0,
        paidAmount: 0,
        status: body.status || 'DRAFT',
        paymentStatus: 'UNPAID',
        notes: body.notes || null,
        items: {
          create: body.items.map((item: any) => ({
            productId: item.productId || null,
            description: item.description,
            quantity: parseFloat(item.quantity) || 0,
            unitPrice: parseFloat(item.unitPrice) || 0,
            subtotal: parseFloat(item.subtotal) || 0,
            taxAmount: parseFloat(item.taxAmount) || 0,
            total: parseFloat(item.total) || 0,
            taxes: {
              create: (item.taxes || []).map((tax: any) => ({
                taxId: tax.taxId,
                taxName: tax.taxName,
                taxRate: parseFloat(tax.taxRate) || 0,
                taxType: tax.taxType || 'EXCLUDE',
                taxAmount: parseFloat(tax.taxAmount) || 0,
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

    // Transform to match UI expectations
    const transformedBill = {
      ...bill,
      amountPaid: bill.paidAmount,
      amountDue: bill.balanceDue,
    }

    return NextResponse.json({ bill: transformedBill }, { status: 201 })

  } catch (error) {
    console.error("Error creating bill:", error)
    return NextResponse.json(
      { error: "Failed to create bill" },
      { status: 500 }
    )
  }
}
