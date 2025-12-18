import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { mainPrisma } from "@/lib/prisma-main"

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const { id } = await params

    // Get payment with all related data
    const payment = await mainPrisma.payment.findUnique({
      where: { id },
      include: {
        tenant: {
          include: {
            owner: {
              select: {
                id: true,
                email: true,
                name: true,
                createdAt: true,
              },
            },
            subscriptions: {
              orderBy: { createdAt: "desc" },
              take: 1,
            },
          },
        },
      },
    })

    if (!payment) {
      return NextResponse.json({ error: "Payment not found" }, { status: 404 })
    }

    return NextResponse.json({ payment })
  } catch (error: any) {
    console.error("Error fetching payment details:", error)
    return NextResponse.json(
      { error: "Failed to fetch payment details", details: error.message },
      { status: 500 }
    )
  }
}
