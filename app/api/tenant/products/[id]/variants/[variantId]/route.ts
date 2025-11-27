import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET - Get a specific variant
export async function GET(
  req: Request,
  { params }: { params: Promise<{ productId: string; variantId: string }> }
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

    const { productId, variantId } = await params
    const tenantDb = await getTenantClient(session.user.id, tenantId)

    const variant = await tenantDb.productVariant.findFirst({
      where: {
        id: variantId,
        productId: productId,
      },
      include: {
        items: {
          orderBy: { displayOrder: 'asc' },
        },
      },
    })

    if (!variant) {
      return NextResponse.json(
        { error: "Variant not found" },
        { status: 404 }
      )
    }

    return NextResponse.json(variant)
  } catch (error) {
    console.error("Error fetching variant:", error)
    return NextResponse.json(
      { error: "Failed to fetch variant" },
      { status: 500 }
    )
  }
}

// PUT - Update a variant
export async function PUT(
  req: Request,
  { params }: { params: Promise<{ productId: string; variantId: string }> }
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
    const { tenantId, name, displayOrder, isRequired, isActive, items } = body

    if (!tenantId) {
      return NextResponse.json(
        { error: "Tenant ID is required" },
        { status: 400 }
      )
    }

    if (!name || !name.trim()) {
      return NextResponse.json(
        { error: "Variant name is required" },
        { status: 400 }
      )
    }

    if (!items || items.length === 0) {
      return NextResponse.json(
        { error: "At least one variant option is required" },
        { status: 400 }
      )
    }

    const { productId, variantId } = await params
    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check if variant exists
    const existingVariant = await tenantDb.productVariant.findFirst({
      where: {
        id: variantId,
        productId: productId,
      },
    })

    if (!existingVariant) {
      return NextResponse.json(
        { error: "Variant not found" },
        { status: 404 }
      )
    }

    // Delete existing items and create new ones
    // This is simpler than trying to match and update individual items
    await tenantDb.productVariantItem.deleteMany({
      where: {
        variantId: variantId,
      },
    })

    // Update variant with new items
    const variant = await tenantDb.productVariant.update({
      where: {
        id: variantId,
      },
      data: {
        name: name.trim(),
        displayOrder: displayOrder || 0,
        isRequired: isRequired || false,
        isActive: isActive !== false,
        items: {
          create: items.map((item: any) => ({
            value: item.value.trim(),
            priceAdjustment: item.priceAdjustment || 0,
            sku: item.sku?.trim() || null,
            stock: item.stock !== undefined ? item.stock : null,
            displayOrder: item.displayOrder || 0,
            isActive: item.isActive !== false,
          })),
        },
      },
      include: {
        items: {
          orderBy: { displayOrder: 'asc' },
        },
      },
    })

    return NextResponse.json(variant)
  } catch (error) {
    console.error("Error updating variant:", error)
    return NextResponse.json(
      { error: "Failed to update variant" },
      { status: 500 }
    )
  }
}

// DELETE - Delete a variant
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ productId: string; variantId: string }> }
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

    const { productId, variantId } = await params
    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check if variant exists
    const variant = await tenantDb.productVariant.findFirst({
      where: {
        id: variantId,
        productId: productId,
      },
    })

    if (!variant) {
      return NextResponse.json(
        { error: "Variant not found" },
        { status: 404 }
      )
    }

    // Delete variant (items will cascade delete)
    await tenantDb.productVariant.delete({
      where: {
        id: variantId,
      },
    })

    return NextResponse.json(
      { message: "Variant deleted successfully" },
      { status: 200 }
    )
  } catch (error) {
    console.error("Error deleting variant:", error)
    return NextResponse.json(
      { error: "Failed to delete variant" },
      { status: 500 }
    )
  }
}
