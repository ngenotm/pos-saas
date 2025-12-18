import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET /api/tenant/invoices/[id] - Get single invoice
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const { id } = await params
    const { searchParams } = new URL(request.url)
    const tenantId = searchParams.get("tenantId")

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

    const invoice = await tenantDb.invoice.findUnique({
      where: { id },
      include: {
        customer: true,
        order: {
          include: {
            employee: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
            items: {
              include: {
                product: true,
              },
            },
          },
        },
        items: {
          include: {
            product: true,
            variantCombination: {
              include: {
                options: {
                  include: {
                    option: true,
                  },
                },
              },
            },
          },
          orderBy: {
            lineNumber: "asc",
          },
        },
        payments: {
          include: {
            paymentMethodRef: true,
          },
          orderBy: {
            paymentDate: "desc",
          },
        },
      },
    })

    if (!invoice) {
      return NextResponse.json(
        { error: "Invoice not found" },
        { status: 404 }
      )
    }

    return NextResponse.json(invoice)
  } catch (error) {
    console.error("Error fetching invoice:", error)
    return NextResponse.json(
      { error: "Failed to fetch invoice" },
      { status: 500 }
    )
  }
}

// PUT /api/tenant/invoices/[id] - Update invoice
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const { id } = await params
    const body = await request.json()
    const { tenantId, items, ...invoiceData } = body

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

    // Check if invoice exists
    const existingInvoice = await tenantDb.invoice.findUnique({
      where: { id },
      include: {
        items: true,
      }
    })

    if (!existingInvoice) {
      return NextResponse.json(
        { error: "Invoice not found" },
        { status: 404 }
      )
    }

    // Check if invoice can be edited
    if (existingInvoice.status === "VOID") {
      return NextResponse.json(
        { error: "Cannot edit a voided invoice" },
        { status: 400 }
      )
    }

    if (existingInvoice.paymentStatus === "PAID") {
      return NextResponse.json(
        { error: "Cannot edit a paid invoice" },
        { status: 400 }
      )
    }

    // Prepare invoice data
    const invoiceDataToUpdate = {
      customerId: invoiceData.customerId || null,
      orderId: invoiceData.orderId || null,
      storeId: invoiceData.storeId,
      invoiceDate: invoiceData.invoiceDate ? new Date(invoiceData.invoiceDate) : undefined,
      dueDate: invoiceData.dueDate ? new Date(invoiceData.dueDate) : null,
      billTo: invoiceData.billTo || null,
      billToEmail: invoiceData.billToEmail || null,
      billToPhone: invoiceData.billToPhone || null,
      billToAddress: invoiceData.billToAddress || null,
      billToCity: invoiceData.billToCity || null,
      billToState: invoiceData.billToState || null,
      billToZipCode: invoiceData.billToPostalCode || null,
      billToCountry: invoiceData.billToCountry || null,
      subtotal: Number(invoiceData.subtotal),
      taxAmount: Number(invoiceData.taxAmount || 0),
      discountAmount: Number(invoiceData.discountAmount || 0),
      total: Number(invoiceData.total),
      amountDue: Number(invoiceData.amountDue),
      status: invoiceData.status || existingInvoice.status,
      notes: invoiceData.notes || null,
      terms: invoiceData.terms || null,
      updatedAt: new Date(),
    }

    // Update invoice with items
    const invoice = await tenantDb.invoice.update({
      where: { id },
      data: {
        ...invoiceDataToUpdate,
        // Delete all existing items and create new ones
        items: {
          deleteMany: {},
          create: items?.map((item: any, index: number) => ({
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
          })) || [],
        },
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

    return NextResponse.json(invoice)
  } catch (error) {
    console.error("Error updating invoice:", error)
    return NextResponse.json(
      { error: "Failed to update invoice" },
      { status: 500 }
    )
  }
}

// DELETE /api/tenant/invoices/[id] - Delete invoice
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const { id } = await params
    const { searchParams } = new URL(request.url)
    const tenantId = searchParams.get("tenantId")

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

    // Check if invoice exists
    const existingInvoice = await tenantDb.invoice.findUnique({
      where: { id },
    })

    if (!existingInvoice) {
      return NextResponse.json(
        { error: "Invoice not found" },
        { status: 404 }
      )
    }

    // Don't allow deletion of paid invoices
    if (existingInvoice.paymentStatus === "PAID") {
      return NextResponse.json(
        { error: "Cannot delete paid invoices. Void them instead." },
        { status: 400 }
      )
    }

    // Delete invoice (cascade will delete items and payments)
    await tenantDb.invoice.delete({
      where: { id },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting invoice:", error)
    return NextResponse.json(
      { error: "Failed to delete invoice" },
      { status: 500 }
    )
  }
}
