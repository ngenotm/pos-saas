import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"
import { validateTenantSubscription } from "@/lib/subscription-validator"

// GET - List orders with pagination and search
export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    // Get query parameters
    const { searchParams } = new URL(req.url)
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "10")
    const search = searchParams.get("search") || ""
    const status = searchParams.get("status")?.trim() || ""
    const paymentStatus = searchParams.get("paymentStatus")?.trim() || ""
    const fulfillmentStatus = searchParams.get("fulfillmentStatus")?.trim() || ""
    const isRefundParam = searchParams.get("isRefund")?.trim() || ""
    const dateFrom = searchParams.get("dateFrom") || ""
    const dateTo = searchParams.get("dateTo") || ""
    
    // Get tenant from session or query
    const tenantId = searchParams.get("tenantId") || session.user.tenantId
    
    if (!tenantId) {
      return NextResponse.json(
        { error: "No tenant selected" },
        { status: 400 }
      )
    }

    // Get tenant database client
    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Build where clause
    const where: any = {}
    
    if (search && search.trim()) {
      where.OR = [
        { orderNumber: { contains: search, mode: 'insensitive' } },
        { customer: { 
          OR: [
            { firstName: { contains: search, mode: 'insensitive' } },
            { lastName: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
          ]
        } },
      ]
    }
    
    if (status) {
      where.status = status
    }
    
    if (paymentStatus) {
      where.paymentStatus = paymentStatus
    }

    if (fulfillmentStatus) {
      where.fulfillmentStatus = fulfillmentStatus
    }

    // Filter by refund status
    if (isRefundParam === "refund") {
      where.isRefund = true
    } else if (isRefundParam === "regular") {
      where.isRefund = false
    }

    // Date range filter
    if (dateFrom || dateTo) {
      where.createdAt = {}
      if (dateFrom) {
        where.createdAt.gte = new Date(dateFrom + "T00:00:00.000Z")
      }
      if (dateTo) {
        where.createdAt.lte = new Date(dateTo + "T23:59:59.999Z")
      }
    }

    // Get total count
    const total = await tenantDb.order.count({ where })

    // Get paginated orders
    const orders = await tenantDb.order.findMany({
      where,
      include: {
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
          },
        },
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            role: true,
          },
        },
        posDevice: {
          select: {
            id: true,
            deviceName: true,
            deviceCode: true,
            deviceType: true,
          },
        },
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
              },
            },
          },
        },
        payments: {
          include: {
            paymentMethod: true
          }
        },  
        _count: {
          select: {
            items: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      skip: (page - 1) * limit,
      take: limit,
    })

    return NextResponse.json({
      orders,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    })
  } catch (error: any) {
    console.error("Error fetching orders:", error)
    console.error("Error stack:", error.stack)
    console.error("Error details:", {
      message: error.message,
      code: error.code,
      meta: error.meta,
    })
    return NextResponse.json(
      { 
        error: error.message || "Failed to fetch orders",
        details: process.env.NODE_ENV === 'development' ? error.stack : undefined
      },
      { status: 500 }
    )
  }
}

