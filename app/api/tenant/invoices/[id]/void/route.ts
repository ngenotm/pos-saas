import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// POST /api/tenant/invoices/[id]/void - Void invoice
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
    const { tenantId, voidReason } = await request.json()

    if (!tenantId) {
      return NextResponse.json(
        { error: "Tenant ID is required" },
        { status: 400 }
      )
    }

    if (!voidReason) {
      return NextResponse.json(
        { error: "Void reason is required" },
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
    })

    if (!invoice) {
      return NextResponse.json(
        { error: "Invoice not found" },
        { status: 404 }
      )
    }

    // Check if invoice can be voided
    if (invoice.status === "VOID") {
      return NextResponse.json(
        { error: "Invoice is already voided" },
        { status: 400 }
      )
    }

    if (invoice.paymentStatus === "PAID") {
      return NextResponse.json(
        { error: "Cannot void fully paid invoices. Create a refund instead." },
        { status: 400 }
      )
    }

    // Void invoice
    const voidedInvoice = await tenantDb.invoice.update({
      where: { id },
      data: {
        status: "VOID",
        paymentStatus: invoice.paymentStatus === "UNPAID" ? "UNPAID" : invoice.paymentStatus,
        voidedAt: new Date(),
        voidedBy: session.user.id,
        voidReason,
      },
    })

    return NextResponse.json({
      success: true,
      invoice: voidedInvoice,
      message: "Invoice voided successfully",
    })
  } catch (error) {
    console.error("Error voiding invoice:", error)
    return NextResponse.json(
      { error: "Failed to void invoice" },
      { status: 500 }
    )
  }
}
