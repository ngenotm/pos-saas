import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// POST - Add payment to order
export async function POST(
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

    const body = await req.json()
    const {
      tenantId,
      amount,
      paymentMethodId,
      paymentStatus: inputPaymentStatus = 'COMPLETED',
      transactionId,
      reference,
      notes,
      isRefund = false, // New: support refunds
    } = body

    if (!tenantId) {
      return NextResponse.json(
        { error: "Tenant ID is required" },
        { status: 400 }
      )
    }

    if (!amount || parseFloat(amount) <= 0) {
      return NextResponse.json(
        { error: "Valid payment amount is required" },
        { status: 400 }
      )
    }

    if (!paymentMethodId) {
      return NextResponse.json(
        { error: "Payment method ID is required" },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check if order exists
    const order = await tenantDb.order.findUnique({
      where: { id: (await params).id },
      include: {
        payments: true,
      },
    })

    if (!order) {
      return NextResponse.json(
        { error: "Order not found" },
        { status: 404 }
      )
    }

    // Calculate total paid
    const totalPaid = order.payments.reduce(
      (sum, payment) => sum + parseFloat(payment.amount.toString()),
      0
    )

    const orderTotal = parseFloat(order.total.toString())
    const newPaymentAmount = parseFloat(amount)

    // For refunds, make amount negative
    const finalAmount = isRefund ? -Math.abs(newPaymentAmount) : newPaymentAmount

    // Calculate remaining balance
    const remainingBalance = orderTotal - totalPaid

    console.log('Payment validation:', {
      orderTotal,
      totalPaid,
      remainingBalance,
      newPaymentAmount,
      isRefund,
    })

    // Check if non-refund payment exceeds remaining balance (with 0.01 tolerance for floating point)
    // Allow overpayment if remaining balance is very close to zero (already paid)
    if (!isRefund && remainingBalance > 0.01 && newPaymentAmount > remainingBalance + 0.01) {
      return NextResponse.json(
        { 
          error: `Payment amount exceeds remaining balance of $${remainingBalance.toFixed(2)}`,
          remainingBalance,
          totalPaid,
          orderTotal,
        },
        { status: 400 }
      )
    }

    // Create payment
    const payment = await tenantDb.payment.create({
      data: {
        orderId: (await params).id,
        amount: finalAmount,
        paymentMethodId,
        paymentStatus: 'COMPLETED', // Each payment transaction is COMPLETED when made
        transactionId,
        reference,
        notes,
      },
    })

    // Calculate new total paid (including this payment)
    const newTotalPaid = totalPaid + parseFloat(finalAmount.toString())
    
    // Auto-calculate order payment status (with 0.01 tolerance for floating point)
    let newOrderPaymentStatus: 'PENDING' | 'COMPLETED' | 'FAILED' | 'REFUNDED' = 'PENDING'
    
    if (newTotalPaid <= 0) {
      // All refunded or negative balance
      newOrderPaymentStatus = 'REFUNDED'
    } else if (newTotalPaid >= orderTotal - 0.01) {
      // Fully paid (with small tolerance for floating point precision)
      newOrderPaymentStatus = 'COMPLETED'
    } else {
      // Partially paid
      newOrderPaymentStatus = 'PENDING'
    }

    // Update order payment status
    await tenantDb.order.update({
      where: { id: (await params).id },
      data: {
        paymentStatus: newOrderPaymentStatus,
        updatedAt: new Date(),
      },
    })

    // Return updated order
    const updatedOrder = await tenantDb.order.findUnique({
      where: { id: (await params).id },
      include: {
        customer: true,
        items: {
          include: {
            product: true,
          },
        },
        payments: {
          orderBy: {
            createdAt: 'desc',
          },
        },
      },
    })

    return NextResponse.json({
      payment,
      order: updatedOrder,
      totalPaid: newTotalPaid,
      balance: orderTotal - newTotalPaid,
      isRefund,
    }, { status: 201 })
  } catch (error: any) {
    console.error("Error creating payment:", error)
    return NextResponse.json(
      { error: error.message || "Failed to create payment" },
      { status: 500 }
    )
  }
}
