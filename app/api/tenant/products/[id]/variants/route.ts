import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET - Get all variants for a product
export async function GET(
  req: Request,
  { params }: { params: Promise<{ productId: string }> }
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

    const { productId } = await params
    const tenantDb = await getTenantClient(session.user.id, tenantId)

    const variants = await tenantDb.productVariant.findMany({
      where: {
        productId: productId,
      },
      include: {
        items: {
          orderBy: { displayOrder: 'asc' },
        },
      },
      orderBy: { displayOrder: 'asc' },
    })

    return NextResponse.json({ variants })
  } catch (error) {
    console.error("Error fetching variants:", error)
    return NextResponse.json(
      { error: "Failed to fetch variants" },
      { status: 500 }
    )
  }
}

// POST - Create a new variant for a product
export async function POST(
  req: Request,
  { params }: { params: Promise<{ productId: string }> }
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

    const { productId } = await params
    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check if product exists
    const product = await tenantDb.product.findUnique({
      where: { id: productId },
    })

    if (!product) {
      return NextResponse.json(
        { error: "Product not found" },
        { status: 404 }
      )
    }

    // Create variant with items
    const variant = await tenantDb.productVariant.create({
      data: {
        productId: productId,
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
        items: true,
      },
    })

    return NextResponse.json(variant, { status: 201 })
  } catch (error) {
    console.error("Error creating variant:", error)
    return NextResponse.json(
      { error: "Failed to create variant" },
      { status: 500 }
    )
  }
}
