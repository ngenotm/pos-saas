import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// POST /api/tenant/invoices/[id]/send - Mark invoice as sent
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
    const { tenantId } = await request.json()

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
        customer: true,
      },
    })

    if (!invoice) {
      return NextResponse.json(
        { error: "Invoice not found" },
        { status: 404 }
      )
    }

    // Check if invoice can be sent
    if (invoice.status === "VOID") {
      return NextResponse.json(
        { error: "Cannot send voided invoice" },
        { status: 400 }
      )
    }

    if (!invoice.billToEmail && !invoice.customer?.email) {
      return NextResponse.json(
        { error: "No email address available for this invoice" },
        { status: 400 }
      )
    }

    // Update invoice status
    const updatedInvoice = await tenantDb.invoice.update({
      where: { id },
      data: {
        status: "SENT",
        sentAt: new Date(),
      },
      include: {
        customer: true,
        items: {
          include: {
            product: true,
          },
        },
      },
    })

    // TODO: Send email here
    // await sendInvoiceEmail(updatedInvoice)

    return NextResponse.json({
      success: true,
      invoice: updatedInvoice,
      message: `Invoice sent to ${invoice.billToEmail || invoice.customer?.email}`,
    })
  } catch (error) {
    console.error("Error sending invoice:", error)
    return NextResponse.json(
      { error: "Failed to send invoice" },
      { status: 500 }
    )
  }
}
