import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET - Get summary/report for a specific cash drawer session
export async function GET(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const { id } = params

    // Get tenant from session
    const tenantId = session.user.tenantId
    
    if (!tenantId) {
      return NextResponse.json(
        { error: "No tenant selected" },
        { status: 400 }
      )
    }

    // Get tenant database client
    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Get the session with full details
    const drawerSession = await tenantDb.cashDrawerSession.findUnique({
      where: { id },
      include: {
        store: {
          select: {
            id: true,
            name: true,
          },
        },
        posDevice: {
          select: {
            id: true,
            deviceCode: true,
            deviceName: true,
          },
        },
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        actions: {
          orderBy: {
            createdAt: 'asc',
          },
        },
      },
    })

    if (!drawerSession) {
      return NextResponse.json(
        { error: "Cash drawer session not found" },
        { status: 404 }
      )
    }

    // Calculate summary statistics
    const actionsByType = drawerSession.actions.reduce((acc, action) => {
      if (!acc[action.actionType]) {
        acc[action.actionType] = {
          count: 0,
          total: 0,
        }
      }
      acc[action.actionType].count++
      acc[action.actionType].total += parseFloat(action.amount.toString())
      return acc
    }, {} as Record<string, { count: number; total: number }>)

    // Calculate expected float
    const expectedFloat = drawerSession.isOpen 
      ? parseFloat(drawerSession.openingFloat.toString()) +
        parseFloat(drawerSession.totalCashSales.toString()) +
        parseFloat(drawerSession.totalCashIn.toString()) -
        parseFloat(drawerSession.totalCashOut.toString()) -
        parseFloat(drawerSession.totalRefunds.toString())
      : parseFloat(drawerSession.expectedFloat?.toString() || '0')

    // Calculate total sales (cash + card + other)
    const totalSales = 
      parseFloat(drawerSession.totalCashSales.toString()) +
      parseFloat(drawerSession.totalCardSales.toString()) +
      parseFloat(drawerSession.totalOtherSales.toString())

    // Calculate duration
    const duration = drawerSession.closedAt
      ? new Date(drawerSession.closedAt).getTime() - new Date(drawerSession.openedAt).getTime()
      : Date.now() - new Date(drawerSession.openedAt).getTime()

    const durationHours = Math.floor(duration / (1000 * 60 * 60))
    const durationMinutes = Math.floor((duration % (1000 * 60 * 60)) / (1000 * 60))

    // Build summary
    const summary = {
      session: {
        id: drawerSession.id,
        sessionNumber: drawerSession.sessionNumber,
        isOpen: drawerSession.isOpen,
        openedAt: drawerSession.openedAt,
        closedAt: drawerSession.closedAt,
        duration: {
          hours: durationHours,
          minutes: durationMinutes,
          totalMinutes: Math.floor(duration / (1000 * 60)),
        },
      },
      store: drawerSession.store,
      posDevice: drawerSession.posDevice,
      employee: drawerSession.employee,
      cash: {
        openingFloat: parseFloat(drawerSession.openingFloat.toString()),
        closingFloat: drawerSession.closingFloat ? parseFloat(drawerSession.closingFloat.toString()) : null,
        expectedFloat,
        variance: drawerSession.cashVariance ? parseFloat(drawerSession.cashVariance.toString()) : null,
        totalCashSales: parseFloat(drawerSession.totalCashSales.toString()),
        totalCashIn: parseFloat(drawerSession.totalCashIn.toString()),
        totalCashOut: parseFloat(drawerSession.totalCashOut.toString()),
        totalRefunds: parseFloat(drawerSession.totalRefunds.toString()),
      },
      otherPayments: {
        totalCardSales: parseFloat(drawerSession.totalCardSales.toString()),
        totalOtherSales: parseFloat(drawerSession.totalOtherSales.toString()),
      },
      totals: {
        totalSales,
        transactionCount: drawerSession.actions.filter(a => a.actionType === 'SALE').length,
        refundCount: drawerSession.actions.filter(a => a.actionType === 'REFUND').length,
      },
      actionsByType,
      recentActions: drawerSession.actions.slice(-10).reverse(), // Last 10 actions
      notes: drawerSession.notes,
    }

    return NextResponse.json({
      success: true,
      data: summary,
    })
  } catch (error: any) {
    console.error("[Cash Drawer Summary] GET error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch cash drawer summary" },
      { status: 500 }
    )
  }
}
