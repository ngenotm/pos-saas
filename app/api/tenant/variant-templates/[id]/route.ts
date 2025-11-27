import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET /api/tenant/variant-templates/[id] - Get a single variant template with options
export async function GET(
  request: NextRequest,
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

    const { id } = await params
    const { searchParams } = new URL(request.url)
    const tenantId = searchParams.get("tenantId") || session.user.tenantId

    if (!tenantId) {
      return NextResponse.json(
        { error: "Tenant ID is required" },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    const template = await tenantDb.variantTemplate.findUnique({
      where: { id },
      include: {
        options: {
          orderBy: {
            displayOrder: "asc",
          },
        },
      },
    })

    if (!template) {
      return NextResponse.json(
        { error: "Variant template not found" },
        { status: 404 }
      )
    }

    return NextResponse.json(template)
  } catch (error) {
    console.error("Error fetching variant template:", error)
    return NextResponse.json(
      { error: "Failed to fetch variant template" },
      { status: 500 }
    )
  }
}

// PUT /api/tenant/variant-templates/[id] - Update a variant template and its options
export async function PUT(
  request: NextRequest,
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

    const { id } = await params
    const body = await request.json()
    const { tenantId, name, description, isActive, displayOrder, options } = body

    const actualTenantId = tenantId || session.user.tenantId

    if (!actualTenantId) {
      return NextResponse.json(
        { error: "Tenant ID is required" },
        { status: 400 }
      )
    }

    if (!name?.trim()) {
      return NextResponse.json(
        { error: "Template name is required" },
        { status: 400 }
      )
    }

    if (!options || !Array.isArray(options) || options.length === 0) {
      return NextResponse.json(
        { error: "At least one option is required" },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, actualTenantId)

    // Check if template exists
    const existing = await tenantDb.variantTemplate.findUnique({
      where: { id },
      include: { options: true },
    })

    if (!existing) {
      return NextResponse.json(
        { error: "Variant template not found" },
        { status: 404 }
      )
    }

    // Delete existing options and create new ones (simpler than update logic)
    await tenantDb.variantOption.deleteMany({
      where: { templateId: id },
    })

    // Update template with new options
    const template = await tenantDb.variantTemplate.update({
      where: { id },
      data: {
        name: name.trim(),
        description: description?.trim() || null,
        isActive: isActive !== false,
        displayOrder: displayOrder || 0,
        options: {
          create: options.map((option: any, index: number) => ({
            value: option.value.trim(),
            displayOrder: option.displayOrder ?? index,
            isActive: option.isActive !== false,
          })),
        },
      },
      include: {
        options: {
          orderBy: {
            displayOrder: "asc",
          },
        },
      },
    })

    return NextResponse.json(template)
  } catch (error) {
    console.error("Error updating variant template:", error)
    return NextResponse.json(
      { error: "Failed to update variant template" },
      { status: 500 }
    )
  }
}

// DELETE /api/tenant/variant-templates/[id] - Delete a variant template
export async function DELETE(
  request: NextRequest,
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

    const { id } = await params
    const { searchParams } = new URL(request.url)
    const tenantId = searchParams.get("tenantId") || session.user.tenantId

    if (!tenantId) {
      return NextResponse.json(
        { error: "Tenant ID is required" },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check if template is used by any products
    const productsUsingTemplate = await tenantDb.productVariantDimension.count({
      where: { templateId: id },
    })

    if (productsUsingTemplate > 0) {
      return NextResponse.json(
        { 
          error: "Cannot delete template", 
          message: `This template is currently used by ${productsUsingTemplate} product(s)` 
        },
        { status: 400 }
      )
    }

    // Delete options first (cascade should handle this, but being explicit)
    await tenantDb.variantOption.deleteMany({
      where: { templateId: id },
    })

    // Delete template
    await tenantDb.variantTemplate.delete({
      where: { id },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting variant template:", error)
    return NextResponse.json(
      { error: "Failed to delete variant template" },
      { status: 500 }
    )
  }
}
