import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"
import { generateInvoiceNumber } from "@/lib/invoice-number"

// POST /api/tenant/appointments/[id]/mark-done - Mark appointment as COMPLETED and create invoice
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const tenantId = searchParams.get("tenantId") || (session.user as any).tenantId

    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    const prisma = await getTenantClient(session.user.id, tenantId)
    const { id } = await params

    // Get appointment with all details
    const appointment = await prisma.appointment.findUnique({
      where: { id },
      include: {
        serviceItems: {
          include: {
            service: true,
          },
        },
        customer: true,
        store: true,
      },
    })

    if (!appointment) {
      return NextResponse.json(
        { error: "Appointment not found" },
        { status: 404 }
      )
    }

    // Check if appointment is already completed
    if (appointment.status === "COMPLETED") {
      return NextResponse.json(
        { error: "Appointment is already marked as done" },
        { status: 400 }
      )
    }

    // Check if appointment is cancelled or no-show
    if (appointment.status === "CANCELLED" || appointment.status === "NO_SHOW") {
      return NextResponse.json(
        { error: "Cannot mark cancelled or no-show appointments as done" },
        { status: 400 }
      )
    }

    // Check if appointment is checked out (ready for invoice)
    if (appointment.status !== "CHECKOUT") {
      return NextResponse.json(
        { error: "Appointment must be checked out before creating invoice" },
        { status: 400 }
      )
    }

    // Use transaction to update appointment and create invoice
    const result = await prisma.$transaction(async (tx) => {
      // 1. Calculate invoice totals first
      const subtotal = appointment.serviceItems.reduce(
        (sum, item) => sum + Number(item.totalPrice),
        0
      )
      const total = subtotal
      const amountPaid = Number(appointment.totalPaid) || 0
      const amountDue = total - amountPaid

      console.log('[Mark as Done] Payment calculation:')
      console.log('  - Subtotal:', subtotal)
      console.log('  - Total:', total)
      console.log('  - Amount Paid:', amountPaid)
      console.log('  - Amount Due:', amountDue)

      // 2. Determine payment status based on amounts
      let paymentStatus: "UNPAID" | "DEPOSIT_PAID" | "PAID" = "UNPAID"
      if (amountPaid >= total) {
        paymentStatus = "PAID"
      } else if (amountPaid > 0) {
        paymentStatus = "DEPOSIT_PAID"
      }

      console.log('[Mark as Done] Determined payment status:', paymentStatus)

      // 3. Update appointment status to COMPLETED and sync payment status
      const updatedAppointment = await tx.appointment.update({
        where: { id },
        data: {
          status: "COMPLETED",
          paymentStatus: paymentStatus,
        },
      })

      console.log('[Mark as Done] Appointment updated with status:', updatedAppointment.status, 'and payment status:', updatedAppointment.paymentStatus)

      // 4. Generate invoice number using the utility function
      const invoiceNumber = await generateInvoiceNumber(tx)
      console.log(`[Invoice Generation] Generated invoice number: ${invoiceNumber}`)

      // 5. Prepare invoice items from service items
      const invoiceItems = appointment.serviceItems.map((item, index) => ({
        lineNumber: index + 1,
        description: `${item.service.name}${item.service.category ? ` (${item.service.category})` : ""}`,
        sku: null,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        taxAmount: 0,
        discountAmount: 0,
        total: item.totalPrice,
        notes: null,
      }))

      // 6. Create invoice
      const invoice = await tx.invoice.create({
        data: {
          invoiceNumber,
          customerId: appointment.customerId,
          storeId: appointment.storeId,
          invoiceDate: new Date(),
          dueDate: null,
          // Billing info from customer
          billTo: appointment.customerName,
          billToEmail: appointment.customerEmail,
          billToPhone: appointment.customerPhone,
          billToAddress: null,
          billToCity: null,
          billToState: null,
          billToZipCode: null,
          billToCountry: null,
          // Business info (if available)
          billFrom: appointment.store.name,
          billFromEmail: null,
          billFromPhone: null,
          billFromAddress: null,
          billFromCity: null,
          billFromState: null,
          billFromZipCode: null,
          billFromCountry: null,
          // Amounts
          subtotal,
          taxAmount: 0,
          discountAmount: 0,
          shippingAmount: 0,
          tipAmount: 0,
          total,
          amountPaid,
          amountDue,
          // Status
          status: amountDue <= 0 ? "PAID" : "SENT",
          paymentStatus: amountDue <= 0 ? "PAID" : amountPaid > 0 ? "PARTIALLY_PAID" : "UNPAID",
          // Additional info
          notes: `Invoice for appointment ${appointment.appointmentNumber}`,
          terms: null,
          footer: "Thank you for your business!",
          issuedBy: session.user.id,
          // Create invoice items
          items: {
            create: invoiceItems,
          },
        },
        include: {
          customer: true,
          store: true,
          items: true,
        },
      })

      return {
        appointment: updatedAppointment,
        invoice,
      }
    })

    return NextResponse.json({
      success: true,
      message: "Appointment marked as done and invoice created",
      appointment: result.appointment,
      invoice: result.invoice,
    })
  } catch (error) {
    console.error("Error marking appointment as done:", error)
    console.error("Error details:", JSON.stringify(error, null, 2))
    return NextResponse.json(
      { 
        error: "Failed to mark appointment as done",
        details: error instanceof Error ? error.message : String(error)
      },
      { status: 500 }
    )
  }
}
