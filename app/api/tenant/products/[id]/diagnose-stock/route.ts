import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"
import { calculateStockFromTransactions } from "@/lib/inventory-helpers"

// GET - Diagnose product stock issues
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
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

    // Get product details
    const product = await tenantDb.product.findUnique({
      where: { id: (await params).id },
      include: {
        variantCombinations: {
          select: {
            id: true,
            sku: true,
            stock: true
          }
        }
      }
    })

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    // Get inventory transactions for product (no variant)
    const transactions = await tenantDb.inventoryTransaction.findMany({
      where: {
        productId: (await params).id,
        variantCombinationId: null
      },
      orderBy: {
        createdAt: 'asc'
      },
      include: {
        purchaseOrderItem: {
          include: {
            purchaseOrder: {
              select: {
                poNumber: true,
                status: true
              }
            }
          }
        },
        salesOrderItem: {
          include: {
            salesOrder: {
              select: {
                soNumber: true,
                status: true
              }
            }
          }
        }
      }
    })

    // Calculate stock from transactions
    const calculatedStock = await calculateStockFromTransactions(tenantDb, (await params).id, null)

    // Check purchase orders
    const poItems = await tenantDb.purchaseOrderItem.findMany({
      where: {
        productId: (await params).id,
        variantCombinationId: null,
        receivedQty: { gt: 0 }
      },
      include: {
        purchaseOrder: {
          select: {
            poNumber: true,
            status: true
          }
        },
        inventoryTransactions: true
      }
    })

    // Check sales orders
    const soItems = await tenantDb.salesOrderItem.findMany({
      where: {
        productId: (await params).id,
        variantCombinationId: null,
        deliveredQty: { gt: 0 }
      },
      include: {
        salesOrder: {
          select: {
            soNumber: true,
            status: true
          }
        },
        inventoryTransactions: true
      }
    })

    // Analyze purchase orders for missing transactions
    const poAnalysis = poItems.map(item => {
      const receivedQty = Number(item.receivedQty)
      const transactedQty = item.inventoryTransactions.reduce(
        (sum, t) => sum + (t.type === 'IN' ? t.quantity : 0),
        0
      )
      return {
        poNumber: item.purchaseOrder.poNumber,
        status: item.purchaseOrder.status,
        receivedQty,
        transactedQty,
        missingQty: receivedQty - transactedQty,
        hasMissingTransactions: receivedQty > transactedQty
      }
    })

    // Analyze sales orders for missing transactions
    const soAnalysis = soItems.map(item => {
      const deliveredQty = Number(item.deliveredQty)
      const transactedQty = item.inventoryTransactions.reduce(
        (sum, t) => sum + (t.type === 'OUT' ? t.quantity : 0),
        0
      )
      return {
        soNumber: item.salesOrder.soNumber,
        status: item.salesOrder.status,
        deliveredQty,
        transactedQty,
        missingQty: deliveredQty - transactedQty,
        hasMissingTransactions: deliveredQty > transactedQty
      }
    })

    const hasDiscrepancy = calculatedStock !== product.stock
    const hasMissingPOTransactions = poAnalysis.some(po => po.hasMissingTransactions)
    const hasMissingSOTransactions = soAnalysis.some(so => so.hasMissingTransactions)

    // Generate recommendations
    const recommendations: string[] = []
    
    if (hasMissingPOTransactions || hasMissingSOTransactions) {
      recommendations.push('Run migration to create missing transactions: POST /api/tenant/inventory/migrate-transactions')
    }
    
    if (hasDiscrepancy) {
      recommendations.push('Run stock reconciliation: POST /api/tenant/inventory/reconcile')
    }

    if (transactions.length === 0 && poItems.length === 0) {
      recommendations.push('Create a purchase order and receive it to add stock')
      recommendations.push('Or perform a stock adjustment: POST /api/tenant/inventory')
    }

    return NextResponse.json({
      product: {
        id: product.id,
        name: product.name,
        sku: product.sku,
        trackInventory: product.trackInventory,
        databaseStock: product.stock,
        calculatedStock,
        hasDiscrepancy,
        difference: calculatedStock - product.stock
      },
      variants: product.variantCombinations,
      transactions: {
        total: transactions.length,
        inTransactions: transactions.filter(t => t.type === 'IN').length,
        outTransactions: transactions.filter(t => t.type === 'OUT').length,
        items: transactions.map(t => ({
          id: t.id,
          type: t.type,
          quantity: t.quantity,
          previousStock: t.previousStock,
          newStock: t.newStock,
          reason: t.reason,
          reference: t.purchaseOrderItem?.purchaseOrder?.poNumber 
            || t.salesOrderItem?.salesOrder?.soNumber 
            || t.referenceNumber,
          createdAt: t.createdAt
        }))
      },
      purchaseOrders: {
        total: poItems.length,
        withMissingTransactions: poAnalysis.filter(po => po.hasMissingTransactions).length,
        items: poAnalysis
      },
      salesOrders: {
        total: soItems.length,
        withMissingTransactions: soAnalysis.filter(so => so.hasMissingTransactions).length,
        items: soAnalysis
      },
      issues: {
        hasDiscrepancy,
        hasMissingPOTransactions,
        hasMissingSOTransactions,
        noTransactions: transactions.length === 0
      },
      recommendations
    })

  } catch (error: any) {
    console.error("Error diagnosing product stock:", error)
    return NextResponse.json(
      { error: error.message || "Failed to diagnose product stock" },
      { status: 500 }
    )
  }
}
