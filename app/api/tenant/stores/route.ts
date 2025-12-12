import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"
import mainPrisma from "@/lib/prisma-main"
import { canAddStore } from "@/lib/plan-limits"

// GET - List stores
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
    const tenantId = searchParams.get("tenantId")
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "10")
    const search = searchParams.get("search") || ""

    if (!tenantId) {
      return NextResponse.json(
        { error: "Tenant ID is required" },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check if request wants to bypass employee store filtering (for admin purposes)
    const bypassFilter = searchParams.get("bypassFilter") === "true"

    // Get employee to check allowed stores (unless bypassing)
    let employee = null
    if (!bypassFilter) {
      employee = await tenantDb.employee.findUnique({
        where: { userId: session.user.id },
        select: { allowedStoreIds: true }
      })
    }

    // Build where clause with search and store access filter
    let where: any = {}
    
    // Add search filter if provided
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" as const } },
        { city: { contains: search, mode: "insensitive" as const } },
        { email: { contains: search, mode: "insensitive" as const } },
      ]
    }

    // Apply store access filter (unless bypassing for admin)
    // If allowedStoreIds is empty array or null, user can see all stores
    // Otherwise, filter to only allowed stores
    if (!bypassFilter && employee?.allowedStoreIds && employee.allowedStoreIds.length > 0) {
      where.id = { in: employee.allowedStoreIds }
    }

    const [stores, total] = await Promise.all([
      tenantDb.store.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      tenantDb.store.count({ where }),
    ])

    return NextResponse.json({
      stores,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    })
  } catch (error: any) {
    console.error("Error fetching stores:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch stores" },
      { status: 500 }
    )
  }
}

// POST - Create store
export async function POST(req: Request) {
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
    } = body

    if (!tenantId) {
      return NextResponse.json(
        { error: "Tenant ID is required" },
        { status: 400 }
      )
    }

    if (!name) {
      return NextResponse.json(
        { error: "Store name is required" },
        { status: 400 }
      )
    }

    // Get tenant info to check plan limits
    const tenant = await mainPrisma.tenant.findUnique({
      where: { id: tenantId },
      select: { plan: true },
    })

    if (!tenant) {
      return NextResponse.json(
        { error: "Tenant not found" },
        { status: 404 }
      )
    }

    // Get tenant database client
    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check current store count
    const storeCount = await tenantDb.store.count()

    // Check if tenant can add more stores
    const limitCheck = canAddStore(tenant.plan, storeCount)
    if (!limitCheck.allowed) {
      return NextResponse.json(
        { 
          error: limitCheck.message,
          limit: limitCheck.limit,
          current: limitCheck.current,
        },
        { status: 403 }
      )
    }

    const store = await tenantDb.store.create({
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
      },
    })

    return NextResponse.json(store, { status: 201 })
  } catch (error: any) {
    console.error("Error creating store:", error)
    return NextResponse.json(
      { error: error.message || "Failed to create store" },
      { status: 500 }
    )
  }
}
