import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"
import { generateInvoiceNumber } from "@/lib/invoice-number"

// GET /api/tenant/invoices - List invoices
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const tenantId = searchParams.get("tenantId")
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "10")
    const search = searchParams.get("search") || ""
    const status = searchParams.get("status") // Filter by status
    const paymentStatus = searchParams.get("paymentStatus") // Filter by payment status
    const customerId = searchParams.get("customerId") // Filter by customer
    const storeId = searchParams.get("storeId") // Filter by store

    if (!tenantId) {
      return NextResponse.json(
        { error: "Tenant ID is required" },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    if (!tenantDb) {
      return NextResponse.json(
        { error: "Unable to connect to tenant database" },
        { status: 500 }
      )
    }

    // Build where clause
    const where: any = {}

    if (search) {
      where.OR = [
        { invoiceNumber: { contains: search, mode: "insensitive" } },
        { billTo: { contains: search, mode: "insensitive" } },
        { billToEmail: { contains: search, mode: "insensitive" } },
        { notes: { contains: search, mode: "insensitive" } },
      ]
    }

    if (status) {
      where.status = status
    }

    if (paymentStatus) {
      where.paymentStatus = paymentStatus
    }

    if (customerId) {
      where.customerId = customerId
    }

    if (storeId) {
      where.storeId = storeId
    }

    // Get total count
    const total = await tenantDb.invoice.count({ where })

    // Get paginated invoices
    const invoices = await tenantDb.invoice.findMany({
      where,
      include: {
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
          },
        },
        order: {
          select: {
            id: true,
            orderNumber: true,
          },
        },
        store: {
          select: {
            id: true,
            name: true,
          },
        },
        _count: {
          select: {
            items: true,
            payments: true,
          },
        },
      },
      skip: (page - 1) * limit,
      take: limit,
      orderBy: {
        createdAt: "desc",
      },
    })

    return NextResponse.json({
      invoices,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    })
  } catch (error) {
    console.error("Error fetching invoices:", error)
    return NextResponse.json(
      { error: "Failed to fetch invoices" },
      { status: 500 }
    )
  }
}

