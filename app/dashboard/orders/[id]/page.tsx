"use client"

import { useEffect, useState } from "react"
import { useRouter, useParams } from "next/navigation"
import { Button } from "@/components/ui/button"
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
import { Separator } from "@/components/ui/separator"
import { toast } from "sonner"
import {
  IconArrowLeft,
  IconReceipt,
  IconUser,
  IconMapPin,
  IconCalendar,
  IconCreditCard,
  IconPackage,
  IconTruck,
  IconFileText,
  IconCash,
  IconRotateClockwise,
  IconPrinter,
} from "@tabler/icons-react"
import Link from "next/link"

interface OrderItem {
  id: string
  productId: string
  variantCombinationId: string | null
  quantity: number
  price: number
  tax: number
  discount: number
  subtotal: number
  refundedQty: number
  notes: string | null
  product: {
    id: string
    name: string
    sku: string
  }
  variantCombination: {
    sku: string
    options: {
      option: {
        value: string
        template: {
          name: string
        }
      }
    }[]
  } | null
}

interface Payment {
  id: string
  amount: number
  paymentMethodId: string
  paymentStatus: string
  transactionId: string | null
  reference: string | null
  notes: string | null
  createdAt: string
  paymentMethod: {
    id: string
    name: string
    isCash: boolean
  }
}

interface Order {
  id: string
  storeId: string
  customerId: string | null
  employeeId: string | null
  posDeviceId: string | null
  cashDrawerSessionId: string | null
  orderNumber: string
  subtotal: number
  tax: number
  discount: number
  tip: number
  total: number
  status: string
  paymentStatus: string
  fulfillmentStatus: string
  isRefund: boolean
  originalOrderId: string | null
  notes: string | null
  createdBy: string | null
  createdAt: string
  updatedAt: string
  customer: {
    id: string
    firstName: string
    lastName: string
    email: string | null
    phone: string | null
    address: string | null
    city: string | null
    state: string | null
    zipCode: string | null
  } | null
  employee: {
    id: string
    firstName: string
    lastName: string
    email: string | null
    role: string
  } | null
  store: {
    id: string
    name: string
    address: string | null
    city: string | null
    state: string | null
    phone: string | null
    email: string | null
  }
  posDevice: {
    id: string
    deviceName: string
    deviceCode: string
  } | null
  cashDrawerSession: {
    id: string
    sessionNumber: string
    isOpen: boolean
    openedAt: string
    closedAt: string | null
  } | null
  items: OrderItem[]
  payments: Payment[]
}

const getStatusColor = (status: string) => {
  const colors: { [key: string]: string } = {
    PENDING: "bg-yellow-100 text-yellow-800 border-yellow-200",
    PROCESSING: "bg-blue-100 text-blue-800 border-blue-200",
    COMPLETED: "bg-green-100 text-green-800 border-green-200",
    CANCELLED: "bg-red-100 text-red-800 border-red-200",
    REFUNDED: "bg-purple-100 text-purple-800 border-purple-200",
    UNPAID: "bg-red-100 text-red-800 border-red-200",
    PAID: "bg-green-100 text-green-800 border-green-200",
    READY: "bg-blue-100 text-blue-800 border-blue-200",
  }
  return colors[status] || "bg-gray-100 text-gray-800 border-gray-200"
}

