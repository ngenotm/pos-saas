"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { IconRefresh, IconReceipt, IconCreditCard } from "@tabler/icons-react"
import { toast } from "sonner"

interface Payment {
  id: string
  orderId: string
  amount: number
  currency: string
  status: string
  paymentMethod: string
  paymentType?: string
  vaNumber?: string
  transactionId?: string
  metadata?: any
  paidAt?: string
  expiredAt?: string
  createdAt: string
}

interface PaymentHistoryData {
  success: boolean
  tenant: {
    id: string
    name: string
  }
  payments: Payment[]
  total: number
}

export default function PaymentsPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [paymentData, setPaymentData] = useState<PaymentHistoryData | null>(null)

  useEffect(() => {
    const fetchTenant = async () => {
      try {
        const response = await fetch("/api/tenant/current")
        if (response.ok) {
          const tenant = await response.json()
          setTenantId(tenant.id)
        } else if (response.status === 404) {
          toast.error("No Store Found", {
            description: "Please create a store first."
          })
          setTimeout(() => router.push("/signup"), 2000)
        } else if (response.status === 401) {
          toast.error("Not authenticated")
          setTimeout(() => router.push("/login"), 1500)
        }
      } catch (error) {
        console.error("Error loading tenant:", error)
        toast.error("Error loading tenant information")
      }
    }

    fetchTenant()
  }, [router])

  const fetchPayments = async () => {
    if (!tenantId) return

    try {
      setLoading(true)
      const response = await fetch(`/api/tenant/payments?tenantId=${tenantId}`)
      
      if (response.ok) {
        const data = await response.json()
        setPaymentData(data)
      } else {
        const error = await response.json()
        toast.error(error.error || "Failed to load payment history")
      }
    } catch (error) {
      console.error("Error fetching payments:", error)
      toast.error("Failed to load payment history")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (tenantId) {
      fetchPayments()
    }
  }, [tenantId])

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      SUCCESS: "default",
      PENDING: "secondary",
      PROCESSING: "secondary",
      FAILED: "destructive",
      EXPIRED: "outline",
      CANCELLED: "outline",
    }
    return variants[status] || "outline"
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('id-ID', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const formatAmount = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount)
  }

  const getPlanFromMetadata = (metadata: any) => {
    try {
      if (typeof metadata === 'string') {
        const parsed = JSON.parse(metadata)
        return parsed.plan || '-'
      }
      return metadata?.plan || '-'
    } catch {
      return '-'
    }
  }

  const getBillingCycleFromMetadata = (metadata: any) => {
    try {
      if (typeof metadata === 'string') {
        const parsed = JSON.parse(metadata)
        return parsed.billingCycle || '-'
      }
      return metadata?.billingCycle || '-'
    } catch {
      return '-'
    }
  }

  return (
    <div className="@container/main flex flex-1 flex-col gap-4 p-4 md:p-6">
      {!tenantId ? (
        <div className="flex items-center justify-center h-[60vh]">
          <div className="text-center space-y-4">
            <div className="text-lg font-medium">Loading information...</div>
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Payment History</h1>
              <p className="text-muted-foreground">
                View all subscription payments and transactions
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchPayments}
              disabled={loading}
            >
              <IconRefresh className="size-4 mr-2" />
              Refresh
            </Button>
          </div>

          {/* Summary Cards */}
          {paymentData && (
            <div className="grid gap-4 md:grid-cols-3">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">
                    Total Payments
                  </CardTitle>
                  <IconReceipt className="size-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{paymentData.total}</div>
                  <p className="text-xs text-muted-foreground">
                    All time transactions
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">
                    Successful Payments
                  </CardTitle>
                  <IconCreditCard className="size-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {paymentData.payments.filter(p => p.status === 'SUCCESS').length}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Completed transactions
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">
                    Total Amount
                  </CardTitle>
                  <IconCreditCard className="size-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {formatAmount(
                      paymentData.payments
                        .filter(p => p.status === 'SUCCESS')
                        .reduce((sum, p) => sum + p.amount, 0)
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Successful payments only
                  </p>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Payment History Table */}
          <Card>
            <CardHeader>
              <CardTitle>Transaction History</CardTitle>
              <CardDescription>
                Complete list of all payment transactions for {paymentData?.tenant.name}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="space-y-2">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : paymentData && paymentData.payments.length > 0 ? (
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Order ID</TableHead>
                        <TableHead>Plan</TableHead>
                        <TableHead>Billing</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Payment Method</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead>Paid At</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paymentData.payments.map((payment) => (
                        <TableRow key={payment.id}>
                          <TableCell className="font-mono text-xs">
                            {payment.orderId}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {getPlanFromMetadata(payment.metadata)}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-sm">
                            {getBillingCycleFromMetadata(payment.metadata)}
                          </TableCell>
                          <TableCell className="font-semibold">
                            {formatAmount(payment.amount)}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col">
                              <span className="text-sm">{payment.paymentMethod}</span>
                              {payment.paymentType && (
                                <span className="text-xs text-muted-foreground">
                                  {payment.paymentType}
                                </span>
                              )}
                              {payment.vaNumber && (
                                <span className="text-xs text-muted-foreground font-mono">
                                  VA: {payment.vaNumber}
                                </span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant={getStatusBadge(payment.status)}>
                              {payment.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-sm">
                            {formatDate(payment.createdAt)}
                          </TableCell>
                          <TableCell className="text-sm">
                            {payment.paidAt ? (
                              <span className="text-green-600 dark:text-green-400">
                                {formatDate(payment.paidAt)}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <div className="text-center py-12">
                  <IconReceipt className="size-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Payment History</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    You haven't made any subscription payments yet.
                  </p>
                  <Button
                    onClick={() => router.push('/dashboard/subscription')}
                  >
                    View Subscription Plans
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
