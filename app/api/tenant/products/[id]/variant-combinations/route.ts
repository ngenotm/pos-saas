import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET - List all variant combinations for a product
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id: productId } = await params
    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get("tenantId") || session.user.tenantId

    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    const combinations = await tenantDb.productVariantCombination.findMany({
      where: { productId },
      include: {
        options: {
          include: {
            option: {
              select: {
                id: true,
                value: true,
                templateId: true,
                template: {
                  select: {
                    id: true,
                    name: true
                  }
                }
              }
            }
          }
        }
      },
      orderBy: { createdAt: 'asc' }
    })

    return NextResponse.json({ combinations })
  } catch (error: any) {
    console.error("Error fetching combinations:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// POST - Create variant combinations (can auto-generate all combinations)
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id: productId } = await params
    const body = await req.json()
    const { tenantId, autoGenerate, combinations: manualCombinations } = body

    if (!tenantId) {
      return NextResponse.json({ error: "Tenant ID required" }, { status: 400 })
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Get product for base price/cost
    const product = await tenantDb.product.findUnique({
      where: { id: productId }
    })

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    if (autoGenerate) {
      // Auto-generate all possible combinations from dimensions
      const dimensions = await tenantDb.productVariantDimension.findMany({
        where: { productId },
        include: {
          template: {
            include: {
              options: {
                where: { isActive: true },
                orderBy: { displayOrder: 'asc' }
              }
            }
          }
        },
        orderBy: { displayOrder: 'asc' }
      })

      if (dimensions.length === 0) {
        return NextResponse.json(
          { error: "No variant dimensions defined for this product" },
          { status: 400 }
        )
      }

      // Generate all combinations using cartesian product
      const optionSets = dimensions.map(d => d.template.options)
      const allCombinations = cartesianProduct(optionSets)

      const created = []
      for (const optionCombo of allCombinations) {
        // Generate SKU from product SKU + option values
        const optionCodes = optionCombo.map(opt => 
          opt.value.substring(0, 3).toUpperCase()
        ).join('-')
        const sku = `${product.sku}-${optionCodes}`

        // Check if combination already exists
        const existing = await tenantDb.productVariantCombination.findUnique({
          where: { sku }
        })

        if (existing) continue // Skip if already exists

        // Create combination
        const combination = await tenantDb.productVariantCombination.create({
          data: {
            productId,
            sku,
            price: product.price,
            cost: product.cost,
            stock: 0,
            options: {
              create: optionCombo.map(opt => ({
                optionId: opt.id
              }))
            }
          },
          include: {
            options: {
              include: {
                option: {
                  select: {
                    id: true,
                    value: true,
                    templateId: true,
                    template: { select: { id: true, name: true } }
                  }
                }
              }
            }
          }
        })

        created.push(combination)
      }

      return NextResponse.json({ 
        message: `Created ${created.length} combinations`,
        combinations: created 
      }, { status: 201 })
    } else {
      // Manual single combination creation
      if (!manualCombinations || manualCombinations.length === 0) {
        return NextResponse.json(
          { error: "No combinations provided" },
          { status: 400 }
        )
      }

      const created = []
      for (const combo of manualCombinations) {
        const { sku, barcode, price, cost, stock, optionIds, image } = combo

        const combination = await tenantDb.productVariantCombination.create({
          data: {
            productId,
            sku,
            barcode: barcode || null,
            price: price || product.price,
            cost: cost || product.cost,
            stock: stock || 0,
            image: image || null,
            options: {
              create: optionIds.map((optionId: string) => ({ optionId }))
            }
          },
          include: {
            options: {
              include: {
                option: {
                  select: {
                    id: true,
                    value: true,
                    templateId: true,
                    template: { select: { id: true, name: true } }
                  }
                }
              }
            }
          }
        })

        created.push(combination)
      }

      return NextResponse.json({ combinations: created }, { status: 201 })
    }
  } catch (error: any) {
    console.error("Error creating combinations:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// Helper function to generate cartesian product of arrays
function cartesianProduct<T>(arrays: T[][]): T[][] {
  if (arrays.length === 0) return [[]]
  if (arrays.length === 1) return arrays[0].map(item => [item])
  
  const [first, ...rest] = arrays
  const restProduct = cartesianProduct(rest)
  
  return first.flatMap(item =>
    restProduct.map(restItems => [item, ...restItems])
  )
}