// POST /api/tenant/invoices - Create invoice
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { tenantId, ...invoiceData } = body

    if (!tenantId) {
      return NextResponse.json(
        { error: "Tenant ID is required" },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    if (!tenantDb) {
      return NextResponse.json(
        { error: "Unable to connect to tenant database" },
        { status: 500 }
      )
    }

    console.log("Connected to tenant database successfully")

    // Generate invoice number if not provided
    if (!invoiceData.invoiceNumber) {
      invoiceData.invoiceNumber = await generateInvoiceNumber(tenantDb)
    }

    // Extract items from invoice data
    const { items, ...mainInvoiceData } = invoiceData

    // Debug logging
    console.log("Creating invoice with data:", JSON.stringify({
      subtotal: mainInvoiceData.subtotal,
      taxAmount: mainInvoiceData.taxAmount,
      discountAmount: mainInvoiceData.discountAmount,
      total: mainInvoiceData.total,
      amountDue: mainInvoiceData.amountDue,
      storeId: mainInvoiceData.storeId,
      customerId: mainInvoiceData.customerId,
      invoiceDate: mainInvoiceData.invoiceDate,
      itemCount: items?.length || 0,
    }, null, 2))

    // Ensure required numeric fields are present and properly typed
    // Only include fields that exist in the schema
    const invoiceDataToCreate = {
      invoiceNumber: mainInvoiceData.invoiceNumber,
      customerId: mainInvoiceData.customerId || null,
      orderId: mainInvoiceData.orderId || null,
      storeId: mainInvoiceData.storeId,
      // Dates
      invoiceDate: mainInvoiceData.invoiceDate ? new Date(mainInvoiceData.invoiceDate) : new Date(),
      dueDate: mainInvoiceData.dueDate ? new Date(mainInvoiceData.dueDate) : null,
      // Billing Address
      billTo: mainInvoiceData.billTo || null,
      billToEmail: mainInvoiceData.billToEmail || null,
      billToPhone: mainInvoiceData.billToPhone || null,
      billToAddress: mainInvoiceData.billToAddress || null,
      billToCity: mainInvoiceData.billToCity || null,
      billToState: mainInvoiceData.billToState || null,
      billToZipCode: mainInvoiceData.billToPostalCode || mainInvoiceData.billToZipCode || null,
      billToCountry: mainInvoiceData.billToCountry || null,
      // Business/From Address
      billFrom: mainInvoiceData.billFrom || null,
      billFromEmail: mainInvoiceData.billFromEmail || null,
      billFromPhone: mainInvoiceData.billFromPhone || null,
      billFromAddress: mainInvoiceData.billFromAddress || null,
      billFromCity: mainInvoiceData.billFromCity || null,
      billFromState: mainInvoiceData.billFromState || null,
      billFromZipCode: mainInvoiceData.billFromZipCode || null,
      billFromCountry: mainInvoiceData.billFromCountry || null,
      // Amounts (all required)
      subtotal: Number(mainInvoiceData.subtotal),
      taxAmount: Number(mainInvoiceData.taxAmount || 0),
      discountAmount: Number(mainInvoiceData.discountAmount || 0),
      shippingAmount: Number(mainInvoiceData.shippingAmount || 0),
      tipAmount: Number(mainInvoiceData.tipAmount || 0),
      total: Number(mainInvoiceData.total),
      amountPaid: Number(mainInvoiceData.amountPaid || 0),
      amountDue: Number(mainInvoiceData.amountDue),
      // Status
      status: mainInvoiceData.status || 'DRAFT',
      paymentStatus: mainInvoiceData.paymentStatus || 'UNPAID',
      // Additional Info
      notes: mainInvoiceData.notes || null,
      terms: mainInvoiceData.terms || null,
      footer: mainInvoiceData.footer || null,
      // Metadata
      issuedBy: mainInvoiceData.issuedBy || null,
    }

    console.log("Processed invoice data:", JSON.stringify({
      ...invoiceDataToCreate,
      invoiceDate: invoiceDataToCreate.invoiceDate.toISOString(),
      dueDate: invoiceDataToCreate.dueDate?.toISOString(),
    }, null, 2))

    console.log("Items data:", JSON.stringify(items?.map((item: any, index: number) => ({
      lineNumber: index + 1,
      productId: item.productId || null,
      variantCombinationId: item.variantId || null,
      description: item.productName || item.description || "",
      sku: item.sku || null,
      quantity: Number(item.quantity),
      unitPrice: Number(item.unitPrice),
      taxAmount: Number(item.taxAmount || 0),
      discountAmount: Number(item.discountAmount || 0),
      total: Number(item.total),
      notes: item.notes || null,
    })), null, 2))

    // Create invoice with items
    const invoice = await tenantDb.invoice.create({
      data: {
        ...invoiceDataToCreate,
        items: items ? {
          create: items.map((item: any, index: number) => ({
            lineNumber: index + 1,
            ...(item.productId ? { product: { connect: { id: item.productId } } } : {}),
            ...(item.variantId ? { variantCombination: { connect: { id: item.variantId } } } : {}),
            description: item.productName || item.description || "",
            sku: item.sku || null,
            quantity: Number(item.quantity),
            unitPrice: Number(item.unitPrice),
            taxAmount: Number(item.taxAmount || 0),
            discountAmount: Number(item.discountAmount || 0),
            total: Number(item.total),
            notes: item.notes || null,
          })),
        } : undefined,
      },
      include: {
        customer: true,
        order: true,
        items: {
          include: {
            product: true,
            variantCombination: true,
          },
          orderBy: {
            lineNumber: "asc",
          },
        },
        payments: true,
      },
    })

    return NextResponse.json({ invoice }, { status: 201 })
  } catch (error) {
    console.error("Error creating invoice:", error)
    return NextResponse.json(
      { error: "Failed to create invoice", details: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    )
  }
}
