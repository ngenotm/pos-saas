import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET /api/tenant/loyalty-tiers
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const tenantId = searchParams.get("tenantId") || session.user.tenantId
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "10")
    const search = searchParams.get("search") || ""

    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)
    const skip = (page - 1) * limit

    const where: any = {}
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ]
    }

    const [tiers, total] = await Promise.all([
      tenantDb.loyaltyTier.findMany({
        where,
        skip,
        take: limit,
        orderBy: { sortOrder: "asc" },
      }),
      tenantDb.loyaltyTier.count({ where }),
    ])

    return NextResponse.json({
      tiers,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  } catch (error) {
    console.error("Error fetching loyalty tiers:", error)
    return NextResponse.json({ error: "Failed to fetch loyalty tiers" }, { status: 500 })
  }
}

// POST /api/tenant/loyalty-tiers
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { tenantId, ...data } = body
    const finalTenantId = tenantId || session.user.tenantId

    if (!finalTenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    const tenantDb = await getTenantClient(session.user.id, finalTenantId)
    const tier = await tenantDb.loyaltyTier.create({ data })

    return NextResponse.json(tier, { status: 201 })
  } catch (error: any) {
    console.error("Error creating loyalty tier:", error)
    return NextResponse.json({ error: error.message || "Failed to create loyalty tier" }, { status: 500 })
  }
}
