"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { 
  IconPlus, 
  IconSearch, 
  IconEye,
  IconChevronLeft,
  IconChevronRight,
  IconReceipt,
  IconCash,
  IconRotateClockwise,
  IconFilter,
  IconX,
} from "@tabler/icons-react"
import { OrderPaymentForm } from "@/components/tenant/orders"

interface OrderItem {
  id: string
  productId: string
  quantity: number
  price: number
  tax: number
  discount: number
  subtotal: number
  product: {
    id: string
    name: string
    sku: string
  }
}

interface Payment {
  id: string
  amount: number
  paymentMethod: {
    id: string
    name: string
    isCash: boolean
    isCashRounded: boolean
    cashRoundPrecision: number
    cashRoundMethod: string
    isVoucher: boolean
    isRounded: boolean
    isActive: boolean
    createdAt: string
    updatedAt: string
  }
  paymentStatus: string
  transactionId?: string
  reference?: string
  notes?: string
  createdAt: string
}

interface Order {
  id: string
  orderNumber: string
  subtotal: number
  tax: number
  discount: number
  tip: number
  total: number
  status: string
  paymentStatus: string
  fulfillmentStatus: string
  isRefund?: boolean
  originalOrderId?: string
  notes?: string
  createdAt: string
  cashDrawerSessionId?: string
  customer?: {
    id: string
    firstName: string
    lastName: string
    email?: string
    phone?: string
  }
  cashDrawerSession?: {
    id: string
    sessionNumber: string
    isOpen: boolean
  }
  items: OrderItem[]
  payments: Payment[]
  _count: {
    items: number
  }
}

interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

