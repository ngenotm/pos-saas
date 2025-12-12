import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import mainPrisma from "@/lib/prisma-main"

// GET - Get payment details by ID
export async function GET(
  req: Request,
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

    const paymentId = (await params).id

    // Get payment with tenant details
    const payment = await mainPrisma.payment.findUnique({
      where: { id: paymentId },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
            slug: true,
            owner: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
      },
    })

    if (!payment) {
      return NextResponse.json(
        { error: "Payment not found" },
        { status: 404 }
      )
    }

    // Verify user has access to this payment
    if (payment.tenant.owner.id !== session.user.id) {
      return NextResponse.json(
        { error: "Unauthorized: You don't have access to this payment" },
        { status: 403 }
      )
    }

    return NextResponse.json({
      success: true,
      payment: {
        id: payment.id,
        orderId: payment.orderId,
        amount: payment.amount,
        currency: payment.currency,
        status: payment.status,
        paymentMethod: payment.paymentMethod,
        paymentType: payment.paymentType,
        vaNumber: payment.vaNumber,
        transactionId: payment.transactionId,
        referenceNumber: payment.referenceNumber,
        metadata: payment.metadata,
        paidAt: payment.paidAt,
        expiredAt: payment.expiredAt,
        createdAt: payment.createdAt,
        updatedAt: payment.updatedAt,
      },
      tenant: {
        id: payment.tenant.id,
        name: payment.tenant.name,
        slug: payment.tenant.slug,
      },
      customer: {
        name: payment.tenant.owner.name,
        email: payment.tenant.owner.email,
      },
    })
  } catch (error: any) {
    console.error("Error fetching payment details:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch payment details" },
      { status: 500 }
    )
  }
}
