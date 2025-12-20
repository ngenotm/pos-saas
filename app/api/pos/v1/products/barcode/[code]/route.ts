/**
 * GET /api/pos/v1/products/barcode/[code]
 * 
 * Quick product lookup by barcode
 * Used when scanning products at POS
 * 
 * Requires: X-API-Key and X-Device-ID headers
 */

import { NextRequest, NextResponse } from 'next/server'
import { withDeviceAuth } from '@/lib/pos-middleware'
import { getTenantClientForPOS } from '@/lib/tenant-context'

export const GET = withDeviceAuth(async (request: NextRequest, context: any) => {
  try {
    // Extract barcode from URL path
    const url = new URL(request.url)
    const pathParts = url.pathname.split('/')
    const code = pathParts[pathParts.length - 1]
    
    if (!code || code.trim() === '') {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'INVALID_BARCODE',
            message: 'Barcode is required',
            timestamp: new Date().toISOString(),
          },
        },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClientForPOS(context.tenantId)
    const storeId = context.device.storeId

    // Try to find product by barcode
    let product = await tenantDb.product.findUnique({
      where: { barcode: code, isActive: true },
      include: {
        category: {
          select: {
            id: true,
            name: true,
          },
        },
        inventory: {
          where: { storeId },
          select: {
            quantity: true,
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
    })

    // If not found on product, try variant combination
    let variant = null
    if (!product) {
      variant = await tenantDb.productVariantCombination.findUnique({
        where: { barcode: code, isActive: true },
        include: {
          product: {
            include: {
              category: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
          options: {
            select: {
              option: {
                select: {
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
        },
      })
    }

    // Not found
    if (!product && !variant) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'PRODUCT_NOT_FOUND',
            message: 'Product with this barcode not found',
            timestamp: new Date().toISOString(),
          },
        },
        { status: 404 }
      )
    }

    // Transform variant result
    if (variant) {
      const variantStorePrice = variant.storePrices?.[0]
      const price = variantStorePrice?.price ?? variant.price
      const cost = variantStorePrice?.cost ?? variant.cost
      const stock = variantStorePrice?.stock ?? variant.stock

      const optionValues = variant.options?.map((opt: any) => opt.option.value).join(' / ') || ''
      const variantName = optionValues || variant.sku

      return NextResponse.json({
        success: true,
        product: {
          id: variant.product.id,
          variantId: variant.id,
          name: `${variant.product.name} - ${variantName}`,
          description: variant.product.description,
          sku: variant.sku,
          barcode: variant.barcode,
          price: price?.toNumber() || 0,
          cost: cost?.toNumber() || 0,
          taxable: variant.product.taxable ?? true,
          isActive: variant.isActive,
          category: variant.product.category
            ? {
                id: variant.product.category.id,
                name: variant.product.category.name,
              }
            : null,
          stock: {
            quantity: stock || 0,
            available: stock || 0,
            lowStockThreshold: variant.lowStockThreshold || 0,
            isLowStock: (stock || 0) < (variant.lowStockThreshold || 5),
            isOutOfStock: (stock || 0) <= 0,
          },
          image: variant.image || variant.product.image,
          options: variant.options?.map((opt: any) => ({
            dimensionName: opt.option.template.name,
            value: opt.option.value,
          })),
          type: 'variant',
        },
        serverTime: new Date().toISOString(),
      })
    }

    // Transform product result
    if (product) {
      const storePrice = (product as any).storePrices?.[0]
      const price = storePrice?.price ?? product.price
      const cost = storePrice?.cost ?? product.cost
      const inventory = (product as any).inventory?.[0]
      const quantity = inventory?.quantity || product.stock || 0

      return NextResponse.json({
        success: true,
        product: {
          id: product.id,
          name: product.name,
          description: product.description,
          sku: product.sku,
          barcode: product.barcode,
          price: price?.toNumber() || 0,
          cost: cost?.toNumber() || 0,
          taxable: product.taxable ?? true,
          isActive: product.isActive,
          category: (product as any).category
            ? {
                id: (product as any).category.id,
                name: (product as any).category.name,
              }
            : null,
          stock: {
            quantity,
            available: quantity,
            lowStockThreshold: product.lowStockThreshold || 0,
            isLowStock: quantity < (product.lowStockThreshold || 5),
            isOutOfStock: quantity <= 0,
            trackInventory: product.trackInventory,
          },
          image: product.image,
          images: product.images || [],
          brand: product.brand,
          weight: product.weight?.toNumber() || null,
          weightUnit: product.weightUnit,
          type: 'product',
        },
        serverTime: new Date().toISOString(),
      })
    }

    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'PRODUCT_NOT_FOUND',
          message: 'Product not found',
          timestamp: new Date().toISOString(),
        },
      },
      { status: 404 }
    )
  } catch (error: any) {
    console.error('Barcode lookup error:', error)
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'BARCODE_LOOKUP_FAILED',
          message: error.message || 'Failed to lookup product',
          timestamp: new Date().toISOString(),
        },
      },
      { status: 500 }
    )
  }
})
