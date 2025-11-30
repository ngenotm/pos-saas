import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { mainPrisma } from "@/lib/prisma-main"
import { coreApi } from "@/lib/midtrans"

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { orderId } = await req.json()

    if (!orderId) {
      return NextResponse.json(
        { error: "Order ID is required" },
        { status: 400 }
      )
    }

    console.log("🔄 Attempting to activate subscription for order:", orderId)

    // Verify payment status from Midtrans API first
    let midtransStatus
    try {
      midtransStatus = await coreApi.transaction.status(orderId)
      console.log("Midtrans API status:", midtransStatus.transaction_status)
    } catch (error: any) {
      console.error("Failed to check Midtrans status:", error)
      return NextResponse.json(
        { error: "Failed to verify payment with Midtrans", details: error.message },
        { status: 500 }
      )
    }

    // Check if payment is actually successful
    if (
      midtransStatus.transaction_status !== "settlement" &&
      midtransStatus.transaction_status !== "capture"
    ) {
      return NextResponse.json(
        {
          error: "Payment not yet successful",
          transactionStatus: midtransStatus.transaction_status,
        },
        { status: 400 }
      )
    }

    // Get payment record
    const payment = await mainPrisma.payment.findUnique({
      where: { orderId },
      include: { tenant: true },
    })

    if (!payment) {
      return NextResponse.json({ error: "Payment not found" }, { status: 404 })
    }

    // Verify user owns this payment
    if (payment.tenant.ownerId !== session.user.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }

    // Check if already activated
    if (payment.status === "SUCCESS") {
      console.log("⚠️ Payment already activated, returning existing subscription")
      const existingSubscription = await mainPrisma.subscription.findFirst({
        where: { tenantId: payment.tenantId },
      })
      return NextResponse.json({
        message: "Subscription already activated",
        subscription: existingSubscription,
        alreadyActivated: true,
      })
    }

    // Activate subscription in a transaction
    const result = await mainPrisma.$transaction(async (tx) => {
      const now = new Date()

      // Update payment status
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: "SUCCESS",
          paymentType: midtransStatus.payment_type,
          paidAt: now,
          metadata: {
            ...(payment.metadata as any),
            transactionStatus: midtransStatus.transaction_status,
            fraudStatus: midtransStatus.fraud_status,
            activatedVia: "immediate_activation", // Track activation method
            activatedAt: now.toISOString(),
          },
        },
      })

      const metadata = payment.metadata as any
      const plan = metadata?.plan || payment.tenant.plan
      const billingCycle = metadata?.billingCycle || "MONTHLY"

      // Calculate billing dates
      const startDate = new Date(now)
      let endDate = new Date(now)
      let nextBillingDate = new Date(now)

      if (billingCycle === "MONTHLY") {
        endDate.setMonth(endDate.getMonth() + 1)
        nextBillingDate.setMonth(nextBillingDate.getMonth() + 1)
      } else if (billingCycle === "YEARLY") {
        endDate.setFullYear(endDate.getFullYear() + 1)
        nextBillingDate.setFullYear(nextBillingDate.getFullYear() + 1)
      }

      console.log("📅 Billing dates calculated:")
      console.log("  Start:", startDate.toISOString())
      console.log("  End:", endDate.toISOString())
      console.log("  Next billing:", nextBillingDate.toISOString())

      // Check if subscription exists
      const existingSubscription = await tx.subscription.findFirst({
        where: { tenantId: payment.tenantId },
      })

      let subscription
      if (existingSubscription) {
        // Update existing subscription
        subscription = await tx.subscription.update({
          where: { id: existingSubscription.id },
          data: {
            plan: plan as any,
            status: "ACTIVE",
            amount: payment.amount,
            currency: payment.currency,
            billingCycle: billingCycle as any,
            startDate,
            endDate,
            nextBillingDate,
          },
        })
        console.log("📝 Updated existing subscription:", existingSubscription.id)
      } else {
        // Create new subscription
        subscription = await tx.subscription.create({
          data: {
            tenantId: payment.tenantId,
            plan: plan as any,
            status: "ACTIVE",
            amount: payment.amount,
            currency: payment.currency,
            billingCycle: billingCycle as any,
            startDate,
            endDate,
            nextBillingDate,
          },
        })
        console.log("✨ Created new subscription:", subscription.id)
      }

      // Activate tenant
      await tx.tenant.update({
        where: { id: payment.tenantId },
        data: {
          status: "ACTIVE",
          plan: plan as any,
          subscriptionId: subscription.id,
          updatedAt: now,
        },
      })

      console.log("✅ Subscription activated immediately for order:", orderId)
      console.log("   Plan:", plan, "| Billing:", billingCycle)
      console.log("   Tenant ID:", payment.tenantId)

      return subscription
    })

    return NextResponse.json({
      success: true,
      message: "Subscription activated successfully",
      subscription: result,
      activationMethod: "immediate",
    })
  } catch (error: any) {
    console.error("❌ Error activating subscription:", error)
    return NextResponse.json(
      { error: "Failed to activate subscription", details: error.message },
      { status: 500 }
    )
  }
}
