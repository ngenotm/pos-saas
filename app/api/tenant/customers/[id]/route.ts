import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET - Get single customer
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

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    const customer = await tenantDb.customer.findUnique({
      where: { id: (await params).id },
      include: {
        orders: {
          orderBy: {
            createdAt: 'desc',
          },
          take: 10,
        },
      },
    })

    if (!customer) {
      return NextResponse.json(
        { error: "Customer not found" },
        { status: 404 }
      )
    }

    return NextResponse.json(customer)
  } catch (error: any) {
    console.error("Error fetching customer:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch customer" },
      { status: 500 }
    )
  }
}

// PUT - Update customer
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
    const {
      tenantId: bodyTenantId,
      firstName,
      lastName,
      email,
      phone,
      address,
      city,
      state,
      zipCode,
      country,
      notes,
      isActive,
    } = body

    // Use tenantId from body or fallback to session
    const tenantId = bodyTenantId || session.user.tenantId

    if (!tenantId) {
      return NextResponse.json(
        { error: "No tenant selected" },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check if customer exists
    const existingCustomer = await tenantDb.customer.findUnique({
      where: { id: (await params).id },
    })

    if (!existingCustomer) {
      return NextResponse.json(
        { error: "Customer not found" },
        { status: 404 }
      )
    }

    // Check if email is being changed and if it's already in use
    if (email && email !== existingCustomer.email) {
      const emailExists = await tenantDb.customer.findUnique({
        where: { email },
      })

      if (emailExists) {
        return NextResponse.json(
          { error: "A customer with this email already exists" },
          { status: 400 }
        )
      }
    }

    // Update customer
    const customer = await tenantDb.customer.update({
      where: { id: (await params).id },
      data: {
        firstName,
        lastName,
        email: email || null,
        phone: phone || null,
        address: address || null,
        city: city || null,
        state: state || null,
        zipCode: zipCode || null,
        country: country || null,
        notes: notes || null,
        isActive,
      },
    })

    return NextResponse.json(customer)
  } catch (error: any) {
    console.error("Error updating customer:", error)
    return NextResponse.json(
      { error: error.message || "Failed to update customer" },
      { status: 500 }
    )
  }
}

// DELETE - Delete customer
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

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check if customer exists
    const existingCustomer = await tenantDb.customer.findUnique({
      where: { id: (await params).id },
      include: {
        orders: true,
      },
    })

    if (!existingCustomer) {
      return NextResponse.json(
        { error: "Customer not found" },
        { status: 404 }
      )
    }

    // Check if customer has orders
    if (existingCustomer.orders.length > 0) {
      return NextResponse.json(
        { error: "Cannot delete customer with existing orders. Set as inactive instead." },
        { status: 400 }
      )
    }

    // Delete customer
    await tenantDb.customer.delete({
      where: { id: (await params).id },
    })

    return NextResponse.json({ message: "Customer deleted successfully" })
  } catch (error: any) {
    console.error("Error deleting customer:", error)
    return NextResponse.json(
      { error: error.message || "Failed to delete customer" },
      { status: 500 }
    )
  }
}
