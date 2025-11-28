import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import mainPrisma from "@/lib/prisma-main"

// GET - Get current subscription status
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

    // Get tenant with subscription
    const tenant = await mainPrisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        subscriptions: {
          where: {
            status: {
              in: ['ACTIVE', 'PAST_DUE'],
            },
          },
          orderBy: {
            createdAt: 'desc',
          },
          take: 1,
        },
      },
    })

    if (!tenant) {
      return NextResponse.json(
        { error: "Tenant not found" },
        { status: 404 }
      )
    }

    const subscription = tenant.subscriptions[0]
    
    // Check trial expiry
    const now = new Date()
    const isTrialMode = tenant.status === 'TRIAL'
    const trialEnded = tenant.trialEndsAt && tenant.trialEndsAt < now
    const daysUntilExpiry = tenant.trialEndsAt 
      ? Math.ceil((tenant.trialEndsAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      : 0

    return NextResponse.json({
      tenant: {
        id: tenant.id,
        name: tenant.name,
        status: tenant.status,
        plan: tenant.plan,
        trialEndsAt: tenant.trialEndsAt,
        isTrialMode,
        trialEnded,
        daysUntilExpiry,
      },
      subscription: subscription ? {
        id: subscription.id,
        status: subscription.status,
        plan: subscription.plan,
        amount: subscription.amount,
        currency: subscription.currency,
        billingCycle: subscription.billingCycle,
        startDate: subscription.startDate,
        endDate: subscription.endDate,
        nextBillingDate: subscription.nextBillingDate,
      } : null,
    })
  } catch (error) {
    console.error("Error fetching subscription:", error)
    return NextResponse.json(
      { error: "Failed to fetch subscription" },
      { status: 500 }
    )
  }
}

// POST - Activate paid subscription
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
    const { tenantId, paymentMethod, transactionId, amount } = body

    if (!tenantId || !paymentMethod || !amount) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      )
    }

    // Get tenant
    const tenant = await mainPrisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        subscriptions: {
          where: { status: 'ACTIVE' },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    })

    if (!tenant) {
      return NextResponse.json(
        { error: "Tenant not found" },
        { status: 404 }
      )
    }

    // Check if tenant is in trial mode (no active subscription yet)
    const isTrialMode = tenant.status === 'TRIAL'
    const existingSubscription = tenant.subscriptions[0]

    if (!isTrialMode && !existingSubscription) {
      return NextResponse.json(
        { error: "No subscription found to activate" },
        { status: 400 }
      )
    }

    // Calculate billing dates based on plan
    const now = new Date()
    const billingCycle = body.billingCycle || 'MONTHLY'
    let nextBillingDate = new Date(now)
    
    if (billingCycle === 'MONTHLY') {
      nextBillingDate.setMonth(nextBillingDate.getMonth() + 1)
    } else if (billingCycle === 'YEARLY') {
      nextBillingDate.setFullYear(nextBillingDate.getFullYear() + 1)
    }

    // Create or update subscription to ACTIVE
    const updatedSubscription = await mainPrisma.$transaction(async (tx) => {
      let subscription

      if (existingSubscription) {
        // Update existing subscription
        subscription = await tx.subscription.update({
          where: { id: existingSubscription.id },
          data: {
            status: 'ACTIVE',
            amount,
            startDate: now,
            nextBillingDate,
            updatedAt: now,
          },
        })
      } else {
        // Create new subscription (for trial tenants)
        subscription = await tx.subscription.create({
          data: {
            tenantId,
            plan: tenant.plan,
            status: 'ACTIVE',
            amount,
            currency: 'USD',
            billingCycle: billingCycle as any,
            startDate: now,
            nextBillingDate,
          },
        })
      }

      // Update tenant status to ACTIVE
      await tx.tenant.update({
        where: { id: tenantId },
        data: {
          status: 'ACTIVE',
          subscriptionId: subscription.id,
        },
      })

      // Log payment information (you can create a separate payments table later)
      console.log('Payment received:', {
        tenantId,
        subscriptionId: subscription.id,
        amount,
        paymentMethod,
        transactionId,
        paidAt: now,
      })

      return subscription
    })

    return NextResponse.json({
      success: true,
      message: "Subscription activated successfully",
      subscription: {
        id: updatedSubscription.id,
        status: updatedSubscription.status,
        plan: updatedSubscription.plan,
        amount: updatedSubscription.amount,
        nextBillingDate: updatedSubscription.nextBillingDate,
      },
    })
  } catch (error) {
    console.error("Error activating subscription:", error)
    return NextResponse.json(
      { error: "Failed to activate subscription" },
      { status: 500 }
    )
  }
}

// PUT - Update subscription (upgrade/downgrade)
export async function PUT(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const body = await req.json()
    const { tenantId, plan, billingCycle } = body

    if (!tenantId || !plan) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      )
    }

    // Get current subscription
    const tenant = await mainPrisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        subscriptions: {
          where: { status: 'ACTIVE' },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    })

    if (!tenant || !tenant.subscriptions[0]) {
      return NextResponse.json(
        { error: "No active subscription found" },
        { status: 404 }
      )
    }

    const currentSubscription = tenant.subscriptions[0]

    // Calculate new limits based on plan
    let maxUsers = 5
    let maxStores = 1
    let maxProducts = 100
    let amount = 0

    switch (plan) {
      case 'STARTER':
        maxUsers = 5
        maxStores = 1
        maxProducts = 100
        amount = billingCycle === 'YEARLY' ? 99 : 9.99
        break
      case 'PROFESSIONAL':
        maxUsers = 20
        maxStores = 5
        maxProducts = 1000
        amount = billingCycle === 'YEARLY' ? 299 : 29.99
        break
      case 'ENTERPRISE':
        maxUsers = 100
        maxStores = 999
        maxProducts = 999999
        amount = billingCycle === 'YEARLY' ? 999 : 99.99
        break
    }

    // Update tenant and subscription
    const result = await mainPrisma.$transaction(async (tx) => {
      const updatedTenant = await tx.tenant.update({
        where: { id: tenantId },
        data: {
          plan: plan as any,
          maxUsers,
          maxStores,
          maxProducts,
        },
      })

      const updatedSubscription = await tx.subscription.update({
        where: { id: currentSubscription.id },
        data: {
          plan: plan as any,
          amount,
          billingCycle: billingCycle || currentSubscription.billingCycle,
        },
      })

      return { tenant: updatedTenant, subscription: updatedSubscription }
    })

    return NextResponse.json({
      success: true,
      message: "Subscription updated successfully",
      tenant: {
        id: result.tenant.id,
        plan: result.tenant.plan,
        maxUsers: result.tenant.maxUsers,
        maxStores: result.tenant.maxStores,
        maxProducts: result.tenant.maxProducts,
      },
      subscription: {
        id: result.subscription.id,
        plan: result.subscription.plan,
        amount: result.subscription.amount,
        billingCycle: result.subscription.billingCycle,
      },
    })
  } catch (error) {
    console.error("Error updating subscription:", error)
    return NextResponse.json(
      { error: "Failed to update subscription" },
      { status: 500 }
    )
  }
}
