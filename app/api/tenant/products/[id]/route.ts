import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET - Get single product
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get("tenantId") || session.user.tenantId
    
    if (!tenantId) {
      return NextResponse.json(
        { error: "No tenant selected" },
        { status: 400 }
      )
    }

    const { id } = await params
    const tenantDb = await getTenantClient(session.user.id, tenantId)

    const product = await tenantDb.product.findUnique({
      where: { id: id },
      include: {
        category: true,
        productTaxes: {
          include: {
            tax: true
          }
        },
        variantDimensions: {
          include: {
            template: {
              select: {
                id: true,
                name: true,
                description: true,
              },
            },
          },
          orderBy: {
            displayOrder: 'asc',
          },
        },
        variantCombinations: {
          include: {
            options: {
              include: {
                option: {
                  select: {
                    id: true,
                    value: true,
                    displayOrder: true,
                  },
                },
              },
            },
          },
          orderBy: {
            createdAt: 'asc',
          },
        },
      },
    })

    if (!product) {
      return NextResponse.json(
        { error: "Product not found" },
        { status: 404 }
      )
    }

    return NextResponse.json(product)
  } catch (error: any) {
    console.error("Error fetching product:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch product" },
      { status: 500 }
    )
  }
}

// PUT - Update product
export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const body = await req.json()
    const { tenantId, taxIds, ...productData } = body

    if (!tenantId) {
      return NextResponse.json(
        { error: "Tenant ID is required" },
        { status: 400 }
      )
    }

    const { id } = await params
    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check if product exists
    const existingProduct = await tenantDb.product.findUnique({
      where: { id: id },
    })

    if (!existingProduct) {
      return NextResponse.json(
        { error: "Product not found" },
        { status: 404 }
      )
    }

    // Handle tax relationships update if provided
    if (taxIds !== undefined) {
      // Remove existing tax relationships
      await tenantDb.productTax.deleteMany({
        where: { productId: id }
      })

      // Add new tax relationships if any
      if (Array.isArray(taxIds) && taxIds.length > 0) {
        await tenantDb.productTax.createMany({
          data: taxIds.map((taxId: string) => ({
            productId: id,
            taxId: taxId
          }))
        })
      }
    }

    // Update product
    const product = await tenantDb.product.update({
      where: { id: id },
      data: {
        ...productData,
        price: productData.price ? parseFloat(productData.price) : undefined,
        cost: productData.cost ? parseFloat(productData.cost) : undefined,
        compareAtPrice: productData.compareAtPrice ? parseFloat(productData.compareAtPrice) : undefined,
        stock: productData.stock !== undefined ? parseInt(productData.stock) : undefined,
        lowStockThreshold: productData.lowStockThreshold !== undefined ? parseInt(productData.lowStockThreshold) : undefined,
        weight: productData.weight ? parseFloat(productData.weight) : undefined,
      },
      include: {
        category: true,
        productTaxes: {
          include: {
            tax: true
          }
        }
      },
    })

    return NextResponse.json(product)
  } catch (error: any) {
    console.error("Error updating product:", error)
    return NextResponse.json(
      { error: error.message || "Failed to update product" },
      { status: 500 }
    )
  }
}

// DELETE - Delete product
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get("tenantId") || session.user.tenantId
    
    if (!tenantId) {
      return NextResponse.json(
        { error: "No tenant selected" },
        { status: 400 }
      )
    }

    const { id } = await params
    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check if product exists
    const existingProduct = await tenantDb.product.findUnique({
      where: { id: id },
    })

    if (!existingProduct) {
      return NextResponse.json(
        { error: "Product not found" },
        { status: 404 }
      )
    }

    // Delete product
    await tenantDb.product.delete({
      where: { id: id },
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Error deleting product:", error)
    return NextResponse.json(
      { error: error.message || "Failed to delete product" },
      { status: 500 }
    )
  }
}
