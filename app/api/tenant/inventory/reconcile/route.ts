import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"
import { 
  calculateStockFromTransactions, 
  syncStockFromTransactions,
  getCurrentStock 
} from "@/lib/inventory-helpers"

// GET - Check stock discrepancies
export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get("tenantId") || (session.user as any).tenantId

    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Get all products with inventory tracking
    const products = await tenantDb.product.findMany({
      where: {
        trackInventory: true
      },
      select: {
        id: true,
        name: true,
        sku: true,
        stock: true
      }
    })

    // Get all variants
    const variants = await tenantDb.productVariantCombination.findMany({
      select: {
        id: true,
        sku: true,
        stock: true,
        productId: true,
        product: {
          select: {
            name: true
          }
        }
      }
    })

    const discrepancies: any[] = []

    // Check products
    for (const product of products) {
      const calculatedStock = await calculateStockFromTransactions(
        tenantDb,
        product.id,
        null
      )
      
      if (calculatedStock !== product.stock) {
        discrepancies.push({
          type: 'product',
          id: product.id,
          name: product.name,
          sku: product.sku,
          databaseStock: product.stock,
          calculatedStock,
          difference: calculatedStock - product.stock
        })
      }
    }

    // Check variants
    for (const variant of variants) {
      const calculatedStock = await calculateStockFromTransactions(
        tenantDb,
        variant.productId,
        variant.id
      )
      
      if (calculatedStock !== variant.stock) {
        discrepancies.push({
          type: 'variant',
          id: variant.id,
          name: `${variant.product.name} - ${variant.sku}`,
          sku: variant.sku,
          databaseStock: variant.stock,
          calculatedStock,
          difference: calculatedStock - variant.stock
        })
      }
    }

    return NextResponse.json({
      totalProducts: products.length,
      totalVariants: variants.length,
      totalChecked: products.length + variants.length,
      discrepanciesFound: discrepancies.length,
      discrepancies
    })

  } catch (error: any) {
    console.error("Error checking stock discrepancies:", error)
    return NextResponse.json(
      { error: error.message || "Failed to check stock discrepancies" },
      { status: 500 }
    )
  }
}

// POST - Reconcile stock from inventory transactions
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await req.json()
    const tenantId = body.tenantId || (session.user as any).tenantId

    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    const results: any[] = []
    let totalAdjusted = 0

    // Reconcile products
    if (!body.itemId || body.itemType === 'product') {
      const products = await tenantDb.product.findMany({
        where: body.itemId ? { id: body.itemId } : { trackInventory: true },
        select: {
          id: true,
          name: true,
          sku: true,
          stock: true
        }
      })

      for (const product of products) {
        const result = await syncStockFromTransactions(tenantDb, product.id, null)
        
        if (result.difference !== 0) {
          results.push({
            type: 'product',
            id: product.id,
            name: product.name,
            sku: product.sku,
            previousStock: result.previousStock,
            newStock: result.newStock,
            difference: result.difference
          })
          totalAdjusted += Math.abs(result.difference)
        }
      }
    }

    // Reconcile variants
    if (!body.itemId || body.itemType === 'variant') {
      const variants = await tenantDb.productVariantCombination.findMany({
        where: body.itemId ? { id: body.itemId } : {},
        select: {
          id: true,
          sku: true,
          stock: true,
          productId: true,
          product: {
            select: {
              name: true
            }
          }
        }
      })

      for (const variant of variants) {
        const result = await syncStockFromTransactions(
          tenantDb,
          variant.productId,
          variant.id
        )
        
        if (result.difference !== 0) {
          results.push({
            type: 'variant',
            id: variant.id,
            name: `${variant.product.name} - ${variant.sku}`,
            sku: variant.sku,
            previousStock: result.previousStock,
            newStock: result.newStock,
            difference: result.difference
          })
          totalAdjusted += Math.abs(result.difference)
        }
      }
    }

    return NextResponse.json({
      message: results.length > 0 
        ? `Successfully reconciled ${results.length} items` 
        : "All stock levels are accurate",
      reconciled: results.length,
      totalAdjusted,
      results
    })

  } catch (error: any) {
    console.error("Error reconciling stock:", error)
    return NextResponse.json(
      { error: error.message || "Failed to reconcile stock" },
      { status: 500 }
    )
  }
}
