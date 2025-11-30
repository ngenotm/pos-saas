"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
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
  paymentMethod: string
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
  customer?: {
    id: string
    firstName: string
    lastName: string
    email?: string
    phone?: string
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
  const [isDetailsDialogOpen, setIsDetailsDialogOpen] = useState(false)
  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = useState(false)
  const [paymentAmount, setPaymentAmount] = useState("")
  const [paymentMethod, setPaymentMethod] = useState("CASH")
  const [transactionId, setTransactionId] = useState("")
  const [paymentNotes, setPaymentNotes] = useState("")
  const [isRefund, setIsRefund] = useState(false)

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

  const viewOrderDetails = async (order: Order) => {
    try {
      const response = await fetch(`/api/tenant/orders/${order.id}?tenantId=${tenantId}`)
      if (response.ok) {
        const fullOrder = await response.json()
        setSelectedOrder(fullOrder)
        setIsDetailsDialogOpen(true)
      } else {
        toast.error("Failed to load order details")
      }
    } catch (error) {
      toast.error("Error loading order details")
    }
  }

  const openPaymentDialog = (order: Order) => {
    setSelectedOrder(order)
    const totalPaid = order.payments.reduce((sum, p) => sum + parseFloat(p.amount.toString()), 0)
    const remaining = parseFloat(order.total.toString()) - totalPaid
    setPaymentAmount(remaining.toFixed(2))
    setIsRefund(false)
    setPaymentNotes("")
    setIsPaymentDialogOpen(true)
  }

  const handlePayment = async () => {
    if (!selectedOrder || !tenantId) return

    try {
      const response = await fetch(`/api/tenant/orders/${selectedOrder.id}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          amount: parseFloat(paymentAmount),
          paymentMethodId: paymentMethod,
          transactionId: transactionId || null,
          notes: paymentNotes || null,
          isRefund,
        }),
      })

      if (response.ok) {
        const data = await response.json()
        toast.success(isRefund ? "Refund recorded successfully" : "Payment recorded successfully", {
          description: `Balance: $${data.balance.toFixed(2)}`,
        })
        setIsPaymentDialogOpen(false)
        setPaymentAmount("")
        setTransactionId("")
        setPaymentNotes("")
        setIsRefund(false)
        fetchOrders(pagination.page)
      } else {
        const data = await response.json()
        toast.error(isRefund ? "Failed to record refund" : "Failed to record payment", {
          description: data.error,
        })
      }
    } catch (error) {
      toast.error(isRefund ? "Error recording refund" : "Error recording payment")
    }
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
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8">
                      Loading...
                    </TableCell>
                  </TableRow>
                ) : orders.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8">
                      <div className="flex flex-col items-center gap-2">
                        <p className="text-muted-foreground">No orders found</p>
                        <Button 
                          variant="outline"
                          onClick={() => router.push("/dashboard/orders/create")}
                        >
                          <IconPlus className="mr-2 h-4 w-4" />
                          Create Your First Order
                        </Button>
                      </div>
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
                        {new Date(order.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => viewOrderDetails(order)}
                            title="View Details"
                          >
                            <IconEye className="h-4 w-4" />
                          </Button>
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

          {/* Order Details Dialog */}
          <Dialog open={isDetailsDialogOpen} onOpenChange={setIsDetailsDialogOpen}>
            <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Order Details</DialogTitle>
                <DialogDescription>
                  Order #{selectedOrder?.orderNumber}
                </DialogDescription>
              </DialogHeader>
              {selectedOrder && (
                <div className="space-y-6">
                  {/* Customer Info */}
                  {selectedOrder.customer && (
                    <div>
                      <h3 className="font-semibold mb-2">Customer Information</h3>
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div>
                          <span className="text-muted-foreground">Name:</span>{" "}
                          {selectedOrder.customer.firstName} {selectedOrder.customer.lastName}
                        </div>
                        {selectedOrder.customer.email && (
                          <div>
                            <span className="text-muted-foreground">Email:</span>{" "}
                            {selectedOrder.customer.email}
                          </div>
                        )}
                        {selectedOrder.customer.phone && (
                          <div>
                            <span className="text-muted-foreground">Phone:</span>{" "}
                            {selectedOrder.customer.phone}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Order Items - Product Transaction Table */}
                  <div>
                    <h3 className="font-semibold mb-2">Product Transactions</h3>
                    <div className="rounded-md border">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Product</TableHead>
                            <TableHead className="text-right">Unit Price</TableHead>
                            <TableHead className="text-right">Qty</TableHead>
                            <TableHead className="text-right">Subtotal</TableHead>
                            <TableHead className="text-right">Tax</TableHead>
                            <TableHead className="text-right">Discount</TableHead>
                            <TableHead className="text-right">Total</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {selectedOrder.items.map((item) => (
                            <TableRow key={item.id}>
                              <TableCell>
                                <div className="font-medium">{item.product.name}</div>
                                <div className="text-sm text-muted-foreground">
                                  SKU: {item.product.sku}
                                </div>
                              </TableCell>
                              <TableCell className="text-right">
                                ${parseFloat(item.price.toString()).toFixed(2)}
                              </TableCell>
                              <TableCell className="text-right">
                                <Badge variant="outline">{item.quantity}</Badge>
                              </TableCell>
                              <TableCell className="text-right">
                                ${(parseFloat(item.price.toString()) * item.quantity).toFixed(2)}
                              </TableCell>
                              <TableCell className="text-right">
                                {parseFloat(item.tax.toString()) > 0 ? (
                                  <span className="text-muted-foreground">
                                    ${parseFloat(item.tax.toString()).toFixed(2)}
                                  </span>
                                ) : (
                                  <span className="text-muted-foreground">-</span>
                                )}
                              </TableCell>
                              <TableCell className="text-right">
                                {parseFloat(item.discount.toString()) > 0 ? (
                                  <span className="text-red-600">
                                    -${parseFloat(item.discount.toString()).toFixed(2)}
                                  </span>
                                ) : (
                                  <span className="text-muted-foreground">-</span>
                                )}
                              </TableCell>
                              <TableCell className="text-right font-medium">
                                ${parseFloat(item.subtotal.toString()).toFixed(2)}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </div>

                  {/* Order Summary */}
                  <div className="border-t pt-4">
                    <h3 className="font-semibold mb-3">Order Summary</h3>
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Subtotal:</span>
                        <span className="font-medium">${parseFloat(selectedOrder.subtotal.toString()).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Tax:</span>
                        <span className="font-medium">${parseFloat(selectedOrder.tax.toString()).toFixed(2)}</span>
                      </div>
                      {parseFloat(selectedOrder.discount.toString()) > 0 && (
                        <div className="flex justify-between text-sm text-red-600">
                          <span>Order Discount:</span>
                          <span className="font-medium">-${parseFloat(selectedOrder.discount.toString()).toFixed(2)}</span>
                        </div>
                      )}
                      {parseFloat(selectedOrder.tip.toString()) > 0 && (
                        <div className="flex justify-between text-sm text-green-600">
                          <span>Tip:</span>
                          <span className="font-medium">+${parseFloat(selectedOrder.tip.toString()).toFixed(2)}</span>
                        </div>
                      )}
                      <div className="flex justify-between font-bold text-lg border-t pt-2 mt-2">
                        <span>Total Amount:</span>
                        <span>${parseFloat(selectedOrder.total.toString()).toFixed(2)}</span>
                      </div>
                    </div>
                    
                    {/* Order Status Info */}
                    <div className="mt-4 pt-4 border-t">
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <span className="text-muted-foreground">Order Status:</span>
                          <div className="mt-1">
                            <Badge variant={getStatusColor(selectedOrder.status) as any}>
                              {selectedOrder.status}
                            </Badge>
                          </div>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Payment Status:</span>
                          <div className="mt-1">
                            <Badge variant={getPaymentStatusColor(selectedOrder.paymentStatus) as any}>
                              {selectedOrder.paymentStatus}
                            </Badge>
                          </div>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Payment Methods:</span>
                          <div className="mt-1 font-medium">
                            {selectedOrder.payments && selectedOrder.payments.length > 0
                              ? selectedOrder.payments.map(p => p.paymentMethod).join(', ')
                              : 'No payments yet'}
                          </div>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Fulfillment Status:</span>
                          <div className="mt-1">
                            <Badge variant="outline">
                              {selectedOrder.fulfillmentStatus}
                            </Badge>
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    {/* Notes */}
                    {selectedOrder.notes && (
                      <div className="mt-4 pt-4 border-t">
                        <span className="text-sm text-muted-foreground">Notes:</span>
                        <p className="mt-1 text-sm">{selectedOrder.notes}</p>
                      </div>
                    )}
                  </div>

                  {/* Payments Timeline */}
                  {selectedOrder.payments && selectedOrder.payments.length > 0 && (
                    <div>
                      <h3 className="font-semibold mb-2">Payment History</h3>
                      <div className="space-y-3">
                        {selectedOrder.payments.map((payment, index) => {
                          const amount = parseFloat(payment.amount.toString())
                          const isRefund = amount < 0
                          
                          return (
                            <div 
                              key={payment.id} 
                              className={`border rounded-lg p-4 ${isRefund ? 'border-red-200 bg-red-50' : 'border-green-200 bg-green-50'}`}
                            >
                              <div className="flex items-start justify-between">
                                <div className="flex-1">
                                  <div className="flex items-center gap-2">
                                    <span className={`text-lg font-semibold ${isRefund ? 'text-red-700' : 'text-green-700'}`}>
                                      {isRefund ? '-' : '+'}${Math.abs(amount).toFixed(2)}
                                    </span>
                                    <Badge 
                                      variant={isRefund ? "destructive" : "default"}
                                      className="text-xs"
                                    >
                                      {isRefund ? 'REFUND' : 'PAYMENT'}
                                    </Badge>
                                    <Badge variant="outline" className="text-xs">
                                      {payment.paymentMethod}
                                    </Badge>
                                  </div>
                                  <div className="mt-2 text-sm text-muted-foreground space-y-1">
                                    <div className="flex items-center gap-4">
                                      <span>
                                        {new Date(payment.createdAt).toLocaleString()}
                                      </span>
                                      <Badge variant={getPaymentStatusColor(payment.paymentStatus) as any} className="text-xs">
                                        {payment.paymentStatus}
                                      </Badge>
                                    </div>
                                    {payment.transactionId && (
                                      <div>Transaction ID: {payment.transactionId}</div>
                                    )}
                                    {payment.reference && (
                                      <div>Reference: {payment.reference}</div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                      
                      {/* Payment Summary */}
                      <div className="mt-4 border-t pt-4 space-y-2">
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">Total Payments:</span>
                          <span className="font-medium">
                            ${selectedOrder.payments
                              .filter(p => parseFloat(p.amount.toString()) > 0)
                              .reduce((sum, p) => sum + parseFloat(p.amount.toString()), 0)
                              .toFixed(2)}
                          </span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">Total Refunds:</span>
                          <span className="font-medium text-red-600">
                            ${Math.abs(selectedOrder.payments
                              .filter(p => parseFloat(p.amount.toString()) < 0)
                              .reduce((sum, p) => sum + parseFloat(p.amount.toString()), 0))
                              .toFixed(2)}
                          </span>
                        </div>
                        <div className="flex justify-between text-sm font-bold border-t pt-2">
                          <span>Net Amount:</span>
                          <span>
                            ${selectedOrder.payments
                              .reduce((sum, p) => sum + parseFloat(p.amount.toString()), 0)
                              .toFixed(2)}
                          </span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">Balance Due:</span>
                          <span className={`font-medium ${
                            (parseFloat(selectedOrder.total.toString()) - 
                             selectedOrder.payments.reduce((sum, p) => sum + parseFloat(p.amount.toString()), 0)) > 0
                              ? 'text-orange-600' 
                              : 'text-green-600'
                          }`}>
                            ${(parseFloat(selectedOrder.total.toString()) - 
                               selectedOrder.payments.reduce((sum, p) => sum + parseFloat(p.amount.toString()), 0))
                               .toFixed(2)}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </DialogContent>
          </Dialog>

          {/* Payment Dialog */}
          <Dialog open={isPaymentDialogOpen} onOpenChange={setIsPaymentDialogOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{isRefund ? "Record Refund" : "Record Payment"}</DialogTitle>
                <DialogDescription>
                  Order #{selectedOrder?.orderNumber}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                {/* Balance Info */}
                {selectedOrder && (
                  <div className="bg-muted p-4 rounded-md space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>Order Total:</span>
                      <span className="font-medium">${parseFloat(selectedOrder.total.toString()).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span>Total Paid:</span>
                      <span className="font-medium">
                        ${selectedOrder.payments.reduce((sum, p) => sum + parseFloat(p.amount.toString()), 0).toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm font-bold border-t pt-2">
                      <span>Balance:</span>
                      <span>
                        ${(parseFloat(selectedOrder.total.toString()) - 
                           selectedOrder.payments.reduce((sum, p) => sum + parseFloat(p.amount.toString()), 0)).toFixed(2)}
                      </span>
                    </div>
                  </div>
                )}
                
                {/* Payment Type Toggle */}
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant={!isRefund ? "default" : "outline"}
                    onClick={() => setIsRefund(false)}
                    className="flex-1"
                  >
                    Payment
                  </Button>
                  <Button
                    type="button"
                    variant={isRefund ? "default" : "outline"}
                    onClick={() => setIsRefund(true)}
                    className="flex-1"
                  >
                    Refund
                  </Button>
                </div>

                <div>
                  <label className="text-sm font-medium">Amount</label>
                  <Input
                    type="number"
                    step="0.01"
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    placeholder="0.00"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Payment Method</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full h-10 px-3 rounded-md border"
                  >
                    <option value="CASH">Cash</option>
                    <option value="CREDIT_CARD">Credit Card</option>
                    <option value="DEBIT_CARD">Debit Card</option>
                    <option value="MOBILE_PAYMENT">Mobile Payment</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium">Transaction ID (Optional)</label>
                  <Input
                    value={transactionId}
                    onChange={(e) => setTransactionId(e.target.value)}
                    placeholder="Transaction reference"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Notes (Optional)</label>
                  <Input
                    value={paymentNotes}
                    onChange={(e) => setPaymentNotes(e.target.value)}
                    placeholder="Additional notes"
                  />
                </div>
                <Button onClick={handlePayment} className="w-full">
                  <IconCash className="mr-2 h-4 w-4" />
                  {isRefund ? "Record Refund" : "Record Payment"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  )
}