export default function OrdersPage() {
  const router = useRouter()
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [tenantId, setTenantId] = useState<string | null>(null)
  
  // Filter states
  const [statusFilter, setStatusFilter] = useState("")
  const [paymentStatusFilter, setPaymentStatusFilter] = useState("")
  const [fulfillmentStatusFilter, setFulfillmentStatusFilter] = useState("")
  const [refundFilter, setRefundFilter] = useState("") // "all", "refund", "regular"
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")
  
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  })
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)
  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = useState(false)

  // Fetch current tenant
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
          setTimeout(() => window.location.href = "/signup", 2000)
        }
      } catch (error) {
        console.error("Error loading tenant:", error)
        toast.error("Error loading tenant information")
      }
    }
    fetchTenant()
  }, [])

  const fetchOrders = async (page = 1, searchQuery = search) => {
    if (!tenantId) return
    
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: pagination.limit.toString(),
        search: searchQuery,
        tenantId: tenantId,
      })

      // Add filters
      if (statusFilter) params.append("status", statusFilter)
      if (paymentStatusFilter) params.append("paymentStatus", paymentStatusFilter)
      if (fulfillmentStatusFilter) params.append("fulfillmentStatus", fulfillmentStatusFilter)
      if (refundFilter) params.append("isRefund", refundFilter)
      if (dateFrom) params.append("dateFrom", dateFrom)
      if (dateTo) params.append("dateTo", dateTo)

      const response = await fetch(`/api/tenant/orders?${params}`)
      const data = await response.json()

      if (response.ok) {
        setOrders(data.orders || [])
        setPagination(data.pagination || {
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 0,
        })
      } else {
        toast.error("Failed to load orders", {
          description: data.error || "Unknown error",
        })
      }
    } catch (error) {
      console.error("Error loading orders:", error)
      toast.error("Error loading orders")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (tenantId) {
      fetchOrders()
    }
  }, [tenantId, statusFilter, paymentStatusFilter, fulfillmentStatusFilter, refundFilter, dateFrom, dateTo])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    fetchOrders(1, search)
  }

  const clearFilters = () => {
    setSearch("")
    setStatusFilter("")
    setPaymentStatusFilter("")
    setFulfillmentStatusFilter("")
    setRefundFilter("")
    setDateFrom("")
    setDateTo("")
  }

  const openPaymentDialog = (order: Order) => {
    setSelectedOrder(order)
    setIsPaymentDialogOpen(true)
  }

  const handlePaymentSuccess = () => {
    fetchOrders(pagination.page)
  }

  const handleRefund = (order: Order) => {
    // Store refund data in sessionStorage and navigate to create order page
    const refundData = {
      originalOrderId: order.id,
      originalOrderNumber: order.orderNumber,
      isRefund: true,
      customerId: order.customer?.id,
      items: order.items.map(item => ({
        productId: item.productId,
        productName: item.product.name,
        quantity: -item.quantity, // Negative quantity for refund
        price: item.price,
        tax: item.tax,
        discount: item.discount,
        subtotal: -item.subtotal, // Negative subtotal
      })),
      subtotal: -parseFloat(order.subtotal.toString()),
      tax: -parseFloat(order.tax.toString()),
      discount: -parseFloat(order.discount.toString()),
      tip: -parseFloat(order.tip.toString()),
      total: -parseFloat(order.total.toString()),
    }
    
    sessionStorage.setItem('refundOrderData', JSON.stringify(refundData))
    router.push('/dashboard/orders/create')
  }

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      PENDING: "secondary",
      PROCESSING: "default",
      COMPLETED: "default",
      CANCELLED: "destructive",
      REFUNDED: "secondary",
    }
    return colors[status] || "secondary"
  }

  const getPaymentStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      PENDING: "secondary",
      COMPLETED: "default",
      FAILED: "destructive",
      REFUNDED: "secondary",
    }
    return colors[status] || "secondary"
  }

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      {!tenantId ? (
        <div className="flex items-center justify-center h-[60vh]">
          <div className="text-center space-y-4">
            <div className="text-lg font-medium">Loading information...</div>
            {/* <p className="text-sm text-muted-foreground">
              Please wait while we set up your workspace
            </p>
            <p className="text-xs text-muted-foreground">
              Check the browser console (F12) for more details
            </p> */}
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-3xl font-bold tracking-tight">Orders</h2>
              <p className="text-muted-foreground">
                Manage your orders and payments
                {pagination.total > 0 && (
                  <span className="ml-2">
                    ({pagination.total} total orders)
                  </span>
                )}
              </p>
            </div>
            <Button 
              disabled={!tenantId}
              onClick={() => router.push("/dashboard/orders/create")}
            >
              <IconPlus className="mr-2 h-4 w-4" />
              New Order
            </Button>
          </div>

          <div className="space-y-4">
            {/* Search and Filters in One Line */}
            <div className="flex items-center gap-2">
              {/* Search Bar */}
              <form onSubmit={handleSearch} className="flex gap-2 flex-1">
                <div className="relative flex-1 max-w-md">
                  <IconSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search orders..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </form>

              {/* Filters */}
              <div className="flex items-center gap-2">
                {/* Date Range */}
                <Input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  placeholder="From"
                  className="w-[140px]"
                />
                <Input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  placeholder="To"
                  className="w-[140px]"
                />

                {/* Status Filter */}
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-[130px]">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value=" ">All Status</SelectItem>
                    <SelectItem value="PENDING">Pending</SelectItem>
                    <SelectItem value="PROCESSING">Processing</SelectItem>
                    <SelectItem value="COMPLETED">Completed</SelectItem>
                    <SelectItem value="CANCELLED">Cancelled</SelectItem>
                  </SelectContent>
                </Select>

                {/* Payment Status Filter */}
                <Select value={paymentStatusFilter} onValueChange={setPaymentStatusFilter}>
                  <SelectTrigger className="w-[130px]">
                    <SelectValue placeholder="Payment" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value=" ">All Payments</SelectItem>
                    <SelectItem value="PENDING">Pending</SelectItem>
                    <SelectItem value="COMPLETED">Completed</SelectItem>
                    <SelectItem value="FAILED">Failed</SelectItem>
                  </SelectContent>
                </Select>

                {/* Order Type Filter */}
                <Select value={refundFilter} onValueChange={setRefundFilter}>
                  <SelectTrigger className="w-[120px]">
                    <SelectValue placeholder="Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value=" ">All Orders</SelectItem>
                    <SelectItem value="regular">Regular</SelectItem>
                    <SelectItem value="refund">Refund</SelectItem>
                  </SelectContent>
                </Select>

                {/* Clear Filters Button */}
                {(search || statusFilter || paymentStatusFilter || refundFilter || dateFrom || dateTo) && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={clearFilters}
                    title="Clear all filters"
                  >
                    <IconX className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order #</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead>Cash Drawer</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-8">
                      Loading...
                    </TableCell>
                  </TableRow>
                ) : orders.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-8">
                      <p className="text-muted-foreground">No orders found</p>
                    </TableCell>
                  </TableRow>
                ) : (
                  orders.map((order) => (
                    <TableRow key={order.id}>
                      <TableCell className="font-mono text-sm">
                        {order.orderNumber}
                      </TableCell>
                      <TableCell>
                        {order.customer ? (
                          <div>
                            <div className="font-medium">
                              {order.customer.firstName} {order.customer.lastName}
                            </div>
                            {order.customer.email && (
                              <div className="text-sm text-muted-foreground">
                                {order.customer.email}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">Walk-in</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{order._count.items} items</Badge>
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        ${parseFloat(order.total.toString()).toFixed(2)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={getStatusColor(order.status) as any}>
                          {order.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={getPaymentStatusColor(order.paymentStatus) as any}>
                          {order.paymentStatus}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {order.cashDrawerSession ? (
                          <div>
                            <Link 
                              href={`/dashboard/cash-drawer-sessions/${order.cashDrawerSession.id}`}
                              className="text-sm font-medium text-blue-600 hover:underline"
                            >
                              {order.cashDrawerSession.sessionNumber}
                            </Link>
                            <div className="text-xs text-muted-foreground">
                              {order.cashDrawerSession.isOpen ? (
                                <Badge variant="default" className="text-xs">Open</Badge>
                              ) : (
                                <Badge variant="secondary" className="text-xs">Closed</Badge>
                              )}
                            </div>
                          </div>
                        ) : (
                          <span className="text-sm text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {new Date(order.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Link href={`/dashboard/orders/${order.id}`}>
                            <Button
                              variant="ghost"
                              size="icon"
                              title="View Details"
                            >
                              <IconEye className="h-4 w-4" />
                            </Button>
                          </Link>
                          {order.paymentStatus !== 'COMPLETED' && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openPaymentDialog(order)}
                              title="Add Payment"
                            >
                              <IconCash className="h-4 w-4" />
                            </Button>
                          )}
                          {/* Disable refund button if this is already a refund order */}
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleRefund(order)}
                            title={order.isRefund ? "Already a refund order" : "Create Refund"}
                            disabled={order.isRefund}
                            className="text-orange-600 hover:text-orange-700 hover:bg-orange-50 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <IconRotateClockwise className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Showing {(pagination.page - 1) * pagination.limit + 1} to{" "}
                {Math.min(pagination.page * pagination.limit, pagination.total)} of{" "}
                {pagination.total} orders
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fetchOrders(pagination.page - 1)}
                  disabled={pagination.page === 1}
                >
                  <IconChevronLeft className="h-4 w-4 mr-1" />
                  Previous
                </Button>
                <div className="flex items-center gap-1">
                  {Array.from({ length: pagination.totalPages }, (_, i) => i + 1)
                    .filter(
                      (page) =>
                        page === 1 ||
                        page === pagination.totalPages ||
                        Math.abs(page - pagination.page) <= 1
                    )
                    .map((page, index, array) => (
                      <div key={page} className="flex items-center">
                        {index > 0 && array[index - 1] !== page - 1 && (
                          <span className="px-2">...</span>
                        )}
                        <Button
                          variant={page === pagination.page ? "default" : "outline"}
                          size="sm"
                          onClick={() => fetchOrders(page)}
                        >
                          {page}
                        </Button>
                      </div>
                    ))}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fetchOrders(pagination.page + 1)}
                  disabled={pagination.page === pagination.totalPages}
                >
                  Next
                  <IconChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </div>
          )}

          {/* Payment Dialog */}
          <OrderPaymentForm
            order={selectedOrder || undefined}
            isOpen={isPaymentDialogOpen}
            onClose={() => setIsPaymentDialogOpen(false)}
            onSuccess={handlePaymentSuccess}
            tenantId={tenantId}
          />
        </>
      )}
    </div>
  )
}
