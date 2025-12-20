import { NextRequest, NextResponse } from "next/server"
import { getTenantClientForPOS } from "@/lib/tenant-context"
import { authenticatePosDevice, createUnauthorizedResponse } from "@/lib/pos-api-auth"

// CORS headers for POS API
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-Key, X-Tenant-ID',
}

/**
 * OPTIONS handler for CORS preflight
 */
export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders })
}

/**
 * POST /api/pos/v1/sync/orders
 * 
 * Upload orders from POS device to server
 * 
 * Authentication: Requires X-API-Key header with device API key
 * 
 * Query Parameters:
 *   - tenantId (required): Tenant ID
 * 
 * Request Body:
 *   {
 *     orders: [
 *       {
 *         orderNumber: string (required, unique),
 *         orderType: string,
 *         orderStatus: string,
 *         customerId: string (optional),
 *         employeeId: string (optional),
 *         cashDrawerSessionId: string (optional) - link to cash drawer session,
 *         tableNumber: string (optional),
 *         totalAmount: number (required),
 *         subtotal: number (required),
 *         taxAmount: number (required),
 *         discountAmount: number (optional),
 *         tipAmount: number (optional),
 *         paymentStatus: "PENDING" | "COMPLETED" | "FAILED" | "REFUNDED" (optional, default: "COMPLETED"),
 *         paymentMethod: string,
 *         notes: string (optional),
 *         items: [
 *           {
 *             productId: string (required),
 *             variantCombinationId: string (optional) - variant combination ID,
 *             quantity: number (required),
 *             unitPrice: number (required) - price per unit,
 *             totalPrice: number (required) - subtotal for this item,
 *             tax: number (optional) - tax amount for this item,
 *             discount: number (optional) - discount amount for this item,
 *             unitType: string (optional) - 'piece', 'kg', etc. (default: 'piece'),
 *             modifiers: array (optional) - [{name, price}],
 *             specialInstructions: string (optional) - kitchen notes,
 *             notes: string (optional),
 *             comboSelection: object (optional) - for combo products only:
 *               {
 *                 allowCustomization: boolean,
 *                 items: [
 *                   {
 *                     componentProductId: string (required),
 *                     componentName: string,
 *                     groupName: string (optional),
 *                     quantity: number (required),
 *                     priceAdjustment: number (optional),
 *                     priceAdjustmentType: "FIXED" | "PERCENTAGE" (optional)
 *                   }
 *                 ]
 *               }
 *           }
 *         ]
 *       }
 *     ]
 *   }
 * 
 * Response:
 *   {
 *     success: true,
 *     results: {
 *       success: number,
 *       failed: number,
 *       errors: [{ orderNumber, error }]
 *     },
 *     message: string
 *   }
 */