export default function OrderDetailsPage() {
  const router = useRouter()
  const params = useParams()
  const orderId = params.id as string
  
  const [order, setOrder] = useState<Order | null>(null)
  const [loading, setLoading] = useState(true)
  const [tenantId, setTenantId] = useState<string | null>(null)

  // Fetch current tenant
  useEffect(() => {
    const fetchTenant = async () => {
      try {
        const response = await fetch("/api/tenant/current")
        if (response.ok) {
          const tenant = await response.json()
          setTenantId(tenant.id)
        }
      } catch (error) {
        console.error("Error fetching tenant:", error)
      }
    }
    fetchTenant()
  }, [])

  // Fetch order details
  useEffect(() => {
    if (tenantId && orderId) {
      fetchOrder()
    }
  }, [tenantId, orderId])

  const fetchOrder = async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/tenant/orders/${orderId}?tenantId=${tenantId}`)
      if (response.ok) {
        const data = await response.json()
        setOrder(data)
      } else {
        toast.error("Failed to load order")
        router.push("/dashboard/orders")
      }
    } catch (error) {
      console.error("Error loading order:", error)
      toast.error("Error loading order")
      router.push("/dashboard/orders")
    } finally {
      setLoading(false)
    }
  }

  const handlePrint = () => {
    window.print()
  }

  if (loading) {
    return (
      <div className="container mx-auto py-8 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="flex flex-col items-center gap-4">
            <IconRotateClockwise className="h-8 w-8 animate-spin text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Loading order details...</p>
          </div>
        </div>
      </div>
    )
  }

  if (!order) {
    return (
      <div className="container mx-auto py-8 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <p className="text-lg text-muted-foreground mb-4">Order not found</p>
            <Button onClick={() => router.push("/dashboard/orders")}>
              <IconArrowLeft className="mr-2 h-4 w-4" />
              Back to Orders
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto py-8 px-4 sm:px-6 lg:px-8 max-w-7xl">
      {/* Header */}
      <div className="mb-6 print:mb-4">
        <div className="flex items-center justify-between mb-4 print:hidden">
          <Button
            variant="ghost"
            onClick={() => router.push("/dashboard/orders")}
            className="gap-2"
          >
            <IconArrowLeft className="h-4 w-4" />
            Back to Orders
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={handlePrint} className="gap-2">
              <IconPrinter className="h-4 w-4" />
              Print
            </Button>
          </div>
        </div>

        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight mb-2">
              Order #{order.orderNumber}
            </h1>
            <div className="flex items-center gap-3 flex-wrap">
              <Badge className={getStatusColor(order.status)}>
                {order.status}
              </Badge>
              <Badge className={getStatusColor(order.paymentStatus)}>
                {order.paymentStatus}
              </Badge>
              <Badge className={getStatusColor(order.fulfillmentStatus)}>
                {order.fulfillmentStatus}
              </Badge>
              {order.isRefund && (
                <Badge variant="destructive">REFUND</Badge>
              )}
            </div>
          </div>
          <div className="text-right">
            <p className="text-sm text-muted-foreground">Order Date</p>
            <p className="font-medium">
              {new Date(order.createdAt).toLocaleDateString("en-US", {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </p>
            <p className="text-xs text-muted-foreground">
              {new Date(order.createdAt).toLocaleTimeString("en-US")}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Left Column - Main Content */}
        <div className="md:col-span-2 space-y-6">
          {/* Order Items */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <IconPackage className="h-5 w-5" />
                Order Items
              </CardTitle>
              <CardDescription>
                {order.items.length} item{order.items.length !== 1 ? "s" : ""} in this order
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead className="text-center">Quantity</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead className="text-right">Tax</TableHead>
                    <TableHead className="text-right">Discount</TableHead>
                    <TableHead className="text-right">Subtotal</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {order.items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{item.product?.name || "Unknown Product"}</p>
                          <p className="text-sm text-muted-foreground">
                            SKU: {item.variantCombination?.sku || item.product?.sku || "N/A"}
                          </p>
                          {item.variantCombination && item.variantCombination.options.length > 0 && (
                            <p className="text-xs text-muted-foreground mt-1">
                              {item.variantCombination.options.map((opt) => (
                                <span key={opt.option?.template?.name || opt.option?.value} className="mr-2">
                                  {opt.option?.template?.name}: {opt.option?.value}
                                </span>
                              ))}
                            </p>
                          )}
                          {item.refundedQty > 0 && (
                            <Badge variant="destructive" className="mt-1 text-xs">
                              {item.refundedQty} Refunded
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-center">{item.quantity}</TableCell>
                      <TableCell className="text-right">
                        ${Number(item.price).toFixed(2)}
                      </TableCell>
                      <TableCell className="text-right">
                        ${Number(item.tax).toFixed(2)}
                      </TableCell>
                      <TableCell className="text-right">
                        {item.discount > 0 ? `-$${Number(item.discount).toFixed(2)}` : "-"}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        ${Number(item.subtotal).toFixed(2)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <Separator className="my-4" />

              {/* Order Totals */}
              <div className="space-y-2 max-w-sm ml-auto">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span>${Number(order.subtotal).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Tax</span>
                  <span>${Number(order.tax).toFixed(2)}</span>
                </div>
                {order.discount > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Discount</span>
                    <span className="text-red-600">-${Number(order.discount).toFixed(2)}</span>
                  </div>
                )}
                {order.tip > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Tip</span>
                    <span>${Number(order.tip).toFixed(2)}</span>
                  </div>
                )}
                <Separator />
                <div className="flex justify-between font-bold text-lg">
                  <span>Total</span>
                  <span>${Number(order.total).toFixed(2)}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Payment Information */}
          {order.payments.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <IconCreditCard className="h-5 w-5" />
                  Payment Information
                </CardTitle>
                <CardDescription>
                  {order.payments.length} payment{order.payments.length !== 1 ? "s" : ""} made
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {order.payments.map((payment) => (
                    <div
                      key={payment.id}
                      className="flex items-center justify-between p-3 bg-muted rounded-lg"
                    >
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-background rounded-full">
                          {payment.paymentMethod?.isCash ? (
                            <IconCash className="h-4 w-4" />
                          ) : (
                            <IconCreditCard className="h-4 w-4" />
                          )}
                        </div>
                        <div>
                          <p className="font-medium">{payment.paymentMethod?.name || "Unknown Payment Method"}</p>
                          <p className="text-sm text-muted-foreground">
                            {new Date(payment.createdAt).toLocaleString()}
                          </p>
                          {payment.transactionId && (
                            <p className="text-xs text-muted-foreground">
                              Transaction: {payment.transactionId}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-lg">${Number(payment.amount).toFixed(2)}</p>
                        <Badge
                          variant={payment.paymentStatus === "COMPLETED" ? "default" : "secondary"}
                          className="text-xs"
                        >
                          {payment.paymentStatus}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Notes */}
          {order.notes && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <IconFileText className="h-5 w-5" />
                  Order Notes
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                  {order.notes}
                </p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right Column - Sidebar */}
        <div className="space-y-6">
          {/* Store Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <IconMapPin className="h-5 w-5" />
                Store
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div>
                <p className="font-medium">{order.store.name}</p>
                {order.store.address && (
                  <p className="text-muted-foreground">{order.store.address}</p>
                )}
                {(order.store.city || order.store.state) && (
                  <p className="text-muted-foreground">
                    {order.store.city}
                    {order.store.city && order.store.state && ", "}
                    {order.store.state}
                  </p>
                )}
              </div>
              {order.store.phone && (
                <p className="text-muted-foreground">
                  Phone: {order.store.phone}
                </p>
              )}
              {order.store.email && (
                <p className="text-muted-foreground">
                  Email: {order.store.email}
                </p>
              )}
            </CardContent>
          </Card>

          {/* Customer Information */}
          {order.customer && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <IconUser className="h-5 w-5" />
                  Customer
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div>
                  <p className="font-medium">
                    {order.customer.firstName} {order.customer.lastName}
                  </p>
                  {order.customer.email && (
                    <p className="text-muted-foreground">{order.customer.email}</p>
                  )}
                  {order.customer.phone && (
                    <p className="text-muted-foreground">{order.customer.phone}</p>
                  )}
                </div>
                {(order.customer.address || order.customer.city || order.customer.state) && (
                  <div className="pt-2 border-t">
                    <p className="text-xs font-medium text-muted-foreground mb-1">
                      Shipping Address
                    </p>
                    {order.customer.address && (
                      <p className="text-muted-foreground">{order.customer.address}</p>
                    )}
                    {(order.customer.city || order.customer.state || order.customer.zipCode) && (
                      <p className="text-muted-foreground">
                        {order.customer.city}
                        {order.customer.city && (order.customer.state || order.customer.zipCode) && ", "}
                        {order.customer.state} {order.customer.zipCode}
                      </p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Employee Information */}
          {order.employee && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <IconUser className="h-5 w-5" />
                  Served By
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div>
                  <p className="font-medium">
                    {order.employee.firstName} {order.employee.lastName}
                  </p>
                  <p className="text-muted-foreground capitalize">{order.employee.role}</p>
                  {order.employee.email && (
                    <p className="text-muted-foreground">{order.employee.email}</p>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* POS Device */}
          {order.posDevice && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <IconReceipt className="h-5 w-5" />
                  POS Device
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-sm">
                <p className="font-medium">{order.posDevice.deviceName}</p>
                <p className="text-muted-foreground text-xs">
                  Code: {order.posDevice.deviceCode}
                </p>
              </CardContent>
            </Card>
          )}

          {/* Cash Drawer Session */}
          {order.cashDrawerSession && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <IconCash className="h-5 w-5" />
                  Cash Drawer Session
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div>
                  <Link 
                    href={`/dashboard/cash-drawer-sessions/${order.cashDrawerSession.id}`}
                    className="font-medium text-blue-600 hover:underline"
                  >
                    {order.cashDrawerSession.sessionNumber}
                  </Link>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Status</span>
                  <Badge variant={order.cashDrawerSession.isOpen ? "default" : "secondary"}>
                    {order.cashDrawerSession.isOpen ? "Open" : "Closed"}
                  </Badge>
                </div>
                <div className="flex justify-between pt-2 border-t">
                  <span className="text-muted-foreground">Opened</span>
                  <span className="font-medium text-xs">
                    {new Date(order.cashDrawerSession.openedAt).toLocaleString("en-US", {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                  </span>
                </div>
                {order.cashDrawerSession.closedAt && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Closed</span>
                    <span className="font-medium text-xs">
                      {new Date(order.cashDrawerSession.closedAt).toLocaleString("en-US", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </span>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Timeline */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <IconCalendar className="h-5 w-5" />
                Timeline
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Created</span>
                <span className="font-medium">
                  {new Date(order.createdAt).toLocaleString("en-US", {
                    dateStyle: "short",
                    timeStyle: "short",
                  })}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Last Updated</span>
                <span className="font-medium">
                  {new Date(order.updatedAt).toLocaleString("en-US", {
                    dateStyle: "short",
                    timeStyle: "short",
                  })}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
