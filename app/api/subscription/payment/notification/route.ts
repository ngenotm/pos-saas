import { NextResponse } from "next/server"
import mainPrisma from "@/lib/prisma-main"
import { verifySignatureKey, mapTransactionStatus } from "@/lib/midtrans"

// POST - Handle Midtrans payment notification webhook
export async function POST(req: Request) {
  try {
    const body = await req.json()
    
    console.log('Midtrans notification received:', body)
    
    const {
      order_id,
      transaction_status,
      fraud_status,
      status_code,
      gross_amount,
      signature_key,
      payment_type,
      transaction_id,
      va_numbers,
    } = body

    // Verify signature
    const isValid = verifySignatureKey(
      order_id,
      status_code,
      gross_amount,
      signature_key
    )

    if (!isValid) {
      console.error('Invalid signature key for order:', order_id)
      return NextResponse.json(
        { error: "Invalid signature" },
        { status: 403 }
      )
    }

    // Get payment record
    const payment = await mainPrisma.payment.findUnique({
      where: { orderId: order_id },
      include: {
        tenant: {
          include: {
            subscriptions: {
              where: { status: 'ACTIVE' },
              orderBy: { createdAt: 'desc' },
              take: 1,
            },
          },
        },
      },
    })

    if (!payment) {
      console.error('Payment not found for order:', order_id)
      return NextResponse.json(
        { error: "Payment not found" },
        { status: 404 }
      )
    }

    // Map Midtrans status to our payment status
    const paymentStatus = mapTransactionStatus(transaction_status, fraud_status)
    
    // Extract VA number if available
    const vaNumber = va_numbers?.[0]?.va_number || null

    // Update payment record
    const updatedPayment = await mainPrisma.payment.update({
      where: { id: payment.id },
      data: {
        status: paymentStatus as any,
        transactionId: transaction_id,
        paymentType: payment_type,
        vaNumber: vaNumber,
        paidAt: paymentStatus === 'SUCCESS' ? new Date() : null,
        metadata: {
          ...payment.metadata as any,
          transactionStatus: transaction_status,
          fraudStatus: fraud_status,
          lastNotification: new Date().toISOString(),
        },
      },
    })

    // If payment is successful, activate or update subscription
    if (paymentStatus === 'SUCCESS') {
      const metadata = payment.metadata as any
      const plan = metadata?.plan || payment.tenant.plan
      const billingCycle = metadata?.billingCycle || 'MONTHLY'
      
      // Calculate billing dates
      const now = new Date()
      const startDate = new Date(now)
      let nextBillingDate = new Date(now)
      let endDate = new Date(now)
      
      if (billingCycle === 'MONTHLY') {
        nextBillingDate.setMonth(nextBillingDate.getMonth() + 1)
        endDate.setMonth(endDate.getMonth() + 1)
      } else if (billingCycle === 'YEARLY') {
        nextBillingDate.setFullYear(nextBillingDate.getFullYear() + 1)
        endDate.setFullYear(endDate.getFullYear() + 1)
      }

      // Create or update subscription
      await mainPrisma.$transaction(async (tx) => {
        const existingSubscription = payment.tenant.subscriptions[0]

        let subscriptionId: string

        if (existingSubscription) {
          // Update existing subscription
          await tx.subscription.update({
            where: { id: existingSubscription.id },
            data: {
              status: 'ACTIVE',
              plan: plan as any,
              amount: payment.amount,
              currency: payment.currency,
              billingCycle: billingCycle as any,
              startDate: startDate,
              endDate: endDate,
              nextBillingDate: nextBillingDate,
              updatedAt: now,
            },
          })
          subscriptionId = existingSubscription.id
        } else {
          // Create new subscription
          const newSubscription = await tx.subscription.create({
            data: {
              tenantId: payment.tenantId,
              plan: plan as any,
              status: 'ACTIVE',
              amount: payment.amount,
              currency: payment.currency,
              billingCycle: billingCycle as any,
              startDate: startDate,
              endDate: endDate,
              nextBillingDate: nextBillingDate,
            },
          })
          subscriptionId = newSubscription.id
        }

        // Always update tenant to ACTIVE status with correct plan and subscription ID
        await tx.tenant.update({
          where: { id: payment.tenantId },
          data: {
            status: 'ACTIVE',
            plan: plan as any,
            subscriptionId: subscriptionId,
            updatedAt: now,
          },
        })
      })

      console.log('Subscription activated successfully for order:', order_id)
      console.log('Plan:', plan, 'Billing:', billingCycle, 'Next billing:', nextBillingDate.toISOString())
    } else if (paymentStatus === 'FAILED' || paymentStatus === 'EXPIRED') {
      console.log('Payment failed or expired for order:', order_id)
    }

    return NextResponse.json({
      success: true,
      message: 'Notification processed',
      paymentStatus,
    })
  } catch (error: any) {
    console.error("Error processing payment notification:", error)
    return NextResponse.json(
      { error: error.message || "Failed to process notification" },
      { status: 500 }
    )
  }
}

// GET - Check payment status (for manual checking)
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const orderId = searchParams.get("orderId")

    if (!orderId) {
      return NextResponse.json(
        { error: "Missing orderId parameter" },
        { status: 400 }
      )
    }

    const payment = await mainPrisma.payment.findUnique({
      where: { orderId },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
            status: true,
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
        paidAt: payment.paidAt,
        createdAt: payment.createdAt,
        tenant: payment.tenant,
      },
    })
  } catch (error: any) {
    console.error("Error checking payment status:", error)
    return NextResponse.json(
      { error: error.message || "Failed to check payment status" },
      { status: 500 }
    )
  }
}