export async function POST(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const tenantId = searchParams.get("tenantId")

    if (!tenantId) {
      return NextResponse.json(
        { error: "tenantId query parameter is required" },
        { status: 400, headers: corsHeaders }
      )
    }

    // Authenticate device
    const auth = await authenticatePosDevice(request, tenantId)
    if (!auth.success) {
      return NextResponse.json(
        { error: auth.error || "Unauthorized" },
        { status: auth.statusCode || 401, headers: corsHeaders }
      )
    }

    const device = auth.device!
    const body = await request.json()
    const { orders } = body

    if (!orders || !Array.isArray(orders) || orders.length === 0) {
      return NextResponse.json(
        { error: "orders array is required and must not be empty" },
        { status: 400, headers: corsHeaders }
      )
    }

    const tenantDb = await getTenantClientForPOS(tenantId)
    const results = {
      success: 0,
      failed: 0,
      errors: [] as any[],
    }

    // Process each order
    for (const orderData of orders) {
      try {
        // Validate required fields
        if (!orderData.orderNumber || !orderData.items || orderData.items.length === 0) {
          results.failed++
          results.errors.push({
            orderNumber: orderData.orderNumber || "unknown",
            error: "Missing required fields: orderNumber and items are required",
          })
          continue
        }

        if (typeof orderData.totalAmount !== "number" || typeof orderData.subtotal !== "number") {
          results.failed++
          results.errors.push({
            orderNumber: orderData.orderNumber,
            error: "Invalid totalAmount or subtotal: must be numbers",
          })
          continue
        }

        // Check if order already exists
        const existingOrder = await tenantDb.order.findFirst({
          where: {
            orderNumber: orderData.orderNumber,
          },
        })

        if (existingOrder) {
          results.failed++
          results.errors.push({
            orderNumber: orderData.orderNumber,
            error: "Order already exists",
          })
          continue
        }

        // Validate cashDrawerSessionId if provided
        if (orderData.cashDrawerSessionId) {
          const session = await tenantDb.cashDrawerSession.findUnique({
            where: { id: orderData.cashDrawerSessionId },
          })

          if (!session) {
            results.failed++
            results.errors.push({
              orderNumber: orderData.orderNumber,
              error: `Cash drawer session not found: ${orderData.cashDrawerSessionId}`,
            })
            continue
          }
        }

        // Create order with items in a transaction
        const order = await tenantDb.order.create({
          data: {
            storeId: device.storeId,
            orderNumber: orderData.orderNumber,
            orderType: orderData.orderType || "WALK_IN",
            status: orderData.orderStatus || "COMPLETED",
            customerId: orderData.customerId || null,
            employeeId: orderData.employeeId || null,
            cashDrawerSessionId: orderData.cashDrawerSessionId || null,
            tableNumber: orderData.tableNumber || null,
            total: orderData.totalAmount,
            subtotal: orderData.subtotal,
            tax: orderData.taxAmount || 0,
            discount: orderData.discountAmount || 0,
            tip: orderData.tipAmount || 0,
            paymentStatus: orderData.paymentStatus === "PAID" ? "COMPLETED" : (orderData.paymentStatus || "COMPLETED"),
            notes: orderData.notes || null,
            posDeviceId: device.id,
            items: {
              create: orderData.items.map((item: any) => ({
                productId: item.productId,
                variantCombinationId: item.variantCombinationId || item.variantId || null, // Support both field names
                quantity: item.quantity,
                price: item.unitPrice,
                subtotal: item.totalPrice,
                tax: item.tax || 0,
                discount: item.discount || 0,
                unitType: item.unitType || 'piece',
                modifiers: item.modifiers ? JSON.stringify(item.modifiers) : null,
                specialInstructions: item.specialInstructions || null,
                notes: item.notes || null,
              })),
            },
          },
          include: {
            items: true,
          },
        })

        // Create combo selections if present
        for (let i = 0; i < orderData.items.length; i++) {
          const item = orderData.items[i]
          const createdItem = order.items[i]
          
          if (item.comboSelection && item.comboSelection.items && item.comboSelection.items.length > 0) {
            // Store the full selection as JSON in selections field
            const selections = {
              allowCustomization: item.comboSelection.allowCustomization || false,
              items: item.comboSelection.items,
            }

            await tenantDb.comboSelection.create({
              data: {
                orderItemId: createdItem.id,
                selections: JSON.stringify(selections),
                comboSelectionItems: {
                  create: item.comboSelection.items.map((comboItem: any) => ({
                    productId: comboItem.componentProductId,
                    groupId: comboItem.groupName || null,
                    variantCombinationId: comboItem.variantCombinationId || null,
                    quantity: comboItem.quantity,
                    priceAdjustment: comboItem.priceAdjustment || 0,
                  })),
                },
              },
            })
          }
        }

        results.success++
      } catch (error: any) {
        console.error(`[POS Sync] Error creating order ${orderData.orderNumber}:`, error)
        results.failed++
        
        // Provide more specific error messages
        let errorMessage = error.message || "Unknown error occurred"
        
        // Check for foreign key constraint violations
        if (error.code === 'P2003') {
          if (error.meta?.field_name?.includes('cashDrawerSessionId')) {
            errorMessage = `Invalid cash drawer session ID: ${orderData.cashDrawerSessionId}`
          } else if (error.meta?.field_name?.includes('customerId')) {
            errorMessage = `Invalid customer ID: ${orderData.customerId}`
          } else if (error.meta?.field_name?.includes('employeeId')) {
            errorMessage = `Invalid employee ID: ${orderData.employeeId}`
          } else {
            errorMessage = `Foreign key constraint failed: ${error.meta?.field_name || 'unknown field'}`
          }
        }
        
        results.errors.push({
          orderNumber: orderData.orderNumber,
          error: errorMessage,
          code: error.code,
        })
      }
    }

    // Log sync results
    console.log(`[POS Sync] Orders uploaded from device ${device.deviceCode}:`, {
      tenantId,
      deviceId: device.id,
      totalOrders: orders.length,
      success: results.success,
      failed: results.failed,
    })

    return NextResponse.json({
      success: true,
      results,
      message: `Successfully synced ${results.success} order(s), ${results.failed} failed`,
      timestamp: new Date().toISOString(),
    }, { headers: corsHeaders })
  } catch (error: any) {
    console.error("[POS Sync] Order upload error:", error)
    return NextResponse.json(
      { 
        error: "Failed to sync orders",
        message: error.message,
        timestamp: new Date().toISOString(),
      },
      { status: 500, headers: corsHeaders }
    )
  }
}

