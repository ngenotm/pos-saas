import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; combinationId: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const resolvedParams = await params
    const { id: productId, combinationId } = resolvedParams

    const { searchParams } = new URL(request.url)
    const tenantId = searchParams.get("tenantId") || session.user.tenantId

    if (!tenantId) {
      return NextResponse.json(
        { error: "Tenant ID is required" },
        { status: 400 }
      )
    }

    const body = await request.json()
    const { sku, barcode, price, cost, stock, isActive } = body

    // Validate required fields
    if (!sku || price === undefined) {
      return NextResponse.json(
        { error: "SKU and price are required" },
        { status: 400 }
      )
    }

    const prisma = await getTenantClient(session.user.id, tenantId)

    // Check if combination exists
    const existing = await prisma.productVariantCombination.findUnique({
      where: { id: combinationId },
    })

    if (!existing) {
      return NextResponse.json(
        { error: "Combination not found" },
        { status: 404 }
      )
    }

    // Check if SKU is already used by another combination
    if (sku !== existing.sku) {
      const skuExists = await prisma.productVariantCombination.findFirst({
        where: {
          productId,
          sku,
          id: { not: combinationId },
        },
      })

      if (skuExists) {
        return NextResponse.json(
          { error: "SKU already exists for this product" },
          { status: 400 }
        )
      }
    }

    // Update the combination
    const updated = await prisma.productVariantCombination.update({
      where: { id: combinationId },
      data: {
        sku,
        barcode: barcode || null,
        price: parseFloat(price),
        cost: cost ? parseFloat(cost) : null,
        stock: parseInt(stock) || 0,
        isActive: isActive !== undefined ? isActive : existing.isActive,
      },
      include: {
        options: {
          include: {
            option: {
              include: {
                template: true,
              },
            },
          },
        },
      },
    })

    return NextResponse.json(updated)
  } catch (error) {
    console.error("Error updating combination:", error)
    return NextResponse.json(
      { error: "Failed to update combination" },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; combinationId: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const resolvedParams = await params
    const { combinationId } = resolvedParams

    const { searchParams } = new URL(request.url)
    const tenantId = searchParams.get("tenantId") || session.user.tenantId

    if (!tenantId) {
      return NextResponse.json(
        { error: "Tenant ID is required" },
        { status: 400 }
      )
    }

    const prisma = await getTenantClient(session.user.id, tenantId)

    // Check if combination exists
    const existing = await prisma.productVariantCombination.findUnique({
      where: { id: combinationId },
    })

    if (!existing) {
      return NextResponse.json(
        { error: "Combination not found" },
        { status: 404 }
      )
    }

    // Delete the combination (cascade will handle combination options)
    await prisma.productVariantCombination.delete({
      where: { id: combinationId },
    })

    return NextResponse.json({ message: "Combination deleted successfully" })
  } catch (error) {
    console.error("Error deleting combination:", error)
    return NextResponse.json(
      { error: "Failed to delete combination" },
      { status: 500 }
    )
  }
}
