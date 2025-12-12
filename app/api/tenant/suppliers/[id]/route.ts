import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"
import { z } from "zod"

const updateSupplierSchema = z.object({
  name: z.string()
    .min(2, { message: "Supplier name must be at least 2 characters" })
    .max(100, { message: "Supplier name must not exceed 100 characters" })
    .trim(),
  email: z.string().email({ message: "Invalid email address" }).optional().nullable(),
  phone: z.string().max(20, { message: "Phone must not exceed 20 characters" }).optional().nullable(),
  address: z.string().max(255, { message: "Address must not exceed 255 characters" }).optional().nullable(),
  city: z.string().max(100, { message: "City must not exceed 100 characters" }).optional().nullable(),
  state: z.string().max(100, { message: "State must not exceed 100 characters" }).optional().nullable(),
  zipCode: z.string().max(20, { message: "Zip code must not exceed 20 characters" }).optional().nullable(),
  country: z.string().max(100, { message: "Country must not exceed 100 characters" }).optional().nullable(),
  taxId: z.string().max(50, { message: "Tax ID must not exceed 50 characters" }).optional().nullable(),
  registrationNo: z.string().max(50, { message: "Registration number must not exceed 50 characters" }).optional().nullable(),
  paymentTerms: z.string().max(100, { message: "Payment terms must not exceed 100 characters" }).optional().nullable(),
  creditLimit: z.coerce.number().min(0, { message: "Credit limit must be 0 or greater" }).optional().nullable(),
  notes: z.string().optional().nullable(),
  isActive: z.boolean().optional().default(true),
})

// GET - Get specific supplier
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

    const supplier = await tenantDb.supplier.findUnique({
      where: { id: (await params).id },
      include: {
        bills: {
          select: {
            id: true,
            billNumber: true,
            billDate: true,
            dueDate: true,
            total: true,
            balanceDue: true,
            status: true,
          },
          orderBy: { billDate: 'desc' },
          take: 10, // Latest 10 bills
        },
        purchaseOrders: {
          select: {
            id: true,
            poNumber: true,
            orderDate: true,
            expectedDate: true,
            total: true,
            status: true,
          },
          orderBy: { orderDate: 'desc' },
          take: 10, // Latest 10 POs
        },
      }
    })

    if (!supplier) {
      return NextResponse.json({ error: "Supplier not found" }, { status: 404 })
    }

    // Calculate statistics
    const totalBills = await tenantDb.bill.count({
      where: { supplierId: (await params).id }
    })

    const totalPurchaseOrders = await tenantDb.purchaseOrder.count({
      where: { supplierId: (await params).id }
    })

    const totalOutstanding = await tenantDb.bill.aggregate({
      where: {
        supplierId: (await params).id,
        status: { in: ['DRAFT', 'RECEIVED', 'PARTIALLY_PAID', 'OVERDUE'] }
      },
      _sum: { balanceDue: true }
    })

    const supplierWithStats = {
      ...supplier,
      _stats: {
        totalBills,
        totalPurchaseOrders,
        totalOutstanding: totalOutstanding._sum?.balanceDue || 0,
      }
    }

    return NextResponse.json({ supplier: supplierWithStats })

  } catch (error) {
    console.error("Error fetching supplier:", error)
    return NextResponse.json(
      { error: "Failed to fetch supplier" },
      { status: 500 }
    )
  }
}

// PATCH - Update supplier
export async function PATCH(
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

    // Check if supplier exists
    const existingSupplier = await tenantDb.supplier.findUnique({
      where: { id: (await params).id }
    })

    if (!existingSupplier) {
      return NextResponse.json({ error: "Supplier not found" }, { status: 404 })
    }

    // Validate the request body
    const validatedData = updateSupplierSchema.parse(body)

    // Check if the new name conflicts with existing suppliers (excluding current supplier)
    if (validatedData.name !== existingSupplier.name) {
      const nameConflict = await tenantDb.supplier.findFirst({
        where: {
          name: validatedData.name,
          id: { not: (await params).id }
        }
      })

      if (nameConflict) {
        return NextResponse.json(
          { error: "A supplier with this name already exists" },
          { status: 400 }
        )
      }
    }

    // Update the supplier
    const updatedSupplier = await tenantDb.supplier.update({
      where: { id: (await params).id },
      data: validatedData,
    })

    return NextResponse.json({ supplier: updatedSupplier })

  } catch (error) {
    console.error("Error updating supplier:", error)
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Validation failed", details: error.issues },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { error: "Failed to update supplier" },
      { status: 500 }
    )
  }
}

// DELETE - Delete supplier
export async function DELETE(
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

    // Check if supplier exists
    const existingSupplier = await tenantDb.supplier.findUnique({
      where: { id: (await params).id }
    })

    if (!existingSupplier) {
      return NextResponse.json({ error: "Supplier not found" }, { status: 404 })
    }

    // Check if supplier has any bills
    const billCount = await tenantDb.bill.count({
      where: { supplierId: (await params).id }
    })

    if (billCount > 0) {
      return NextResponse.json(
        { error: "Cannot delete supplier with existing bills. Please archive instead by setting isActive to false." },
        { status: 400 }
      )
    }

    // Check if supplier has any purchase orders
    const poCount = await tenantDb.purchaseOrder.count({
      where: { supplierId: (await params).id }
    })

    if (poCount > 0) {
      return NextResponse.json(
        { error: "Cannot delete supplier with existing purchase orders. Please archive instead by setting isActive to false." },
        { status: 400 }
      )
    }

    // Delete the supplier
    await tenantDb.supplier.delete({
      where: { id: (await params).id }
    })

    return NextResponse.json(
      { message: "Supplier deleted successfully" },
      { status: 200 }
    )

  } catch (error) {
    console.error("Error deleting supplier:", error)
    return NextResponse.json(
      { error: "Failed to delete supplier" },
      { status: 500 }
    )
  }
}
