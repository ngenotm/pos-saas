import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { mainPrisma } from "@/lib/prisma-main"

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Check if user is admin
    const user = await mainPrisma.user.findUnique({
      where: { id: session.user.id },
      select: { role: true, isActive: true },
    })

    if (!user?.isActive || (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN")) {
      return NextResponse.json(
        { error: "Access denied. Admin only." },
        { status: 403 }
      )
    }

    const { searchParams } = new URL(req.url)
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "50")
    const status = searchParams.get("status")
    const tenantId = searchParams.get("tenantId")
    const search = searchParams.get("search")

    const skip = (page - 1) * limit

    // Build where clause
    const where: any = {}

    if (status) {
      where.status = status
    }

    if (tenantId) {
      where.tenantId = tenantId
    }

    if (search) {
      where.OR = [
        { orderId: { contains: search, mode: "insensitive" } },
        { tenant: { name: { contains: search, mode: "insensitive" } } },
        { tenant: { owner: { email: { contains: search, mode: "insensitive" } } } },
      ]
    }

    // Get payments with related data
    const [payments, total] = await Promise.all([
      mainPrisma.payment.findMany({
        where,
        include: {
          tenant: {
            include: {
              owner: {
                select: {
                  id: true,
                  email: true,
                  name: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      mainPrisma.payment.count({ where }),
    ])

    // Calculate statistics
    const stats = await mainPrisma.payment.groupBy({
      by: ["status"],
      _count: true,
      _sum: {
        amount: true,
      },
    })

    // Format statistics
    const statistics = {
      total: total,
      success: stats.find((s) => s.status === "SUCCESS")?._count || 0,
      pending: stats.find((s) => s.status === "PENDING")?._count || 0,
      failed: stats.find((s) => s.status === "FAILED")?._count || 0,
      totalRevenue:
        stats.find((s) => s.status === "SUCCESS")?._sum.amount?.toNumber() || 0,
    }

    return NextResponse.json({
      payments,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      statistics,
    })
  } catch (error: any) {
    console.error("Error fetching admin payments:", error)
    return NextResponse.json(
      { error: "Failed to fetch payments", details: error.message },
      { status: 500 }
    )
  }
}
