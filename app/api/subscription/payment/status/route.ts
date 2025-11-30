import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { coreApi } from "@/lib/midtrans"
import { mainPrisma } from "@/lib/prisma-main"

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const orderId = searchParams.get("orderId")

    if (!orderId) {
      return NextResponse.json(
        { error: "Order ID is required" },
        { status: 400 }
      )
    }

    // Get payment record to verify ownership
    const payment = await mainPrisma.payment.findUnique({
      where: { orderId },
      include: {
        tenant: true,
      },
    })

    if (!payment) {
      return NextResponse.json({ error: "Payment not found" }, { status: 404 })
    }

    // Verify user owns this payment
    if (payment.tenant.ownerId !== session.user.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }

    // Check transaction status from Midtrans API (real-time)
    console.log("Checking Midtrans status for order:", orderId)
    const status = await coreApi.transaction.status(orderId)

    console.log("Midtrans status:", status.transaction_status, status.fraud_status)

    return NextResponse.json({
      orderId: status.order_id,
      transactionStatus: status.transaction_status,
      fraudStatus: status.fraud_status,
      paymentType: status.payment_type,
      grossAmount: status.gross_amount,
      transactionTime: status.transaction_time,
      currency: status.currency,
    })
  } catch (error: any) {
    console.error("Error checking payment status:", error)
    
    // Handle Midtrans API errors
    if (error.httpStatusCode === 404) {
      return NextResponse.json(
        { error: "Transaction not found in Midtrans" },
        { status: 404 }
      )
    }

    return NextResponse.json(
      { error: "Failed to check payment status", details: error.message },
      { status: 500 }
    )
  }
}
