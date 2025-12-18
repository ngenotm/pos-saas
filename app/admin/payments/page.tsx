"use client"

import { useEffect, useState } from "react"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  IconCreditCard,
  IconRefresh,
  IconSearch,
  IconFilter,
  IconChevronLeft,
  IconChevronRight,
  IconDownload,
  IconEye,
} from "@tabler/icons-react"
import { toast } from "sonner"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

interface Payment {
  id: string
  orderId: string
  amount: number
  currency: string
  status: string
  paymentMethod: string
  paymentType: string | null
  vaNumber: string | null
  transactionId: string | null
  metadata: any
  paidAt: string | null
  expiredAt: string | null
  createdAt: string
  tenant: {
    id: string
    name: string
    slug: string
    status: string
    plan: string
    owner: {
      id: string
      email: string
      name: string | null
    }
  }
}

interface Statistics {
  total: number
  success: number
  pending: number
  failed: number
  totalRevenue: number
}

export default function AdminPaymentsPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [payments, setPayments] = useState<Payment[]>([])
  const [statistics, setStatistics] = useState<Statistics>({
    total: 0,
    success: 0,
    pending: 0,
    failed: 0,
    totalRevenue: 0,
  })
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [statusFilter, setStatusFilter] = useState("")
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null)
  const [showDetailsDialog, setShowDetailsDialog] = useState(false)

  // Check admin access
  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login")
    }
  }, [status, router])

  useEffect(() => {
    fetchPayments()
  }, [page, statusFilter])

  const fetchPayments = async () => {
    try {
      setLoading(true)
      
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "20",
      })

      if (statusFilter) {
        params.append("status", statusFilter)
      }

      if (searchQuery) {
        params.append("search", searchQuery)
      }

      const response = await fetch(`/api/admin/payments?${params}`)

      if (response.status === 403) {
        toast.error("Access Denied", {
          description: "You don't have admin permissions",
        })
        router.push("/dashboard")
        return
      }

      if (!response.ok) {
        throw new Error("Failed to fetch payments")
      }

      const data = await response.json()
      setPayments(data.payments)
      setStatistics(data.statistics)
      setTotalPages(data.pagination.totalPages)
    } catch (error) {
      console.error("Error fetching payments:", error)
      toast.error("Failed to load payments")
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = () => {
    setPage(1)
    fetchPayments()
  }

  const handleViewDetails = async (payment: Payment) => {
    try {
      const response = await fetch(`/api/admin/payments/${payment.id}`)
      if (response.ok) {
        const data = await response.json()
        setSelectedPayment(data.payment)
        setShowDetailsDialog(true)
      }
    } catch (error) {
      toast.error("Failed to load payment details")
    }
  }

  const formatAmount = (amount: number, currency: string) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: currency || "IDR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount)
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("id-ID", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  const getStatusBadge = (status: string) => {
    const variants: Record<string, { variant: any; label: string }> = {
      SUCCESS: { variant: "default", label: "Success" },
      PENDING: { variant: "secondary", label: "Pending" },
      PROCESSING: { variant: "secondary", label: "Processing" },
      FAILED: { variant: "destructive", label: "Failed" },
      EXPIRED: { variant: "outline", label: "Expired" },
      CANCELLED: { variant: "outline", label: "Cancelled" },
    }

    const config = variants[status] || { variant: "outline", label: status }
    return <Badge variant={config.variant}>{config.label}</Badge>
  }

  const exportToCSV = () => {
    const headers = ["Order ID", "Tenant", "Email", "Amount", "Status", "Date"]
    const rows = payments.map((p) => [
      p.orderId,
      p.tenant.name,
      p.tenant.owner.email,
      p.amount,
      p.status,
      formatDate(p.createdAt),
    ])

    const csv = [
      headers.join(","),
      ...rows.map((row) => row.join(",")),
    ].join("\n")

    const blob = new Blob([csv], { type: "text/csv" })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `payments-${new Date().toISOString().split("T")[0]}.csv`
    a.click()
    
    toast.success("Exported to CSV")
  }

  if (loading && payments.length === 0) {
    return (
      <div className="@container/main flex flex-1 flex-col gap-4 p-4 md:p-6">
        <div className="flex items-center justify-center h-[60vh]">
          <div className="text-center space-y-4">
            <div className="text-lg font-medium">Loading payments...</div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="@container/main flex flex-1 flex-col gap-4 p-4 md:p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Admin - All Payments</h1>
          <p className="text-muted-foreground">
            Manage and monitor all subscription payments across all tenants
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportToCSV}>
            <IconDownload className="size-4 mr-2" />
            Export CSV
          </Button>
          <Button variant="outline" onClick={fetchPayments}>
            <IconRefresh className="size-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Payments</CardDescription>
            <CardTitle className="text-3xl">{statistics.total}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Successful</CardDescription>
            <CardTitle className="text-3xl text-green-600">
              {statistics.success}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Pending</CardDescription>
            <CardTitle className="text-3xl text-yellow-600">
              {statistics.pending}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Failed</CardDescription>
            <CardTitle className="text-3xl text-red-600">
              {statistics.failed}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Revenue</CardDescription>
            <CardTitle className="text-2xl">
              {formatAmount(statistics.totalRevenue, "IDR")}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4 flex-wrap">
            <div className="flex-1 min-w-[200px]">
              <div className="relative">
                <IconSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 size-4 text-muted-foreground" />
                <Input
                  placeholder="Search by order ID, tenant, or email..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                  className="pl-10"
                />
              </div>
            </div>
            <Select value={statusFilter || "ALL"} onValueChange={(value) => setStatusFilter(value === "ALL" ? "" : value)}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                <SelectItem value="SUCCESS">Success</SelectItem>
                <SelectItem value="PENDING">Pending</SelectItem>
                <SelectItem value="PROCESSING">Processing</SelectItem>
                <SelectItem value="FAILED">Failed</SelectItem>
                <SelectItem value="EXPIRED">Expired</SelectItem>
                <SelectItem value="CANCELLED">Cancelled</SelectItem>
              </SelectContent>
            </Select>
            <Button onClick={handleSearch}>
              <IconFilter className="size-4 mr-2" />
              Apply Filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Payments Table */}
      <Card>
        <CardHeader>
          <CardTitle>Payment Transactions</CardTitle>
          <CardDescription>
            Showing {payments.length} payments (Page {page} of {totalPages})
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order ID</TableHead>
                  <TableHead>Tenant</TableHead>
                  <TableHead>Owner Email</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Payment Type</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-8">
                      <div className="text-muted-foreground">
                        <IconCreditCard className="size-12 mx-auto mb-2 opacity-50" />
                        <p>No payments found</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  payments.map((payment) => (
                    <TableRow key={payment.id}>
                      <TableCell className="font-mono text-xs">
                        {payment.orderId}
                      </TableCell>
                      <TableCell>
                        <div>
                          <div className="font-medium">{payment.tenant.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {payment.tenant.slug}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{payment.tenant.owner.email}</TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {payment.tenant.plan}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-medium">
                        {formatAmount(payment.amount, payment.currency)}
                      </TableCell>
                      <TableCell>{getStatusBadge(payment.status)}</TableCell>
                      <TableCell>
                        {payment.paymentType || "-"}
                      </TableCell>
                      <TableCell className="text-sm">
                        {formatDate(payment.createdAt)}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleViewDetails(payment)}
                        >
                          <IconEye className="size-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-4">
              <div className="text-sm text-muted-foreground">
                Page {page} of {totalPages}
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(page - 1)}
                  disabled={page === 1 || loading}
                >
                  <IconChevronLeft className="size-4" />
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(page + 1)}
                  disabled={page === totalPages || loading}
                >
                  Next
                  <IconChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Payment Details Dialog */}
      <Dialog open={showDetailsDialog} onOpenChange={setShowDetailsDialog}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Payment Details</DialogTitle>
            <DialogDescription>
              Complete information about this payment transaction
            </DialogDescription>
          </DialogHeader>

          {selectedPayment && (
            <div className="space-y-4">
              {/* Payment Info */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-sm text-muted-foreground">Order ID</div>
                  <div className="font-mono text-sm">
                    {selectedPayment.orderId}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">Status</div>
                  <div>{getStatusBadge(selectedPayment.status)}</div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">Amount</div>
                  <div className="font-semibold">
                    {formatAmount(
                      selectedPayment.amount,
                      selectedPayment.currency
                    )}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">Payment Method</div>
                  <div>{selectedPayment.paymentMethod}</div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">Payment Type</div>
                  <div>{selectedPayment.paymentType || "-"}</div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">
                    Transaction ID
                  </div>
                  <div className="font-mono text-xs">
                    {selectedPayment.transactionId || "-"}
                  </div>
                </div>
                {selectedPayment.vaNumber && (
                  <div>
                    <div className="text-sm text-muted-foreground">VA Number</div>
                    <div className="font-mono">{selectedPayment.vaNumber}</div>
                  </div>
                )}
                <div>
                  <div className="text-sm text-muted-foreground">Created At</div>
                  <div className="text-sm">
                    {formatDate(selectedPayment.createdAt)}
                  </div>
                </div>
                {selectedPayment.paidAt && (
                  <div>
                    <div className="text-sm text-muted-foreground">Paid At</div>
                    <div className="text-sm">
                      {formatDate(selectedPayment.paidAt)}
                    </div>
                  </div>
                )}
              </div>

              {/* Tenant Info */}
              <div className="border-t pt-4">
                <h3 className="font-semibold mb-3">Tenant Information</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-sm text-muted-foreground">Tenant Name</div>
                    <div className="font-medium">
                      {selectedPayment.tenant.name}
                    </div>
                  </div>
                  <div>
                    <div className="text-sm text-muted-foreground">Slug</div>
                    <div>{selectedPayment.tenant.slug}</div>
                  </div>
                  <div>
                    <div className="text-sm text-muted-foreground">Plan</div>
                    <Badge variant="outline">{selectedPayment.tenant.plan}</Badge>
                  </div>
                  <div>
                    <div className="text-sm text-muted-foreground">Status</div>
                    <Badge>{selectedPayment.tenant.status}</Badge>
                  </div>
                  <div>
                    <div className="text-sm text-muted-foreground">Owner</div>
                    <div>{selectedPayment.tenant.owner.name || "N/A"}</div>
                  </div>
                  <div>
                    <div className="text-sm text-muted-foreground">
                      Owner Email
                    </div>
                    <div className="text-sm">
                      {selectedPayment.tenant.owner.email}
                    </div>
                  </div>
                </div>
              </div>

              {/* Metadata */}
              {selectedPayment.metadata && (
                <div className="border-t pt-4">
                  <h3 className="font-semibold mb-3">Metadata</h3>
                  <pre className="bg-muted p-4 rounded-lg text-xs overflow-x-auto">
                    {JSON.stringify(selectedPayment.metadata, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
