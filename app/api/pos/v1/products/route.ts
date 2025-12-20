/**
 * GET /api/pos/v1/products
 * 
 * Get products for POS with offline sync support
 * Supports:
 * - Incremental sync (lastSync parameter)
 * - Store-specific pricing
 * - Stock availability
 * - Search and filtering
 * - Pagination
 * 
 * Requires: X-API-Key and X-Device-ID headers
 */

import { NextRequest, NextResponse } from 'next/server'
import { withDeviceAuth, PosContext } from '@/lib/pos-middleware'
import { getTenantClientForPOS } from '@/lib/tenant-context'

async function handler(request: NextRequest, context: PosContext) {
  try {
    const { searchParams } = new URL(request.url)
    
    // Parse query parameters
    const lastSync = searchParams.get('lastSync') // ISO 8601 timestamp
    const search = searchParams.get('search') || searchParams.get('q')
    const categoryId = searchParams.get('categoryId')
    const barcode = searchParams.get('barcode')
    const limit = Math.min(parseInt(searchParams.get('limit') || '100'), 500)
    const offset = parseInt(searchParams.get('offset') || '0')
    const includeInactive = searchParams.get('includeInactive') === 'true'

    const tenantDb = await getTenantClientForPOS(context.tenantId)
    const storeId = context.device.storeId

    // Build where clause
    const where: any = {
      isActive: includeInactive ? undefined : true,
    }

    // Incremental sync - only get products updated after lastSync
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

    // Search filter
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
        { barcode: { contains: search, mode: 'insensitive' } },
      ]
    }

    // Barcode lookup (exact match)
    if (barcode) {
      where.barcode = barcode
    }

    // Category filter
    if (categoryId) {
      where.categoryId = categoryId
    }

    // Get products with relationships
    const [products, totalCount] = await Promise.all([
      tenantDb.product.findMany({
        where,
        take: limit,
        skip: offset,
        orderBy: [{ name: 'asc' }],
        include: {
          category: {
            select: {
              id: true,
              name: true,
              description: true,
            },
          },
          variantCombinations: {
            where: { isActive: includeInactive ? undefined : true },
            select: {
              id: true,
              sku: true,
              barcode: true,
              price: true,
              cost: true,
              stock: true,
              lowStockThreshold: true,
              isActive: true,
              image: true,
              options: {
                select: {
                  id: true,
                  option: {
                    select: {
                      id: true,
                      value: true,
                      template: {
                        select: {
                          name: true,
                        },
                      },
                    },
                  },
                },
              },
              storePrices: {
                where: { storeId },
                select: {
                  price: true,
                  cost: true,
                  stock: true,
                },
              },
              createdAt: true,
              updatedAt: true,
            },
          },
          inventory: {
            where: { storeId },
            select: {
              id: true,
              storeId: true,
              quantity: true,
              lastRestocked: true,
            },
          },
          storePrices: {
            where: { storeId },
            select: {
              price: true,
              cost: true,
            },
          },
          comboItems: {
            include: {
              componentProduct: {
                select: {
                  id: true,
                  sku: true,
                  name: true,
                  price: true,
                  stock: true,
                  trackInventory: true,
                  image: true,
                  barcode: true,
                }
              }
            }
          },
        },
      }),
      // Get total count for pagination
      lastSync
        ? undefined // Skip count for incremental sync
        : tenantDb.product.count({ where }),
    ])

    // Transform products for POS
    const transformedProducts = products.map((product: any) => {
      // Get store-specific price or default price
      const storePrice = product.storePrices?.[0]
      const price = storePrice?.price ?? product.price
      const cost = storePrice?.cost ?? product.cost

      // Get inventory for this store
      const inventory = product.inventory?.[0]
      const availableQuantity = inventory?.quantity || product.stock || 0

      // Transform variant combinations (actual SKUs)
      const variants = product.variantCombinations?.map((variant: any) => {
        // Get store-specific variant price
        const variantStorePrice = variant.storePrices?.[0]
        const variantPrice = variantStorePrice?.price ?? variant.price
        const variantCost = variantStorePrice?.cost ?? variant.cost
        const variantStock = variantStorePrice?.stock ?? variant.stock

        // Build variant name from options (e.g., "Large / Red")
        const optionValues = variant.options?.map((opt: any) => opt.option.value).join(' / ') || ''
        const variantName = optionValues || variant.sku

        return {
          id: variant.id,
          name: variantName,
          sku: variant.sku,
          barcode: variant.barcode,
          price: variantPrice?.toNumber() || 0,
          cost: variantCost?.toNumber() || 0,
          isActive: variant.isActive,
          stock: {
            quantity: variantStock || 0,
            available: variantStock || 0,
            lowStockThreshold: variant.lowStockThreshold || 0,
            isLowStock: (variantStock || 0) < (variant.lowStockThreshold || 5),
            isOutOfStock: (variantStock || 0) <= 0,
          },
          image: variant.image,
          options: variant.options?.map((opt: any) => ({
            dimensionName: opt.option.template.name,
            value: opt.option.value,
          })),
          updatedAt: variant.updatedAt.toISOString(),
        }
      }) || []

      return {
        id: product.id,
        name: product.name,
        description: product.description,
        sku: product.sku,
        barcode: product.barcode,
        price: price?.toNumber() || 0,
        cost: cost?.toNumber() || 0,
        taxable: product.taxable ?? true,
        isActive: product.isActive,
        category: product.category
          ? {
              id: product.category.id,
              name: product.category.name,
            }
          : null,
        variants: variants.length > 0 ? variants : null,
        modifiers: [], // TODO: Add product modifiers when available
        stock: {
          quantity: availableQuantity,
          available: availableQuantity,
          lowStockThreshold: product.lowStockThreshold || 0,
          isLowStock: availableQuantity < (product.lowStockThreshold || 5),
          isOutOfStock: availableQuantity <= 0,
          trackInventory: product.trackInventory,
        },
        image: product.image,
        images: product.images || [],
        brand: product.brand,
        weight: product.weight?.toNumber() || null,
        weightUnit: product.weightUnit,
        createdAt: product.createdAt.toISOString(),
        updatedAt: product.updatedAt.toISOString(),
      }
    })

    // Get categories for filter dropdown (only on initial load)
    let categories = null
    if (!lastSync) {
      categories = await tenantDb.category.findMany({
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          description: true,
        },
        orderBy: { name: 'asc' },
      })
    }

    return NextResponse.json({
      success: true,
      products: transformedProducts,
      categories,
      pagination: {
        limit,
        offset,
        total: totalCount,
        hasMore: totalCount ? offset + limit < totalCount : false,
      },
      sync: {
        syncToken: `sync_${storeId}_${Date.now()}`,
        lastSync: lastSync || null,
        serverTime: new Date().toISOString(),
        isIncremental: !!lastSync,
      },
    })
  } catch (error: any) {
    console.error('Products API error:', error)
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'PRODUCTS_FETCH_FAILED',
          message: error.message || 'Failed to fetch products',
          timestamp: new Date().toISOString(),
        },
      },
      { status: 500 }
    )
  }
}

export const GET = withDeviceAuth(handler)
