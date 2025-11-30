import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import mainPrisma from "@/lib/prisma-main"
import { createSnapTransaction } from "@/lib/midtrans"

// POST - Create Midtrans payment transaction
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const body = await req.json()
    const { tenantId, plan, billingCycle, amount } = body

    if (!tenantId || !plan || !billingCycle || !amount) {
      return NextResponse.json(
        { error: "Missing required fields: tenantId, plan, billingCycle, amount" },
        { status: 400 }
      )
    }

    // Get tenant details
    const tenant = await mainPrisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    })

    if (!tenant) {
      return NextResponse.json(
        { error: "Tenant not found" },
        { status: 404 }
      )
    }

    // Verify user owns this tenant
    if (tenant.ownerId !== session.user.id) {
      return NextResponse.json(
        { error: "Unauthorized: You don't own this tenant" },
        { status: 403 }
      )
    }

    // Generate unique order ID
    const orderId = `SUB-${tenant.id}-${Date.now()}`
    
    // For IDR currency, amount must be an integer (no decimal places)
    const amountInteger = Math.round(parseFloat(amount))
    
    // Create pending payment record in database
    const payment = await mainPrisma.payment.create({
      data: {
        orderId,
        tenantId,
        amount: amountInteger,
        currency: 'IDR',
        status: 'PENDING',
        paymentMethod: 'MIDTRANS',
        metadata: {
          plan,
          billingCycle,
          userId: session.user.id,
        },
      },
    })

    // Create Midtrans Snap transaction
    const transaction = await createSnapTransaction({
      orderId,
      grossAmount: amountInteger,
      customerDetails: {
        first_name: tenant.owner.name || 'Customer',
        email: tenant.owner.email,
      },
      itemDetails: [
        {
          id: `subscription-${plan}`,
          name: `${plan} Subscription - ${billingCycle}`,
          price: amountInteger,
          quantity: 1,
        },
      ],
    })

    // Update payment with transaction token
    await mainPrisma.payment.update({
      where: { id: payment.id },
      data: {
        transactionId: transaction.token,
        metadata: {
          ...payment.metadata as any,
          snapToken: transaction.token,
          redirectUrl: transaction.redirect_url,
        },
      },
    })

    return NextResponse.json({
      success: true,
      token: transaction.token,
      redirectUrl: transaction.redirect_url,
      orderId,
    })
  } catch (error: any) {
    console.error("Error creating payment:", error)
    return NextResponse.json(
      { error: error.message || "Failed to create payment" },
      { status: 500 }
    )
  }
}
