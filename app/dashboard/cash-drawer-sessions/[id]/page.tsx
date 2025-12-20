"use client"

import { useEffect, useState } from "react"
import { useRouter, useParams } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { toast } from "sonner"
import { 
  IconArrowLeft,
  IconCash,
  IconReceipt,
  IconClock,
  IconUser,
  IconBuilding,
  IconDeviceDesktop,
  IconTrendingUp,
  IconTrendingDown,
  IconAlertCircle,
  IconCircleCheck,
} from "@tabler/icons-react"
import { format } from "date-fns"

interface CashDrawerSession {
  id: string
  sessionNumber: string
  storeId: string
  posDeviceId: string | null
  employeeId: string
  openingFloat: number
  closingFloat: number | null
  expectedFloat: number | null
  totalCashSales: number
  totalCashIn: number
  totalCashOut: number
  totalRefunds: number
  totalCardSales: number
  totalOtherSales: number
  cashVariance: number | null
  isOpen: boolean
  openedAt: string
  closedAt: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
  store: {
    id: string
    name: string
  }
  posDevice: {
    id: string
    deviceCode: string
    deviceName: string
  } | null
  employee: {
    id: string
    firstName: string
    lastName: string
  }
  actions: Array<{
    id: string
    actionType: string
    amount: number
    orderId: string | null
    paymentId: string | null
    reason: string | null
    notes: string | null
    performedBy: string
    createdAt: string
  }>
}

