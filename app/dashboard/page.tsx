import { ChartAreaInteractive } from "@/components/chart-area-interactive"
import { DataTable } from "@/components/data-table"
import { PermissionSummary } from "@/components/debug/permission-summary"
import { getTenantClient } from "@/lib/tenant-context"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { IconTrendingUp, IconTrendingDown, IconReceipt, IconCalendar, IconCalendarMonth, IconCalendarStats } from "@tabler/icons-react"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

import data from "./data.json"

async function getOrderStats() {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id || !session?.user?.tenantId) {
      return {
        totalOrders: 0,
        monthOrders: 0,
        monthTotal: 0,
        yearOrders: 0,
        yearTotal: 0,
      }
    }

    const db = await getTenantClient(session.user.id, session.user.tenantId)
    
    if (!db) {
      return {
        totalOrders: 0,
        monthOrders: 0,
        monthTotal: 0,
        yearOrders: 0,
        yearTotal: 0,
      }
    }

    // Get current date boundaries
    const now = new Date()
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const startOfYear = new Date(now.getFullYear(), 0, 1)

    // Total orders count
    const totalOrders = await db.order.count()

    // Current month orders
    const monthOrders = await db.order.count({
      where: {
        createdAt: {
          gte: startOfMonth,
        },
      },
    })

    // Current month total amount
    const monthOrdersData = await db.order.aggregate({
      where: {
        createdAt: {
          gte: startOfMonth,
        },
      },
      _sum: {
        total: true,
      },
    })

    // Current year orders
    const yearOrders = await db.order.count({
      where: {
        createdAt: {
          gte: startOfYear,
        },
      },
    })

    // Current year total amount
    const yearOrdersData = await db.order.aggregate({
      where: {
        createdAt: {
          gte: startOfYear,
        },
      },
      _sum: {
        total: true,
      },
    })

    return {
      totalOrders,
      monthOrders,
      monthTotal: monthOrdersData._sum.total?.toNumber() || 0,
      yearOrders,
      yearTotal: yearOrdersData._sum.total?.toNumber() || 0,
    }
  } catch (error) {
    console.error("Error fetching order stats:", error)
    return {
      totalOrders: 0,
      monthOrders: 0,
      monthTotal: 0,
      yearOrders: 0,
      yearTotal: 0,
    }
  }
}

async function getRecentOrders() {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id || !session?.user?.tenantId) {
      return []
    }

    const db = await getTenantClient(session.user.id, session.user.tenantId)
    
    if (!db) {
      return []
    }

    // Get last 10 orders
    const orders = await db.order.findMany({
      take: 10,
      orderBy: {
        createdAt: 'desc',
      },
      include: {
        customer: {
          select: {
            firstName: true,
            lastName: true,
          },
        },
        items: true,
      },
    })

    // Transform to match DataTable schema
    return orders.map((order, index) => ({
      id: index + 1,
      header: `Order #${order.orderNumber}`,
      type: 'N/A',
      status: order.status,
      target: `$${order.total.toFixed(2)}`,
      limit: order.items?.length?.toString() || '0',
      reviewer: order.customer 
        ? `${order.customer.firstName} ${order.customer.lastName}` 
        : 'Guest',
    }))
  } catch (error) {
    console.error("Error fetching recent orders:", error)
    return []
  }
}

export default async function Page() {
  const stats = await getOrderStats()
  const recentOrders = await getRecentOrders()

  return (
    <div className="@container/main flex flex-1 flex-col gap-2">
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        
        {/* Permission System Status */}
        <div className="px-4 lg:px-6">
          <PermissionSummary />
        </div>
        {/* Order Statistics Cards */}
        <div className="*:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card dark:*:data-[slot=card]:bg-card grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-linear-to-t *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4">
          {/* Total Orders */}
          <Card className="@container/card">
            <CardHeader>
              <CardDescription className="flex items-center gap-2">
                <IconReceipt className="size-4" />
                Total Orders
              </CardDescription>
              <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
                {stats.totalOrders.toLocaleString()}
              </CardTitle>
              <CardAction>
                <Badge variant="outline">
                  <IconTrendingUp />
                  All Time
                </Badge>
              </CardAction>
            </CardHeader>
            <CardFooter className="flex-col items-start gap-1.5 text-sm">
              <div className="line-clamp-1 flex gap-2 font-medium">
                Complete order history
              </div>
              <div className="text-muted-foreground">
                Total orders since inception
              </div>
            </CardFooter>
          </Card>

          {/* Current Month Orders */}
          <Card className="@container/card">
            <CardHeader>
              <CardDescription className="flex items-center gap-2">
                <IconCalendarMonth className="size-4" />
                Orders This Month
              </CardDescription>
              <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
                {stats.monthOrders.toLocaleString()}
              </CardTitle>
              <CardAction>
                <Badge variant="outline">
                  <IconCalendar />
                  {new Date().toLocaleString('default', { month: 'short' })}
                </Badge>
              </CardAction>
            </CardHeader>
            <CardFooter className="flex-col items-start gap-1.5 text-sm">
              <div className="line-clamp-1 flex gap-2 font-medium">
                Monthly performance
              </div>
              <div className="text-muted-foreground">
                Orders in {new Date().toLocaleString('default', { month: 'long', year: 'numeric' })}
              </div>
            </CardFooter>
          </Card>

          {/* Current Month Revenue */}
          <Card className="@container/card">
            <CardHeader>
              <CardDescription className="flex items-center gap-2">
                <IconCalendarMonth className="size-4" />
                Revenue This Month
              </CardDescription>
              <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
                ${stats.monthTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </CardTitle>
              <CardAction>
                <Badge variant="outline">
                  <IconTrendingUp />
                  {new Date().toLocaleString('default', { month: 'short' })}
                </Badge>
              </CardAction>
            </CardHeader>
            <CardFooter className="flex-col items-start gap-1.5 text-sm">
              <div className="line-clamp-1 flex gap-2 font-medium">
                Monthly revenue total
              </div>
              <div className="text-muted-foreground">
                Total sales this month
              </div>
            </CardFooter>
          </Card>

          {/* Current Year Stats */}
          <Card className="@container/card">
            <CardHeader>
              <CardDescription className="flex items-center gap-2">
                <IconCalendarStats className="size-4" />
                Year {new Date().getFullYear()}
              </CardDescription>
              <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
                {stats.yearOrders.toLocaleString()}
              </CardTitle>
              <CardAction>
                <Badge variant="outline" className="text-xs">
                  ${stats.yearTotal.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                </Badge>
              </CardAction>
            </CardHeader>
            <CardFooter className="flex-col items-start gap-1.5 text-sm">
              <div className="line-clamp-1 flex gap-2 font-medium">
                Annual performance
              </div>
              <div className="text-muted-foreground">
                Orders & revenue in {new Date().getFullYear()}
              </div>
            </CardFooter>
          </Card>
        </div>

        <div className="px-4 lg:px-6">
          <ChartAreaInteractive />
        </div>
        
        {/* Recent Orders Table */}
        <div className="px-4 lg:px-6">
          <div className="mb-4">
            <h2 className="text-xl font-semibold tracking-tight">Recent Orders</h2>
            <p className="text-sm text-muted-foreground">
              Latest 10 orders from your store
            </p>
          </div>
          <DataTable data={recentOrders.length > 0 ? recentOrders : data} />
        </div>
      </div>
    </div>
  )
}
