/**
 * POST /api/pos/v1/orders - Create a new order
 * GET /api/pos/v1/orders - List orders
 * 
 * Requires: X-API-Key, X-Device-ID, X-Employee-Token headers
 */

import { NextRequest, NextResponse } from 'next/server'
import { withEmployeeAuth, PosContext } from '@/lib/pos-middleware'
import { getTenantClientForPOS } from '@/lib/tenant-context'

async function createOrderHandler(request: NextRequest, context: PosContext) {
  try {
    const body = await request.json()
    
    // Validate required fields
    const {
      localId, // Required for offline sync tracking
      customerId,
      orderType = 'WALK_IN',
      items,
      subtotal,
      tax,
      discount = 0,
      tip = 0,
      total,
      payments,
      tableNumber,
      guestCount,
      deliveryAddress,
      deliveryFee = 0,
      notes,
      appliedCouponCode,
      appliedGiftCardNumber,
    } = body

    // Validation
    if (!localId) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'LOCAL_ID_REQUIRED',
            message: 'localId is required for offline sync tracking',
            timestamp: new Date().toISOString(),
          },
        },
        { status: 400 }
      )
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'ITEMS_REQUIRED',
            message: 'Order must have at least one item',
            timestamp: new Date().toISOString(),
          },
        },
        { status: 400 }
      )
    }

    if (!payments || !Array.isArray(payments) || payments.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'PAYMENTS_REQUIRED',
            message: 'Order must have at least one payment',
            timestamp: new Date().toISOString(),
          },
        },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClientForPOS(context.tenantId)
    const storeId = context.device.storeId
    const employeeId = context.session!.employeeId

    // Check for duplicate localId (offline sync conflict detection)
    const existingOrder = await tenantDb.order.findFirst({
      where: {
        storeId,
        // Note: You may want to add a localId field to Order model for proper offline tracking
        orderNumber: localId, // Temporarily using orderNumber
      },
    })

    if (existingOrder) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'DUPLICATE_ORDER',
            message: 'Order with this localId already exists',
            existingOrderId: existingOrder.id,
            timestamp: new Date().toISOString(),
          },
        },
        { status: 409 }
      )
    }

    // Generate order number
    const orderCount = await tenantDb.order.count({
      where: { storeId },
    })
    const orderNumber = `ORD-${storeId.substring(0, 6)}-${String(orderCount + 1).padStart(6, '0')}`

    // Calculate payment status
    const totalPayments = payments.reduce((sum: number, p: any) => sum + parseFloat(p.amount), 0)
    const paymentStatus = totalPayments >= parseFloat(total) ? 'COMPLETED' : 'PENDING'

    // Start transaction
    const result = await tenantDb.$transaction(async (tx) => {
      // Create order
      const order = await tx.order.create({
        data: {
          storeId,
          customerId: customerId || null,
          employeeId,
          posDeviceId: context.device.id,
          orderNumber,
          orderType,
          tableNumber,
          guestCount,
          deliveryAddress,
          deliveryFee: deliveryFee ? parseFloat(deliveryFee.toString()) : 0,
          subtotal: parseFloat(subtotal.toString()),
          tax: parseFloat(tax.toString()),
          discount: parseFloat(discount.toString()),
          tip: parseFloat(tip.toString()),
          total: parseFloat(total.toString()),
          status: 'COMPLETED',
          paymentStatus,
          fulfillmentStatus: 'COMPLETED',
          appliedCouponCode,
          appliedGiftCardNumber,
          notes,
          createdBy: employeeId,
        },
      })

      // Create order items
      const orderItems = await Promise.all(
        items.map(async (item: any) => {
          // Validate product exists
          const product = await tx.product.findUnique({
            where: { id: item.productId },
          })

          if (!product) {
            throw new Error(`Product not found: ${item.productId}`)
          }

          // Create order item
          const orderItem = await tx.orderItem.create({
            data: {
              orderId: order.id,
              productId: item.productId,
              variantCombinationId: item.variantCombinationId || null,
              quantity: parseInt(item.quantity.toString()),
              unitType: item.unitType || 'piece',
              price: parseFloat(item.price.toString()),
              tax: parseFloat((item.tax || 0).toString()),
              discount: parseFloat((item.discount || 0).toString()),
              subtotal: parseFloat(item.subtotal.toString()),
              modifiers: item.modifiers ? JSON.stringify(item.modifiers) : null,
              specialInstructions: item.specialInstructions || null,
              batchNumber: item.batchNumber || null,
              serialNumber: item.serialNumber || null,
              notes: item.notes || null,
            },
          })

          // Update inventory
          if (product.trackInventory) {
            // For variant combinations
            if (item.variantCombinationId) {
              await tx.productVariantCombination.update({
                where: { id: item.variantCombinationId },
                data: {
                  stock: {
                    decrement: parseInt(item.quantity.toString()),
                  },
                },
              })
            } else {
              // For regular products
              const inventory = await tx.inventory.findFirst({
                where: {
                  storeId,
                  productId: item.productId,
                },
              })

              if (inventory) {
                await tx.inventory.update({
                  where: { id: inventory.id },
                  data: {
                    quantity: {
                      decrement: parseInt(item.quantity.toString()),
                    },
                  },
                })
              }
            }

            // Create inventory transaction
            await tx.inventoryTransaction.create({
              data: {
                productId: item.productId,
                variantCombinationId: item.variantCombinationId || null,
                salesOrderItemId: null, // Link to orderItem if you have this field
                storeId,
                type: 'OUT',
                quantity: parseInt(item.quantity.toString()),
                previousStock: 0, // TODO: Get actual previous stock
                newStock: 0, // TODO: Get actual new stock
                reason: `Sale - Order ${orderNumber}`,
                userId: employeeId,
              },
            })
          }

          return orderItem
        })
      )

      // Create payments
      const orderPayments = await Promise.all(
        payments.map(async (payment: any) => {
          return await tx.payment.create({
            data: {
              orderId: order.id,
              amount: parseFloat(payment.amount.toString()),
              paymentMethodId: payment.paymentMethodId,
              paymentStatus: payment.status || 'COMPLETED',
              transactionId: payment.transactionId || null,
              reference: payment.reference || null,
              notes: payment.notes || null,
            },
          })
        })
      )

      return {
        order,
        items: orderItems,
        payments: orderPayments,
      }
    })

    // Fetch complete order with relations
    const completeOrder = await tenantDb.order.findUnique({
      where: { id: result.order.id },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
                image: true,
              },
            },
            variantCombination: {
              select: {
                id: true,
                sku: true,
                barcode: true,
              },
            },
          },
        },
        payments: {
          include: {
            paymentMethod: {
              select: {
                id: true,
                name: true,
                type: true,
              },
            },
          },
        },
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
          },
        },
      },
    })

    return NextResponse.json({
      success: true,
      order: {
        id: completeOrder!.id,
        localId, // Echo back for offline sync
        orderNumber: completeOrder!.orderNumber,
        orderType: completeOrder!.orderType,
        status: completeOrder!.status,
        paymentStatus: completeOrder!.paymentStatus,
        fulfillmentStatus: completeOrder!.fulfillmentStatus,
        customer: completeOrder!.customer,
        employee: completeOrder!.employee,
        tableNumber: completeOrder!.tableNumber,
        guestCount: completeOrder!.guestCount,
        deliveryAddress: completeOrder!.deliveryAddress,
        deliveryFee: completeOrder!.deliveryFee?.toNumber() || 0,
        items: completeOrder!.items.map((item: any) => ({
          id: item.id,
          product: item.product,
          variantCombination: item.variantCombination,
          quantity: item.quantity,
          unitType: item.unitType,
          price: item.price.toNumber(),
          tax: item.tax.toNumber(),
          discount: item.discount.toNumber(),
          subtotal: item.subtotal.toNumber(),
          modifiers: item.modifiers ? JSON.parse(item.modifiers) : null,
          specialInstructions: item.specialInstructions,
          notes: item.notes,
        })),
        payments: completeOrder!.payments.map((payment: any) => ({
          id: payment.id,
          amount: payment.amount.toNumber(),
          paymentMethod: payment.paymentMethod,
          paymentStatus: payment.paymentStatus,
          transactionId: payment.transactionId,
          reference: payment.reference,
          createdAt: payment.createdAt.toISOString(),
        })),
        subtotal: completeOrder!.subtotal.toNumber(),
        tax: completeOrder!.tax.toNumber(),
        discount: completeOrder!.discount.toNumber(),
        tip: completeOrder!.tip.toNumber(),
        total: completeOrder!.total.toNumber(),
        notes: completeOrder!.notes,
        createdAt: completeOrder!.createdAt.toISOString(),
        updatedAt: completeOrder!.updatedAt.toISOString(),
      },
      serverTime: new Date().toISOString(),
    })
  } catch (error: any) {
    console.error('Create order error:', error)
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'ORDER_CREATION_FAILED',
          message: error.message || 'Failed to create order',
          timestamp: new Date().toISOString(),
        },
      },
      { status: 500 }
    )
  }
}

