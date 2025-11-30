import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import mainPrisma from "@/lib/prisma-main"
import { TenantDatabaseManager } from "@/lib/tenant-database-manager"

// GET - Get specific payment method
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

    const { id } = await params
    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get("tenantId") || session.user.tenantId

    if (!tenantId) {
      return NextResponse.json(
        { error: "No tenant selected" },
        { status: 400 }
      )
    }

    // Get tenant to verify access and get database URL
    const tenant = await mainPrisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        name: true,
        ownerId: true,
        databaseUrl: true,
      },
    })

    if (!tenant) {
      return NextResponse.json(
        { error: "Tenant not found" },
        { status: 404 }
      )
    }

    // Verify user has access to this tenant
    if (tenant.ownerId !== session.user.id) {
      return NextResponse.json(
        { error: "Unauthorized: You don't own this tenant" },
        { status: 403 }
      )
    }

    // Get tenant database client
    const tenantClient = TenantDatabaseManager.getTenantClient(
      tenant.databaseUrl,
      tenantId
    )

    const paymentMethod = await tenantClient.paymentMethod.findUnique({
      where: { id },
    })

    if (!paymentMethod) {
      return NextResponse.json(
        { error: "Payment method not found" },
        { status: 404 }
      )
    }

    return NextResponse.json(paymentMethod)

  } catch (error) {
    console.error("Error fetching payment method:", error)
    return NextResponse.json(
      { error: "Failed to fetch payment method" },
      { status: 500 }
    )
  }
}

// PUT - Update payment method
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

    const { id } = await params
    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get("tenantId") || session.user.tenantId

    if (!tenantId) {
      return NextResponse.json(
        { error: "No tenant selected" },
        { status: 400 }
      )
    }

    const body = await req.json()
    const { 
      name, 
      isCash,
      isCashRounded,
      cashRoundPrecision,
      cashRoundMethod,
      isVoucher,
      isRounded,
      isActive 
    } = body

    // Validate required fields
    if (!name?.trim()) {
      return NextResponse.json(
        { error: "Payment method name is required" },
        { status: 400 }
      )
    }

    // Get tenant to verify access and get database URL
    const tenant = await mainPrisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        name: true,
        ownerId: true,
        databaseUrl: true,
      },
    })

    if (!tenant) {
      return NextResponse.json(
        { error: "Tenant not found" },
        { status: 404 }
      )
    }

    // Verify user has access to this tenant
    if (tenant.ownerId !== session.user.id) {
      return NextResponse.json(
        { error: "Unauthorized: You don't own this tenant" },
        { status: 403 }
      )
    }

    // Get tenant database client
    const tenantClient = TenantDatabaseManager.getTenantClient(
      tenant.databaseUrl,
      tenantId
    )

    // Check if payment method exists
    const existingPaymentMethod = await tenantClient.paymentMethod.findUnique({
      where: { id },
    })

    if (!existingPaymentMethod) {
      return NextResponse.json(
        { error: "Payment method not found" },
        { status: 404 }
      )
    }

    // Update payment method
    const paymentMethod = await tenantClient.paymentMethod.update({
      where: { id },
      data: {
        name: name.trim(),
        isCash,
        isCashRounded,
        cashRoundPrecision,
        cashRoundMethod,
        isVoucher,
        isRounded,
        isActive,
      },
    })

    return NextResponse.json(paymentMethod)

  } catch (error: any) {
    console.error("Error updating payment method:", error)
    
    if (error.code === "P2002") {
      return NextResponse.json(
        { error: "A payment method with this name already exists" },
        { status: 409 }
      )
    }

    return NextResponse.json(
      { error: "Failed to update payment method" },
      { status: 500 }
    )
  }
}

// DELETE - Delete payment method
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

    const { id } = await params
    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get("tenantId") || session.user.tenantId

    if (!tenantId) {
      return NextResponse.json(
        { error: "No tenant selected" },
        { status: 400 }
      )
    }

    // Get tenant to verify access and get database URL
    const tenant = await mainPrisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        name: true,
        ownerId: true,
        databaseUrl: true,
      },
    })

    if (!tenant) {
      return NextResponse.json(
        { error: "Tenant not found" },
        { status: 404 }
      )
    }

    // Verify user has access to this tenant
    if (tenant.ownerId !== session.user.id) {
      return NextResponse.json(
        { error: "Unauthorized: You don't own this tenant" },
        { status: 403 }
      )
    }

    // Get tenant database client
    const tenantClient = TenantDatabaseManager.getTenantClient(
      tenant.databaseUrl,
      tenantId
    )

    // Check if payment method exists
    const existingPaymentMethod = await tenantClient.paymentMethod.findUnique({
      where: { id },
    })

    if (!existingPaymentMethod) {
      return NextResponse.json(
        { error: "Payment method not found" },
        { status: 404 }
      )
    }

    // Check if payment method is being used in payments
    const paymentCount = await tenantClient.payment.count({
      where: { paymentMethodId: id },
    })

    if (paymentCount > 0) {
      return NextResponse.json(
        { error: `Cannot delete payment method. It is being used in ${paymentCount} payment(s).` },
        { status: 400 }
      )
    }

    // Delete payment method
    await tenantClient.paymentMethod.delete({
      where: { id },
    })

    return NextResponse.json({ message: "Payment method deleted successfully" })

  } catch (error: any) {
    console.error("Error deleting payment method:", error)
    
    if (error.code === "P2003") {
      return NextResponse.json(
        { error: "Cannot delete payment method because it is being used" },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { error: "Failed to delete payment method" },
      { status: 500 }
    )
  }
}