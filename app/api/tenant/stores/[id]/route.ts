import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET - Get store by ID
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
    const tenantId = searchParams.get("tenantId")

    if (!tenantId) {
      return NextResponse.json(
        { error: "Tenant ID is required" },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    const store = await tenantDb.store.findUnique({
      where: { id: (await params).id },
    })

    if (!store) {
      return NextResponse.json(
        { error: "Store not found" },
        { status: 404 }
      )
    }

    return NextResponse.json(store)
  } catch (error: any) {
    console.error("Error fetching store:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch store" },
      { status: 500 }
    )
  }
}

// PUT - Update store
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
      tenantId,
      name,
      address,
      city,
      state,
      zipCode,
      country,
      phone,
      email,
      taxRate,
      isActive,
    } = body

    if (!tenantId) {
      return NextResponse.json(
        { error: "Tenant ID is required" },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    const store = await tenantDb.store.update({
      where: { id: (await params).id },
      data: {
        name,
        address: address || null,
        city: city || null,
        state: state || null,
        zipCode: zipCode || null,
        country: country || null,
        phone: phone || null,
        email: email || null,
        taxRate: taxRate ? parseFloat(taxRate) : null,
        isActive: isActive ?? true,
      },
    })

    return NextResponse.json(store)
  } catch (error: any) {
    console.error("Error updating store:", error)
    return NextResponse.json(
      { error: error.message || "Failed to update store" },
      { status: 500 }
    )
  }
}

// DELETE - Delete store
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
    const tenantId = searchParams.get("tenantId")

    if (!tenantId) {
      return NextResponse.json(
        { error: "Tenant ID is required" },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check if store has orders
    const orderCount = await tenantDb.order.count({
      where: { storeId: (await params).id },
    })

    if (orderCount > 0) {
      return NextResponse.json(
        { error: "Cannot delete store with existing orders. Deactivate it instead." },
        { status: 400 }
      )
    }

    await tenantDb.store.delete({
      where: { id: (await params).id },
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Error deleting store:", error)
    return NextResponse.json(
      { error: error.message || "Failed to delete store" },
      { status: 500 }
    )
  }
}
