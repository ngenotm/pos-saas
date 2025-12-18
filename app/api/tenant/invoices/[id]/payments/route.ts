import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET /api/tenant/invoices/[id]/payments - Get invoice payments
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

    const payments = await tenantDb.invoicePayment.findMany({
      where: {
        invoiceId: id,
      },
      include: {
        paymentMethodRef: true,
      },
      orderBy: {
        paymentDate: "desc",
      },
    })

    return NextResponse.json(payments)
  } catch (error) {
    console.error("Error fetching payments:", error)
    return NextResponse.json(
      { error: "Failed to fetch payments" },
      { status: 500 }
    )
  }
}

// POST /api/tenant/invoices/[id]/payments - Record payment
export async function POST(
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
    const { tenantId, ...paymentData } = body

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

    // Get invoice
    const invoice = await tenantDb.invoice.findUnique({
      where: { id },
      include: {
        payments: true,
      },
    })

    if (!invoice) {
      return NextResponse.json(
        { error: "Invoice not found" },
        { status: 404 }
      )
    }

    // Validate payment amount
    const paymentAmount = parseFloat(paymentData.amount)
    if (isNaN(paymentAmount) || paymentAmount <= 0) {
      return NextResponse.json(
        { error: "Invalid payment amount" },
        { status: 400 }
      )
    }

    // Check if payment would exceed invoice total
    const totalPaid = invoice.payments.reduce((sum, p) => sum + parseFloat(p.amount.toString()), 0)
    const newTotalPaid = totalPaid + paymentAmount
    const invoiceTotal = parseFloat(invoice.total.toString())

    if (newTotalPaid > invoiceTotal) {
      return NextResponse.json(
        { error: `Payment amount exceeds remaining balance. Remaining: $${(invoiceTotal - totalPaid).toFixed(2)}` },
        { status: 400 }
      )
    }

    // Create payment
    const payment = await tenantDb.invoicePayment.create({
      data: {
        invoiceId: id,
        ...paymentData,
        createdBy: session.user.id,
      },
      include: {
        paymentMethodRef: true,
      },
    })

    // Update invoice amounts and status
    const amountPaid = newTotalPaid
    const amountDue = invoiceTotal - amountPaid
    const isFullyPaid = amountDue === 0

    await tenantDb.invoice.update({
      where: { id },
      data: {
        amountPaid,
        amountDue,
        paymentStatus: isFullyPaid ? "PAID" : amountPaid > 0 ? "PARTIALLY_PAID" : "UNPAID",
        status: isFullyPaid ? "PAID" : invoice.status,
        paidAt: isFullyPaid ? new Date() : null,
      },
    })

    // Find and update related appointment payment status
    // Invoices created from appointments have notes like "Invoice for appointment APT-2024-0001"
    if (invoice.notes && invoice.notes.includes("Invoice for appointment")) {
      const appointmentNumberMatch = invoice.notes.match(/appointment\s+([A-Z]+-\d+-\d+)/i)
      if (appointmentNumberMatch) {
        const appointmentNumber = appointmentNumberMatch[1]
        
        // Find the appointment
        const appointment = await tenantDb.appointment.findFirst({
          where: {
            appointmentNumber,
            storeId: invoice.storeId,
          },
        })

        if (appointment) {
          // Calculate appointment payment status based on invoice payment
          let appointmentPaymentStatus: "UNPAID" | "DEPOSIT_PAID" | "PAID" | "REFUNDED" = "UNPAID"
          
          if (isFullyPaid) {
            appointmentPaymentStatus = "PAID"
          } else if (amountPaid > 0) {
            appointmentPaymentStatus = "DEPOSIT_PAID"
          }

          // Update appointment payment status and total paid
          await tenantDb.appointment.update({
            where: { id: appointment.id },
            data: {
              paymentStatus: appointmentPaymentStatus,
              totalPaid: amountPaid,
            },
          })

          console.log(`[Payment Sync] Updated appointment ${appointmentNumber} payment status to ${appointmentPaymentStatus}`)
        }
      }
    }

    return NextResponse.json(payment, { status: 201 })
  } catch (error) {
    console.error("Error recording payment:", error)
    return NextResponse.json(
      { error: "Failed to record payment" },
      { status: 500 }
    )
  }
}