async function listOrdersHandler(request: NextRequest, context: PosContext) {
  try {
    const { searchParams } = new URL(request.url)
    
    // Parse query parameters
    const lastSync = searchParams.get('lastSync') // ISO 8601 timestamp
    const status = searchParams.get('status')
    const paymentStatus = searchParams.get('paymentStatus')
    const orderType = searchParams.get('orderType')
    const limit = Math.min(parseInt(searchParams.get('limit') || '50'), 200)
    const offset = parseInt(searchParams.get('offset') || '0')
    const includeItems = searchParams.get('includeItems') !== 'false' // Default true

    const tenantDb = await getTenantClientForPOS(context.tenantId)
    const storeId = context.device.storeId

    // Build where clause
    const where: any = {
      storeId,
    }

    // Incremental sync - only get orders updated after lastSync
    if (lastSync) {
      try {
        const lastSyncDate = new Date(lastSync)
        where.updatedAt = { gte: lastSyncDate }
      } catch (e) {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: 'INVALID_LAST_SYNC',
              message: 'lastSync must be a valid ISO 8601 timestamp',
              timestamp: new Date().toISOString(),
            },
          },
          { status: 400 }
        )
      }
    }

    // Filters
    if (status) {
      where.status = status
    }
    if (paymentStatus) {
      where.paymentStatus = paymentStatus
    }
    if (orderType) {
      where.orderType = orderType
    }

    // Get orders
    const [orders, totalCount] = await Promise.all([
      tenantDb.order.findMany({
        where,
        take: limit,
        skip: offset,
        orderBy: [{ createdAt: 'desc' }],
        include: {
          items: includeItems
            ? {
                include: {
                  product: {
                    select: {
                      id: true,
                      name: true,
                      sku: true,
                      image: true,
                    },
                  },
                  variantCombination: {
                    select: {
                      id: true,
                      sku: true,
                      barcode: true,
                    },
                  },
                },
              }
            : false,
          payments: {
            include: {
              paymentMethod: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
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
            },
          },
        },
      }),
      // Get total count
      lastSync ? undefined : tenantDb.order.count({ where }),
    ])

    // Transform orders
    const transformedOrders = orders.map((order: any) => ({
      id: order.id,
      orderNumber: order.orderNumber,
      orderType: order.orderType,
      status: order.status,
      paymentStatus: order.paymentStatus,
      fulfillmentStatus: order.fulfillmentStatus,
      customer: order.customer,
      employee: order.employee,
      tableNumber: order.tableNumber,
      guestCount: order.guestCount,
      deliveryAddress: order.deliveryAddress,
      deliveryFee: order.deliveryFee?.toNumber() || 0,
      items: includeItems
        ? order.items?.map((item: any) => ({
            id: item.id,
            product: item.product,
            variantCombination: item.variantCombination,
            quantity: item.quantity,
            unitType: item.unitType,
            price: item.price.toNumber(),
            tax: item.tax.toNumber(),
            discount: item.discount.toNumber(),
            subtotal: item.subtotal.toNumber(),
            modifiers: item.modifiers ? JSON.parse(item.modifiers) : null,
            specialInstructions: item.specialInstructions,
          }))
        : undefined,
      payments: order.payments?.map((payment: any) => ({
        id: payment.id,
        amount: payment.amount.toNumber(),
        paymentMethod: payment.paymentMethod,
        paymentStatus: payment.paymentStatus,
        createdAt: payment.createdAt.toISOString(),
      })),
      subtotal: order.subtotal.toNumber(),
      tax: order.tax.toNumber(),
      discount: order.discount.toNumber(),
      tip: order.tip.toNumber(),
      total: order.total.toNumber(),
      notes: order.notes,
      isSuspended: order.isSuspended,
      isRefund: order.isRefund,
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
    }))

    return NextResponse.json({
      success: true,
      orders: transformedOrders,
      pagination: {
        limit,
        offset,
        total: totalCount,
        hasMore: totalCount ? offset + limit < totalCount : false,
      },
      sync: {
        syncToken: `sync_orders_${storeId}_${Date.now()}`,
        lastSync: lastSync || null,
        serverTime: new Date().toISOString(),
        isIncremental: !!lastSync,
      },
    })
  } catch (error: any) {
    console.error('List orders error:', error)
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'ORDERS_FETCH_FAILED',
          message: error.message || 'Failed to fetch orders',
          timestamp: new Date().toISOString(),
        },
      },
      { status: 500 }
    )
  }
}

export const POST = withEmployeeAuth(createOrderHandler)
export const GET = withEmployeeAuth(listOrdersHandler)
