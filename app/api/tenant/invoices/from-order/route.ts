import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"
import { generateInvoiceNumber } from "@/lib/invoice-number"

// POST /api/tenant/invoices/from-order - Create invoice from order
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const { tenantId, orderId, dueDate, terms, notes } = await request.json()

    if (!tenantId) {
      return NextResponse.json(
        { error: "Tenant ID is required" },
        { status: 400 }
      )
    }

    if (!orderId) {
      return NextResponse.json(
        { error: "Order ID is required" },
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

    // Get order with all details
    const order = await tenantDb.order.findUnique({
      where: { id: orderId },
      include: {
        customer: true,
        items: {
          include: {
            product: true,
            variantCombination: true,
          },
        },
        payments: {
          include: {
            paymentMethod: true,
          },
        },
      },
    })

    if (!order) {
      return NextResponse.json(
        { error: "Order not found" },
        { status: 404 }
      )
    }

    // Check if invoice already exists for this order
    const existingInvoice = await tenantDb.invoice.findFirst({
      where: { orderId: order.id },
    })

    if (existingInvoice) {
      return NextResponse.json(
        { error: "Invoice already exists for this order", invoiceId: existingInvoice.id },
        { status: 400 }
      )
    }

    // Generate invoice number
    const invoiceNumber = await generateInvoiceNumber(tenantDb)

    // Create invoice from order
    const invoice = await tenantDb.invoice.create({
      data: {
        invoiceNumber,
        orderId: order.id,
        customerId: order.customerId,
        storeId: order.storeId,
        invoiceDate: new Date(),
        dueDate: dueDate ? new Date(dueDate) : null,
        
        // Copy customer info
        billTo: order.customer ? `${order.customer.firstName} ${order.customer.lastName}` : "Walk-in Customer",
        billToEmail: order.customer?.email,
        billToPhone: order.customer?.phone,
        billToAddress: order.customer?.address,
        billToCity: order.customer?.city,
        billToState: order.customer?.state,
        billToZipCode: order.customer?.zipCode,
        billToCountry: order.customer?.country,
        
        // Amounts from order
        subtotal: order.subtotal,
        taxAmount: order.tax,
        discountAmount: order.discount,
        tipAmount: order.tip,
        total: order.total,
        amountPaid: 0,
        amountDue: order.total,
        
        // Status
        status: "DRAFT",
        paymentStatus: "UNPAID",
        
        // Additional info
        terms,
        notes: notes || order.notes,
        issuedBy: session.user.id,
        
        // Create invoice items from order items
        items: {
          create: order.items.map((item, index) => ({
            ...(item.productId ? { product: { connect: { id: item.productId } } } : {}),
            ...(item.variantCombinationId ? { variantCombination: { connect: { id: item.variantCombinationId } } } : {}),
            description: item.product.name,
            sku: item.product.sku,
            quantity: item.quantity,
            unitPrice: item.price,
            taxAmount: item.tax,
            discountAmount: item.discount,
            total: item.subtotal,
            lineNumber: index + 1,
            notes: item.notes,
          })),
        },
        
        // Create payments from order payments
        payments: order.payments.length > 0 ? {
          create: order.payments.map(payment => ({
            amount: payment.amount,
            paymentMethodId: payment.paymentMethodId,
            paymentMethod: payment.paymentMethod.name,
            paymentDate: payment.createdAt,
            transactionId: payment.transactionId,
            reference: payment.reference,
            notes: payment.notes,
            status: payment.paymentStatus,
            createdBy: session.user.id,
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
        payments: {
          include: {
            paymentMethodRef: true,
          },
        },
      },
    })

    // If there were payments, update invoice amounts
    if (order.payments.length > 0) {
      const totalPaid = order.payments.reduce((sum, p) => sum + parseFloat(p.amount.toString()), 0)
      const amountDue = parseFloat(order.total.toString()) - totalPaid
      const isFullyPaid = amountDue === 0

      await tenantDb.invoice.update({
        where: { id: invoice.id },
        data: {
          amountPaid: totalPaid,
          amountDue,
          paymentStatus: isFullyPaid ? "PAID" : totalPaid > 0 ? "PARTIALLY_PAID" : "UNPAID",
          status: isFullyPaid ? "PAID" : "DRAFT",
          paidAt: isFullyPaid ? new Date() : null,
        },
      })
    }

    return NextResponse.json(invoice, { status: 201 })
  } catch (error) {
    console.error("Error creating invoice from order:", error)
    return NextResponse.json(
      { error: "Failed to create invoice from order", details: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    )
  }
}
