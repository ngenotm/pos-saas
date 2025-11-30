import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import mainPrisma from "@/lib/prisma-main"

// GET - Get payment history for a tenant
export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get("tenantId") || session.user.tenantId

    if (!tenantId) {
      return NextResponse.json(
        { error: "No tenant selected" },
        { status: 400 }
      )
    }

    // Get tenant to verify access
    const tenant = await mainPrisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        name: true,
        ownerId: true,
      },
    })

    if (!tenant) {
      return NextResponse.json(
        { error: "Tenant not found" },
        { status: 404 }
      )
    }

    // Verify user has access to this tenant
    if (tenant.ownerId !== session.user.id) {
      return NextResponse.json(
        { error: "Unauthorized: You don't own this tenant" },
        { status: 403 }
      )
    }

    // Get payment history
    const payments = await mainPrisma.payment.findMany({
      where: {
        tenantId,
      },
      orderBy: {
        createdAt: 'desc',
      },
      select: {
        id: true,
        orderId: true,
        amount: true,
        currency: true,
        status: true,
        paymentMethod: true,
        paymentType: true,
        vaNumber: true,
        transactionId: true,
        metadata: true,
        paidAt: true,
        expiredAt: true,
        createdAt: true,
      },
    })

    return NextResponse.json({
      success: true,
      tenant: {
        id: tenant.id,
        name: tenant.name,
      },
      payments,
      total: payments.length,
    })
  } catch (error: any) {
    console.error("Error fetching payment history:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch payment history" },
      { status: 500 }
    )
  }
}
