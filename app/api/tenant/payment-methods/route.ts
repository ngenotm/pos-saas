import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import mainPrisma from "@/lib/prisma-main"
import { TenantDatabaseManager } from "@/lib/tenant-database-manager"

// GET - Get payment methods for a tenant
export async function GET(req: Request) {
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
    const page = parseInt(searchParams.get("page") || "1")
    const limit = Math.min(parseInt(searchParams.get("limit") || "10"), 50)
    const search = searchParams.get("search") || ""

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

    // Build where clause for search
    const where = search ? {
      OR: [
        { name: { contains: search, mode: "insensitive" as const } },
      ]
    } : {}

    // Get payment methods with pagination
    const [paymentMethods, total] = await Promise.all([
      tenantClient.paymentMethod.findMany({
        where,
        orderBy: { name: "asc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      tenantClient.paymentMethod.count({ where })
    ])

    const pagination = {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    }

    return NextResponse.json({
      paymentMethods,
      pagination,
    })

  } catch (error) {
    console.error("Error fetching payment methods:", error)
    return NextResponse.json(
      { error: "Failed to fetch payment methods" },
      { status: 500 }
    )
  }
}

// POST - Create new payment method
export async function POST(req: Request) {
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

    const body = await req.json()
    const { 
      name, 
      isCash = false,
      isCashRounded = false,
      cashRoundPrecision = 0,
      cashRoundMethod = "nearest",
      isVoucher = false,
      isRounded = false,
      isActive = true 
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

    // Create payment method
    const paymentMethod = await tenantClient.paymentMethod.create({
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

    return NextResponse.json(paymentMethod, { status: 201 })

  } catch (error: any) {
    console.error("Error creating payment method:", error)
    
    if (error.code === "P2002") {
      return NextResponse.json(
        { error: "A payment method with this name already exists" },
        { status: 409 }
      )
    }

    return NextResponse.json(
      { error: "Failed to create payment method" },
      { status: 500 }
    )
  }
}