// POST - Create new order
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
    const {
      tenantId,
      storeId,
      customerId,
      employeeId,
      posDeviceId,
      items,
      subtotal: providedSubtotal,
      tax: providedTax,
      discount: providedDiscount,
      tip: providedTip,
      total: providedTotal,
      paymentMethod,
      paymentAmount, // NEW: Optional payment amount (defaults to full total if not provided)
      paymentStatus,
      isRefund = false, // NEW: Flag for refund orders
      originalOrderId, // NEW: Original order ID for refunds
      notes,
    } = body

    if (!tenantId) {
      return NextResponse.json(
        { error: "Tenant ID is required" },
        { status: 400 }
      )
    }

    // **SUBSCRIPTION VALIDATION: Check if tenant can create orders**
    const subscriptionValidation = await validateTenantSubscription(tenantId)
    
    if (!subscriptionValidation.isValid) {
      return NextResponse.json(
        {
          error: "Subscription validation failed",
          reason: subscriptionValidation.reason,
          code: "SUBSCRIPTION_EXPIRED",
          details: {
            isTrialPeriod: subscriptionValidation.isTrialPeriod,
            hasSubscription: !!subscriptionValidation.subscription,
            tenantStatus: subscriptionValidation.tenant?.status,
          },
        },
        { status: 403 }
      )
    }

    // Log warning if subscription is expiring soon
    if (subscriptionValidation.daysRemaining && subscriptionValidation.daysRemaining <= 7) {
      console.warn(
        `⚠️ Tenant ${tenantId} subscription expires in ${subscriptionValidation.daysRemaining} days`
      )
    }

    if (!items || items.length === 0) {
      return NextResponse.json(
        { error: "Order must have at least one item" },
        { status: 400 }
      )
    }

    // Get tenant database client
    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Get the first store if storeId is not provided
    let finalStoreId = storeId
    if (!finalStoreId) {
      const firstStore = await tenantDb.store.findFirst()
      if (!firstStore) {
        return NextResponse.json(
          { error: "No store found. Please create a store first." },
          { status: 400 }
        )
      }
      finalStoreId = firstStore.id
    }

    // Generate order number
    const orderCount = await tenantDb.order.count()
    const orderNumber = `ORD-${Date.now()}-${String(orderCount + 1).padStart(5, '0')}`

    // Use provided totals or calculate from items
    let subtotal = providedSubtotal ?? 0
    let tax = providedTax ?? 0
    const discount = providedDiscount ?? 0
    const tip = providedTip ?? 0
    
    const orderItems = []

    for (const item of items) {
      // If variant combination is specified, fetch it for price and stock
      let product, price, stock
      
      if (item.variantCombinationId) {
        const variant = await tenantDb.productVariantCombination.findUnique({
          where: { id: item.variantCombinationId },
          include: {
            product: true,
          },
        })

        if (!variant) {
          return NextResponse.json(
            { error: `Variant ${item.variantCombinationId} not found` },
            { status: 404 }
          )
        }

        product = variant.product
        price = item.price ?? parseFloat(variant.price.toString())
        stock = variant.stock
      } else {
        product = await tenantDb.product.findUnique({
          where: { id: item.productId },
        })

        if (!product) {
          return NextResponse.json(
            { error: `Product ${item.productId} not found` },
            { status: 404 }
          )
        }

        price = item.price ?? parseFloat(product.price.toString())
        stock = product.stock
      }

      const quantity = parseInt(item.quantity)
      
      // Validate stock if tracking inventory (skip for refund orders with negative quantities)
      if (product.trackInventory && !isRefund && stock < quantity) {
        return NextResponse.json(
          { error: `Insufficient stock for ${product.name}. Available: ${stock}` },
          { status: 400 }
        )
      }

      const itemDiscount = item.discount ?? 0
      const itemTax = item.tax ?? 0
      const itemSubtotal = item.subtotal ?? ((price * quantity - itemDiscount) + itemTax)

      // If totals not provided, calculate them
      if (!providedSubtotal) {
        subtotal += (price * quantity - itemDiscount)
      }
      if (!providedTax) {
        tax += itemTax
      }

      orderItems.push({
        productId: item.productId,
        variantCombinationId: item.variantCombinationId || null,
        quantity,
        price,
        tax: itemTax,
        discount: itemDiscount,
        subtotal: itemSubtotal,
        notes: item.notes || null,
      })

      // Update stock if tracking inventory
      if (product.trackInventory) {
        if (item.variantCombinationId) {
          // Update variant combination stock
          if (isRefund) {
            await tenantDb.productVariantCombination.update({
              where: { id: item.variantCombinationId },
              data: { stock: { increment: Math.abs(quantity) } },
            })
          } else {
            await tenantDb.productVariantCombination.update({
              where: { id: item.variantCombinationId },
              data: { stock: { decrement: quantity } },
            })
          }
        } else {
          // Update product stock
          if (isRefund) {
            await tenantDb.product.update({
              where: { id: item.productId },
              data: { stock: { increment: Math.abs(quantity) } },
            })
          } else {
            await tenantDb.product.update({
              where: { id: item.productId },
              data: { stock: { decrement: quantity } },
            })
          }
        }
      }
    }

    const total = providedTotal ?? (subtotal + tax - discount + tip)

    // Calculate initial payment status based on payment amount
    const initialPaymentAmount = paymentAmount ? parseFloat(paymentAmount) : (paymentMethod ? total : 0)
    let initialOrderPaymentStatus: 'PENDING' | 'COMPLETED' | 'FAILED' | 'REFUNDED' = 'PENDING'
    
    if (initialPaymentAmount >= total - 0.01) {
      initialOrderPaymentStatus = 'COMPLETED' // Order fully paid
    } else if (initialPaymentAmount > 0) {
      initialOrderPaymentStatus = 'PENDING' // Order partially paid
    } else {
      initialOrderPaymentStatus = 'PENDING' // No payment yet
    }

    // Create order with items and payment
    const order = await tenantDb.order.create({
      data: {
        storeId: finalStoreId,
        customerId: customerId || null,
        employeeId: employeeId || null,
        posDeviceId: posDeviceId || null,
        orderNumber,
        subtotal,
        tax,
        discount,
        tip,
        total,
        status: 'PENDING',
        paymentStatus: paymentStatus || initialOrderPaymentStatus, // Use calculated status
        fulfillmentStatus: 'PENDING',
        isRefund, // NEW: Mark as refund order
        originalOrderId: originalOrderId || null, // NEW: Link to original order
        notes,
        createdBy: session.user.id,
        items: {
          create: orderItems,
        },
        // Create initial payment record if payment info provided
        // paymentAmount can be partial (for split payments) or full amount
        ...(paymentMethod && {
          payments: {
            create: {
              amount: paymentAmount ? parseFloat(paymentAmount) : total, // Use provided amount or full total
              paymentMethodId: paymentMethod,
              paymentStatus: 'COMPLETED', // Each payment is COMPLETED when transaction succeeds
            }
          }
        }),
      },
      include: {
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
          },
        },
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
              },
            },
          },
        },
        payments: true,
      },
    })

    // If this is a refund order, update refundedQty on original order items
    if (isRefund && originalOrderId) {
      for (const item of items) {
        // Find matching item in original order and update refundedQty
        const originalItem: any = await tenantDb.orderItem.findFirst({
          where: {
            orderId: originalOrderId,
            productId: item.productId,
          },
        })

        if (originalItem) {
          const currentRefundedQty = originalItem.refundedQty || 0
          const refundQty = Math.abs(item.quantity) // Use absolute value since refund qty is negative
          
          await tenantDb.$executeRaw`
            UPDATE order_items 
            SET "refundedQty" = ${currentRefundedQty + refundQty}
            WHERE id = ${originalItem.id}
          `
        }
      }
    }

    // Return order with subscription warning if needed
    return NextResponse.json({
      ...order,
      subscriptionWarning: subscriptionValidation.daysRemaining && subscriptionValidation.daysRemaining <= 7
        ? `${subscriptionValidation.isTrialPeriod ? 'Trial' : 'Subscription'} expires in ${subscriptionValidation.daysRemaining} days`
        : null,
      isGracePeriod: subscriptionValidation.gracePeriodDays !== undefined,
    }, { status: 201 })
  } catch (error: any) {
    console.error("Error creating order:", error)
    return NextResponse.json(
      { error: error.message || "Failed to create order" },
      { status: 500 }
    )
  }
}
