/**
 * POST /api/pos/v1/orders/[id]/void
 * 
 * Void/cancel an order and restore inventory
 * Requires manager permission (canVoidOrders)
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
    const body = await request.json()
    const { reason } = body
    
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

    if (!reason || reason.trim() === '') {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'REASON_REQUIRED',
            message: 'Void reason is required',
            timestamp: new Date().toISOString(),
          },
        },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClientForPOS(context.tenantId)
    const storeId = context.device.storeId
    const employeeId = (context.session as any).employeeId

    // Check employee permission
    const employee = await tenantDb.employee.findUnique({
      where: { id: employeeId },
      select: { canVoidOrders: true },
    })

    if (!employee?.canVoidOrders) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'PERMISSION_DENIED',
            message: 'You do not have permission to void orders. Manager authorization required.',
            timestamp: new Date().toISOString(),
          },
        },
        { status: 403 }
      )
    }

    // Get order
    const order = await tenantDb.order.findFirst({
      where: {
        id: orderId,
        storeId,
      },
      include: {
        items: {
          include: {
            product: true,
          },
        },
        payments: true,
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

    // Check if order can be voided
    if (order.status === 'CANCELLED' || order.status === 'REFUNDED') {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'ORDER_ALREADY_VOIDED',
            message: `Order is already ${order.status.toLowerCase()}`,
            timestamp: new Date().toISOString(),
          },
        },
        { status: 400 }
      )
    }

    // Void order in transaction
    const result = await tenantDb.$transaction(async (tx) => {
      // Update order status
      const voidedOrder = await tx.order.update({
        where: { id: orderId },
        data: {
          status: 'CANCELLED',
          paymentStatus: 'REFUNDED',
          notes: order.notes
            ? `${order.notes}\n\n[VOIDED] ${reason}`
            : `[VOIDED] ${reason}`,
          updatedAt: new Date(),
        },
      })

      // Restore inventory for each item
      for (const item of (order as any).items) {
        if (item.product.trackInventory) {
          const quantityToRestore = item.quantity - item.refundedQty

          if (quantityToRestore > 0) {
            // For variant combinations
            if (item.variantCombinationId) {
              await tx.productVariantCombination.update({
                where: { id: item.variantCombinationId },
                data: {
                  stock: {
                    increment: quantityToRestore,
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
                      increment: quantityToRestore,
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
                storeId,
                type: 'IN',
                quantity: quantityToRestore,
                previousStock: 0, // TODO: Get actual previous stock
                newStock: 0, // TODO: Get actual new stock
                reason: `Void Order - ${order.orderNumber}: ${reason}`,
              },
            })
          }
        }
      }

      // Update payments to REFUNDED
      await tx.payment.updateMany({
        where: { orderId },
        data: {
          paymentStatus: 'REFUNDED',
        },
      })

      return voidedOrder
    })

    return NextResponse.json({
      success: true,
      message: 'Order voided successfully',
      order: {
        id: result.id,
        orderNumber: result.orderNumber,
        status: result.status,
        paymentStatus: result.paymentStatus,
        voidReason: reason,
        voidedBy: employeeId,
        voidedAt: new Date().toISOString(),
      },
      serverTime: new Date().toISOString(),
    })
  } catch (error: any) {
    console.error('Void order error:', error)
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'ORDER_VOID_FAILED',
          message: error.message || 'Failed to void order',
          timestamp: new Date().toISOString(),
        },
      },
      { status: 500 }
    )
  }
}

export const POST = withEmployeeAuth(handler)
