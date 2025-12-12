import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import { getTenantDb } from "@/lib/tenant-db"

// GET /api/tenant/inventory-transactions - List inventory transactions (view-only)
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const tenantId = searchParams.get("tenantId")
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "10")
    const productId = searchParams.get("productId") || ""
    const storeId = searchParams.get("storeId") || ""

    if (!tenantId) {
      return NextResponse.json({ error: "Tenant ID is required" }, { status: 400 })
    }

    const tenantDb = await getTenantDb(tenantId)
    const skip = (page - 1) * limit

    const where: any = {}
    if (productId) where.productId = productId
    if (storeId) where.storeId = storeId

    const [transactions, total] = await Promise.all([
      tenantDb.inventoryTransaction.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          product: {
            select: {
              name: true,
              sku: true,
            },
          },
          store: {
            select: {
              name: true,
            },
          },
        },
      }),
      tenantDb.inventoryTransaction.count({ where }),
    ])

    return NextResponse.json({
      transactions,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  } catch (error) {
    console.error("Error fetching inventory transactions:", error)
    return NextResponse.json({ error: "Failed to fetch inventory transactions" }, { status: 500 })
  }
}