/**
 * GET /api/pos/v1/sync/orders
 * 
 * Download orders from server to POS device (for viewing history, refunds, etc.)
 * 
 * Authentication: Requires X-API-Key header with device API key
 * 
 * Query Parameters:
 *   - tenantId (required): Tenant ID
 *   - lastSyncAt (optional): ISO datetime for incremental sync
 *   - limit (optional): Maximum number of orders to return (default: 100, max: 500)
 *   - status (optional): Filter by order status
 * 
 * Response:
 *   {
 *     success: true,
 *     data: {
 *       syncTimestamp: "2025-12-17T10:30:00.000Z",
 *       orders: [...],
 *       count: number
 *     }
 *   }
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const tenantId = searchParams.get("tenantId")

    if (!tenantId) {
      return NextResponse.json(
        { error: "tenantId query parameter is required" },
        { status: 400, headers: corsHeaders }
      )
    }

    // Authenticate device
    const auth = await authenticatePosDevice(request, tenantId)
    if (!auth.success) {
      return NextResponse.json(
        { error: auth.error || "Unauthorized" },
        { status: auth.statusCode || 401, headers: corsHeaders }
      )
    }

    const device = auth.device!
    const lastSyncAt = searchParams.get("lastSyncAt")
    const limitParam = searchParams.get("limit")
    const status = searchParams.get("status")
    
    // Parse and validate limit
    let limit = parseInt(limitParam || "100")
    if (isNaN(limit) || limit < 1) limit = 100
    if (limit > 500) limit = 500 // Max 500 orders per request

    const tenantDb = await getTenantClientForPOS(tenantId)

    // Build filter
    const filter: any = {
      storeId: device.storeId, // Only orders from this device's store
    }

    if (lastSyncAt) {
      try {
        filter.updatedAt = {
          gte: new Date(lastSyncAt),
        }
      } catch (error) {
        return NextResponse.json(
          { error: "Invalid lastSyncAt format. Use ISO 8601 datetime." },
          { status: 400, headers: corsHeaders }
        )
      }
    }

    if (status) {
      filter.status = status
    }

    // Fetch orders
    const orders = await tenantDb.order.findMany({
      where: filter,
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
                productType: true,
              },
            },
            comboSelection: {
              include: {
                comboSelectionItems: {
                  include: {
                    product: {
                      select: {
                        id: true,
                        name: true,
                        sku: true,
                        price: true,
                      },
                    },
                    variantCombination: {
                      select: {
                        id: true,
                        sku: true,
                        price: true,
                      },
                    },
                  },
                },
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
        cashDrawerSession: {
          select: {
            id: true,
            sessionNumber: true,
            isOpen: true,
            openedAt: true,
            closedAt: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: limit,
    })

    // Log download
    console.log(`[POS Sync] Orders downloaded to device ${device.deviceCode}:`, {
      tenantId,
      deviceId: device.id,
      incremental: !!lastSyncAt,
      count: orders.length,
      limit,
    })

    return NextResponse.json({
      success: true,
      data: {
        syncTimestamp: new Date().toISOString(),
        orders,
        count: orders.length,
        hasMore: orders.length === limit, // Hint if there might be more orders
      },
    }, { headers: corsHeaders })
  } catch (error: any) {
    console.error("[POS Sync] Order download error:", error)
    return NextResponse.json(
      { 
        error: "Failed to download orders",
        message: error.message,
        timestamp: new Date().toISOString(),
      },
      { status: 500, headers: corsHeaders }
    )
  }
}
