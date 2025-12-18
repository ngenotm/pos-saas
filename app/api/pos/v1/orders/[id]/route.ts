/**
 * GET /api/pos/v1/orders/[id] - Get order details
 * 
 * Requires: X-API-Key, X-Device-ID, X-Employee-Token headers
 */

import { NextRequest, NextResponse } from 'next/server'
import { withEmployeeAuth, PosContext } from '@/lib/pos-middleware'
import { getTenantClientForPOS } from '@/lib/tenant-context'

async function handler(
  request: NextRequest,
  context: PosContext,
  routeParams?: { id: string }
) {
  try {
    const orderId = routeParams?.id
    
    if (!orderId) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'ORDER_ID_REQUIRED',
            message: 'Order ID is required',
            timestamp: new Date().toISOString(),
          },
        },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClientForPOS(context.tenantId)
    const storeId = context.device.storeId

    // Get order with full details
    const order = await tenantDb.order.findFirst({
      where: {
        id: orderId,
        storeId, // Ensure order belongs to this store
      },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                description: true,
                sku: true,
                barcode: true,
                image: true,
              },
            },
            variantCombination: {
              select: {
                id: true,
                sku: true,
                barcode: true,
                price: true,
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
            address: true,
            city: true,
            state: true,
            zipCode: true,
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
          },
        },
      },
    })

    if (!order) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'ORDER_NOT_FOUND',
            message: 'Order not found',
            timestamp: new Date().toISOString(),
          },
        },
        { status: 404 }
      )
    }

    // Transform order
    const transformedOrder = {
      id: order.id,
      orderNumber: order.orderNumber,
      orderType: order.orderType,
      status: order.status,
      paymentStatus: order.paymentStatus,
      fulfillmentStatus: order.fulfillmentStatus,
      customer: order.customer,
      employee: order.employee,
      posDevice: order.posDevice,
      tableNumber: order.tableNumber,
      guestCount: order.guestCount,
      deliveryAddress: order.deliveryAddress,
      deliveryFee: order.deliveryFee?.toNumber() || 0,
      items: (order as any).items?.map((item: any) => ({
        id: item.id,
        product: item.product,
        variantCombination: item.variantCombination,
        quantity: item.quantity,
        unitType: item.unitType,
        price: item.price.toNumber(),
        tax: item.tax.toNumber(),
        discount: item.discount.toNumber(),
        subtotal: item.subtotal.toNumber(),
        refundedQty: item.refundedQty,
        modifiers: item.modifiers ? JSON.parse(item.modifiers) : null,
        specialInstructions: item.specialInstructions,
        batchNumber: item.batchNumber,
        serialNumber: item.serialNumber,
        notes: item.notes,
        createdAt: item.createdAt.toISOString(),
      })),
      payments: (order as any).payments?.map((payment: any) => ({
        id: payment.id,
        amount: payment.amount.toNumber(),
        paymentMethod: payment.paymentMethod,
        paymentStatus: payment.paymentStatus,
        transactionId: payment.transactionId,
        reference: payment.reference,
        notes: payment.notes,
        createdAt: payment.createdAt.toISOString(),
      })),
      subtotal: order.subtotal.toNumber(),
      tax: order.tax.toNumber(),
      discount: order.discount.toNumber(),
      tip: order.tip.toNumber(),
      total: order.total.toNumber(),
      notes: order.notes,
      isSuspended: order.isSuspended,
      suspendedAt: order.suspendedAt?.toISOString() || null,
      suspendedBy: order.suspendedBy,
      isRefund: order.isRefund,
      originalOrderId: order.originalOrderId,
      appliedCouponCode: order.appliedCouponCode,
      appliedGiftCardNumber: order.appliedGiftCardNumber,
      createdBy: order.createdBy,
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
    }

    return NextResponse.json({
      success: true,
      order: transformedOrder,
      serverTime: new Date().toISOString(),
    })
  } catch (error: any) {
    console.error('Get order error:', error)
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'ORDER_FETCH_FAILED',
          message: error.message || 'Failed to fetch order',
          timestamp: new Date().toISOString(),
        },
      },
      { status: 500 }
    )
  }
}

export const GET = withEmployeeAuth(handler)