export default function CashDrawerSessionViewPage() {
  const router = useRouter()
  const params = useParams()
  const sessionId = params.id as string

  const [session, setSession] = useState<CashDrawerSession | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (sessionId) {
      fetchSession()
    }
  }, [sessionId])

  const fetchSession = async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/tenant/cash-drawer-sessions/${sessionId}`)
      if (response.ok) {
        const data = await response.json()
        setSession(data.data)
      } else {
        toast.error("Failed to fetch session details")
        router.push("/dashboard/cash-drawer-sessions")
      }
    } catch (error) {
      console.error("Failed to fetch session:", error)
      toast.error("An error occurred while fetching session details")
      router.push("/dashboard/cash-drawer-sessions")
    } finally {
      setLoading(false)
    }
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount)
  }

  const formatDateTime = (dateString: string) => {
    try {
      return format(new Date(dateString), "MMM dd, yyyy HH:mm:ss")
    } catch {
      return dateString
    }
  }

  const formatDate = (dateString: string) => {
    try {
      return format(new Date(dateString), "MMM dd, yyyy")
    } catch {
      return dateString
    }
  }

  const calculateDuration = () => {
    if (!session) return "0h 0m"
    const start = new Date(session.openedAt)
    const end = session.closedAt ? new Date(session.closedAt) : new Date()
    const diff = end.getTime() - start.getTime()
    const hours = Math.floor(diff / (1000 * 60 * 60))
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
    return `${hours}h ${minutes}m`
  }

  const getActionTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      OPEN_SHIFT: "Open Shift",
      CLOSE_SHIFT: "Close Shift",
      CASH_IN: "Cash In",
      CASH_OUT: "Cash Out",
      PAYOUT: "Payout",
      SALE: "Sale",
      REFUND: "Refund",
    }
    return labels[type] || type
  }

  const getActionTypeBadge = (type: string) => {
    const variants: Record<string, any> = {
      OPEN_SHIFT: { variant: "default", className: "bg-blue-500" },
      CLOSE_SHIFT: { variant: "secondary" },
      CASH_IN: { variant: "default", className: "bg-green-500" },
      CASH_OUT: { variant: "destructive" },
      PAYOUT: { variant: "destructive" },
      SALE: { variant: "default", className: "bg-purple-500" },
      REFUND: { variant: "secondary", className: "bg-yellow-500" },
    }
    const config = variants[type] || { variant: "secondary" }
    return (
      <Badge {...config}>
        {getActionTypeLabel(type)}
      </Badge>
    )
  }

  if (loading) {
    return (
      <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
        <div className="text-center py-12">Loading session details...</div>
      </div>
    )
  }

  if (!session) {
    return (
      <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
        <div className="text-center py-12">Session not found</div>
      </div>
    )
  }

  const totalSales = session.totalCashSales + session.totalCardSales + session.totalOtherSales
  const netCash = session.openingFloat + session.totalCashSales + session.totalCashIn - session.totalCashOut - session.totalRefunds

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/dashboard/cash-drawer-sessions">
            <Button variant="ghost" size="icon">
              <IconArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <h2 className="text-3xl font-bold tracking-tight">{session.sessionNumber}</h2>
            <p className="text-muted-foreground">
              Cash Drawer Session Details
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {session.isOpen ? (
            <Badge variant="default" className="bg-green-500 text-lg px-4 py-2">
              <IconCircleCheck className="h-4 w-4 mr-1" />
              Open
            </Badge>
          ) : (
            <Badge variant="secondary" className="text-lg px-4 py-2">
              Closed
            </Badge>
          )}
        </div>
      </div>

      {/* Session Info Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Store</CardTitle>
            <IconBuilding className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold">{session.store.name}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Employee</CardTitle>
            <IconUser className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold">
              {session.employee.firstName} {session.employee.lastName}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Device</CardTitle>
            <IconDeviceDesktop className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold">
              {session.posDevice ? session.posDevice.deviceName : "N/A"}
            </div>
            {session.posDevice && (
              <p className="text-xs text-muted-foreground mt-1">
                {session.posDevice.deviceCode}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Duration</CardTitle>
            <IconClock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold">{calculateDuration()}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {formatDate(session.openedAt)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Cash Summary */}
      <Card>
        <CardHeader>
          <CardTitle>Cash Summary</CardTitle>
          <CardDescription>Cash flow and reconciliation details</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-6 md:grid-cols-2">
            {/* Left Column */}
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium">Opening Float:</span>
                <span className="text-lg font-bold">{formatCurrency(session.openingFloat)}</span>
              </div>
              <Separator />
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Cash Sales:</span>
                <span className="text-green-600 font-semibold">+{formatCurrency(session.totalCashSales)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Cash In:</span>
                <span className="text-green-600 font-semibold">+{formatCurrency(session.totalCashIn)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Cash Out:</span>
                <span className="text-red-600 font-semibold">-{formatCurrency(session.totalCashOut)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Refunds:</span>
                <span className="text-red-600 font-semibold">-{formatCurrency(session.totalRefunds)}</span>
              </div>
              <Separator />
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium">Expected Float:</span>
                <span className="text-lg font-bold">
                  {session.expectedFloat !== null 
                    ? formatCurrency(session.expectedFloat) 
                    : formatCurrency(netCash)}
                </span>
              </div>
            </div>

            {/* Right Column */}
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium">Card Sales:</span>
                <span className="text-lg">{formatCurrency(session.totalCardSales)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium">Other Sales:</span>
                <span className="text-lg">{formatCurrency(session.totalOtherSales)}</span>
              </div>
              <Separator />
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium">Total Sales:</span>
                <span className="text-xl font-bold text-primary">
                  {formatCurrency(totalSales)}
                </span>
              </div>
              <Separator />
              {session.closingFloat !== null && (
                <>
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium">Closing Float:</span>
                    <span className="text-lg font-bold">{formatCurrency(session.closingFloat)}</span>
                  </div>
                  {session.cashVariance !== null && (
                    <div className="flex justify-between items-center p-4 rounded-lg bg-muted">
                      <span className="text-sm font-medium flex items-center gap-2">
                        {session.cashVariance === 0 ? (
                          <IconCircleCheck className="h-5 w-5 text-green-500" />
                        ) : (
                          <IconAlertCircle className="h-5 w-5 text-yellow-500" />
                        )}
                        Cash Variance:
                      </span>
                      <span className={`text-xl font-bold ${
                        session.cashVariance === 0 
                          ? "text-green-600" 
                          : session.cashVariance > 0 
                            ? "text-green-600" 
                            : "text-red-600"
                      }`}>
                        {session.cashVariance >= 0 ? "+" : ""}
                        {formatCurrency(session.cashVariance)}
                      </span>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {session.notes && (
            <>
              <Separator className="my-4" />
              <div>
                <p className="text-sm font-medium mb-2">Notes:</p>
                <p className="text-sm text-muted-foreground">{session.notes}</p>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Session Timeline */}
      <Card>
        <CardHeader>
          <CardTitle>Session Timeline</CardTitle>
          <CardDescription>All actions performed during this session</CardDescription>
        </CardHeader>
        <CardContent>
          {session.actions.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <IconReceipt className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No actions recorded yet</p>
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Time</TableHead>
                    <TableHead>Action Type</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Order ID</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {session.actions.map((action) => (
                    <TableRow key={action.id}>
                      <TableCell className="text-sm text-muted-foreground">
                        {formatDateTime(action.createdAt)}
                      </TableCell>
                      <TableCell>{getActionTypeBadge(action.actionType)}</TableCell>
                      <TableCell className="text-right font-medium">
                        {formatCurrency(action.amount)}
                      </TableCell>
                      <TableCell>
                        {action.orderId ? (
                          <Link 
                            href={`/dashboard/orders/${action.orderId}`}
                            className="text-blue-600 hover:underline text-sm"
                          >
                            View Order
                          </Link>
                        ) : (
                          <span className="text-muted-foreground text-sm">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">
                        {action.reason || "-"}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {action.notes || "-"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Session Metadata */}
      <Card>
        <CardHeader>
          <CardTitle>Session Information</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <p className="text-sm text-muted-foreground">Session Number</p>
              <p className="text-lg font-medium">{session.sessionNumber}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Status</p>
              <p className="text-lg font-medium">{session.isOpen ? "Open" : "Closed"}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Opened At</p>
              <p className="text-lg font-medium">{formatDateTime(session.openedAt)}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Closed At</p>
              <p className="text-lg font-medium">
                {session.closedAt ? formatDateTime(session.closedAt) : "Still Open"}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Created At</p>
              <p className="text-lg font-medium">{formatDateTime(session.createdAt)}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Last Updated</p>
              <p className="text-lg font-medium">{formatDateTime(session.updatedAt)}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
