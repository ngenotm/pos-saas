import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET /api/tenant/invoices/[id]/pdf - Generate PDF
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

    // Get invoice with all details
    const invoice = await tenantDb.invoice.findUnique({
      where: { id },
      include: {
        customer: true,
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

    // TODO: Implement PDF generation using jsPDF or Puppeteer
    // For now, return invoice data as JSON
    // You can implement PDF generation in the frontend using jsPDF
    
    return NextResponse.json({
      message: "PDF generation endpoint - implement with jsPDF on frontend or Puppeteer on backend",
      invoice,
      suggestion: "Use window.print() or jsPDF in the frontend for now"
    })
  } catch (error) {
    console.error("Error generating PDF:", error)
    return NextResponse.json(
      { error: "Failed to generate PDF" },
      { status: 500 }
    )
  }
}
