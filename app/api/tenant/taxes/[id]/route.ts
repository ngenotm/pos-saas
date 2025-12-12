import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"
import { z } from "zod"

const updateTaxSchema = z.object({
  name: z.string()
    .min(2, { message: "Tax name must be at least 2 characters" })
    .max(50, { message: "Tax name must not exceed 50 characters" })
    .trim(),
  amount: z.coerce.number()
    .min(0, { message: "Amount must be 0 or greater" })
    .max(100, { message: "Amount must not exceed 100%" }),
  type: z.enum(['INCLUDE', 'EXCLUDE'], {
    message: "Please select a tax type",
  }),
  isActive: z.boolean().optional().default(true),
})

// GET - Get specific tax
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

    const tax = await tenantDb.tax.findUnique({
      where: { id: (await params).id },
      include: {
        store: {
          select: { id: true, name: true }
        }
      }
    })

    if (!tax) {
      return NextResponse.json({ error: "Tax not found" }, { status: 404 })
    }

    return NextResponse.json({ tax })

  } catch (error) {
    console.error("Error fetching tax:", error)
    return NextResponse.json(
      { error: "Failed to fetch tax" },
      { status: 500 }
    )
  }
}

// PUT - Update tax
export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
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

    // Check if tax exists
    const existingTax = await tenantDb.tax.findUnique({
      where: { id: (await params).id }
    })

    if (!existingTax) {
      return NextResponse.json({ error: "Tax not found" }, { status: 404 })
    }

    // Validate the request body
    const validatedData = updateTaxSchema.parse(body)

    // Check if the new name conflicts with existing taxes (excluding current tax)
    if (validatedData.name !== existingTax.name) {
      const nameConflict = await tenantDb.tax.findFirst({
        where: {
          name: validatedData.name,
          storeId: existingTax.storeId,
          id: { not: (await params).id }
        }
      })

      if (nameConflict) {
        return NextResponse.json(
          { error: "A tax with this name already exists for this store" },
          { status: 400 }
        )
      }
    }

    // Update the tax
    const updatedTax = await tenantDb.tax.update({
      where: { id: (await params).id },
      data: {
        name: validatedData.name,
        amount: validatedData.amount,
        type: validatedData.type,
        isActive: validatedData.isActive,
      }
    })

    return NextResponse.json({ tax: updatedTax })

  } catch (error) {
    console.error("Error updating tax:", error)
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Validation failed", details: error.issues },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { error: "Failed to update tax" },
      { status: 500 }
    )
  }
}

// DELETE - Delete tax
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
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

    // Check if tax exists
    const existingTax = await tenantDb.tax.findUnique({
      where: { id: (await params).id }
    })

    if (!existingTax) {
      return NextResponse.json({ error: "Tax not found" }, { status: 404 })
    }

    // Check if tax is being used in any product-tax relationships
    const productTaxCount = await tenantDb.productTax.count({
      where: { taxId: (await params).id }
    })

    if (productTaxCount > 0) {
      return NextResponse.json(
        { 
          error: `Cannot delete tax. It is currently applied to ${productTaxCount} product(s). Please remove the tax from all products first.` 
        },
        { status: 400 }
      )
    }

    // Delete the tax
    await tenantDb.tax.delete({
      where: { id: (await params).id }
    })

    return NextResponse.json({ message: "Tax deleted successfully" })

  } catch (error) {
    console.error("Error deleting tax:", error)
    return NextResponse.json(
      { error: "Failed to delete tax" },
      { status: 500 }
    )
  }
}