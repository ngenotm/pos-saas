"use client"

import { useEffect, useState } from "react"
import { useRouter, useParams } from "next/navigation"
import Link from "next/link"
import { toast } from "sonner"
import { format } from "date-fns"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import {
  IconEdit,
  IconTrash,
  IconArrowLeft,
  IconTruck,
  IconFileInvoice,
  IconPackage,
} from "@tabler/icons-react"
import { Loader2 } from "lucide-react"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"

interface SalesOrder {
  id: string
  soNumber: string
  customerId: string
  storeId: string
  orderDate: string
  deliveryDate: string | null
  expectedDeliveryDate: string | null
  reference: string | null
  subtotal: number
  taxAmount: number
  total: number
  status: string
  invoiceId: string | null
  notes: string | null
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
    country: string | null
  }
  store: {
    id: string
    name: string
  }
  invoice: {
    id: string
    invoiceNumber: string
    status: string
    total: number
  } | null
  items: Array<{
    id: string
    productId: string | null
    variantCombinationId: string | null
    description: string
    quantity: number
    unitPrice: number
    deliveredQty: number
    subtotal: number
    taxAmount: number
    total: number
    product: {
      id: string
      name: string
      sku: string | null
    } | null
    variantCombination: {
      id: string
      sku: string
      options: Array<{
        option: {
          value: string
          template: {
            name: string
          }
        }
      }>
    } | null
    taxes: Array<{
      id: string
      taxId: string
      taxName: string
      taxRate: number
      taxType: string
      taxAmount: number
    }>
  }>
}

function getStatusBadgeVariant(status: string) {
  switch (status) {
    case "DRAFT":
      return "secondary"
    case "CONFIRMED":
      return "default"
    case "PROCESSING":
      return "default"
    case "PARTIALLY_DELIVERED":
      return "default"
    case "DELIVERED":
      return "default"
    case "INVOICED":
      return "default"
    case "CANCELLED":
      return "destructive"
    case "CLOSED":
      return "outline"
    default:
      return "secondary"
  }
}

function getStatusLabel(status: string) {
  switch (status) {
    case "DRAFT":
      return "Draft"
    case "CONFIRMED":
      return "Confirmed"
    case "PROCESSING":
      return "Processing"
    case "PARTIALLY_DELIVERED":
      return "Partially Delivered"
    case "DELIVERED":
      return "Delivered"
    case "INVOICED":
      return "Invoiced"
    case "CANCELLED":
      return "Cancelled"
    case "CLOSED":
      return "Closed"
    default:
      return status
  }
}

function formatVariantName(variantCombination: any) {
  if (!variantCombination?.options || variantCombination.options.length === 0) {
    return variantCombination?.sku || ""
  }
  return variantCombination.options
    .map((opt: any) => `${opt.option.template.name}: ${opt.option.value}`)
    .join(", ")
}

export default function SalesOrderDetailPage() {
  const router = useRouter()
  const params = useParams()
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [salesOrder, setSalesOrder] = useState<SalesOrder | null>(null)
  const [loading, setLoading] = useState(true)
  const [deleting, setDeleting] = useState(false)
  const [converting, setConverting] = useState(false)

  // Fetch tenant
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

  // Fetch sales order
  useEffect(() => {
    if (!tenantId || !params.id) return

    const fetchSalesOrder = async () => {
      try {
        setLoading(true)
        const response = await fetch(
          `/api/tenant/sales-orders/${params.id}?tenantId=${tenantId}`
        )
        const data = await response.json()

        if (response.ok) {
          setSalesOrder(data.salesOrder)
        } else {
          toast.error(data.error || "Failed to fetch sales order")
          router.push("/dashboard/sales-orders")
        }
      } catch (error) {
        console.error("Error fetching sales order:", error)
        toast.error("Failed to fetch sales order")
        router.push("/dashboard/sales-orders")
      } finally {
        setLoading(false)
      }
    }

    fetchSalesOrder()
  }, [tenantId, params.id, router])

  const handleDelete = async () => {
    if (!tenantId || !salesOrder) return

    try {
      setDeleting(true)
      const response = await fetch(
        `/api/tenant/sales-orders/${salesOrder.id}?tenantId=${tenantId}`,
        {
          method: "DELETE",
        }
      )

      if (response.ok) {
        toast.success("Sales order deleted successfully")
        router.push("/dashboard/sales-orders")
      } else {
        const data = await response.json()
        toast.error(data.error || "Failed to delete sales order")
      }
    } catch (error) {
      console.error("Error deleting sales order:", error)
      toast.error("Failed to delete sales order")
    } finally {
      setDeleting(false)
    }
  }

  if (loading) {
    return (
      <ModuleGuard moduleId="sales-orders">
        <div className="space-y-6">
          {/* Header Skeleton */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="h-10 w-10 bg-muted rounded animate-pulse" />
              <div className="space-y-2">
                <div className="h-8 w-48 bg-muted rounded animate-pulse" />
                <div className="h-4 w-32 bg-muted rounded animate-pulse" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-10 w-32 bg-muted rounded animate-pulse" />
              <div className="h-10 w-32 bg-muted rounded animate-pulse" />
            </div>
          </div>

          {/* Customer & Order Info Cards Skeleton */}
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <div className="h-6 w-40 bg-muted rounded animate-pulse" />
              </CardHeader>
              <CardContent className="space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="flex justify-between">
                    <div className="h-4 w-24 bg-muted rounded animate-pulse" />
                    <div className="h-4 w-32 bg-muted rounded animate-pulse" />
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <div className="h-6 w-40 bg-muted rounded animate-pulse" />
              </CardHeader>
              <CardContent className="space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="flex justify-between">
                    <div className="h-4 w-24 bg-muted rounded animate-pulse" />
                    <div className="h-4 w-32 bg-muted rounded animate-pulse" />
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Order Items Table Skeleton */}
          <Card>
            <CardHeader>
              <div className="h-6 w-32 bg-muted rounded animate-pulse" />
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {/* Table Header */}
                <div className="flex gap-4 pb-2 border-b">
                  <div className="h-4 w-1/4 bg-muted rounded animate-pulse" />
                  <div className="h-4 w-1/6 bg-muted rounded animate-pulse" />
                  <div className="h-4 w-1/6 bg-muted rounded animate-pulse" />
                  <div className="h-4 w-1/6 bg-muted rounded animate-pulse" />
                  <div className="h-4 w-1/6 bg-muted rounded animate-pulse" />
                </div>
                {/* Table Rows */}
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex gap-4 py-3">
                    <div className="h-4 w-1/4 bg-muted rounded animate-pulse" />
                    <div className="h-4 w-1/6 bg-muted rounded animate-pulse" />
                    <div className="h-4 w-1/6 bg-muted rounded animate-pulse" />
                    <div className="h-4 w-1/6 bg-muted rounded animate-pulse" />
                    <div className="h-4 w-1/6 bg-muted rounded animate-pulse" />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Summary Card Skeleton */}
          <Card>
            <CardContent className="pt-6">
              <div className="space-y-3 max-w-xs ml-auto">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="flex justify-between">
                    <div className="h-4 w-24 bg-muted rounded animate-pulse" />
                    <div className="h-4 w-20 bg-muted rounded animate-pulse" />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Loading indicator */}
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            <span className="ml-2 text-muted-foreground">Loading sales order...</span>
          </div>
        </div>
      </ModuleGuard>
    )
  }

  if (!salesOrder) {
    return (
      <ModuleGuard moduleId="sales-orders">
        <div className="flex h-full items-center justify-center">
          <div className="text-center">
            <h2 className="text-2xl font-bold mb-2">Sales Order Not Found</h2>
            <p className="text-muted-foreground mb-4">
              The sales order you're looking for doesn't exist or has been deleted.
            </p>
            <Link href="/dashboard/sales-orders">
              <Button>
                <IconArrowLeft className="mr-2 h-4 w-4" />
                Back to Sales Orders
              </Button>
            </Link>
          </div>
        </div>
      </ModuleGuard>
    )
  }

  const canDeliver = ["CONFIRMED", "PROCESSING", "PARTIALLY_DELIVERED"].includes(
    salesOrder.status
  )
  const canEdit = salesOrder.status === "DRAFT"
  const canDelete = salesOrder.status === "DRAFT" || salesOrder.status === "CANCELLED"
  const canCreateInvoice = ["CONFIRMED", "PROCESSING", "PARTIALLY_DELIVERED", "DELIVERED", "CLOSED"].includes(
    salesOrder.status
  ) && !salesOrder.invoice

  return (
    <ModuleGuard moduleId="sales-orders">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/dashboard/sales-orders">
              <Button variant="ghost" size="icon">
                <IconArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <div>
              <h1 className="text-3xl font-bold">{salesOrder.soNumber}</h1>
              <p className="text-muted-foreground">Sales order details</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {canDeliver && (
              <PermissionGuard moduleId="sales-orders" action="update">
                <Link href={`/dashboard/sales-orders/${salesOrder.id}/deliver`}>
                  <Button variant="default">
                    <IconTruck className="h-4 w-4 mr-2" />
                    Deliver Items
                  </Button>
                </Link>
              </PermissionGuard>
            )}
            {canCreateInvoice && (
              <PermissionGuard moduleId="invoices" action="create">
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="default" disabled={converting}>
                      <IconFileInvoice className="h-4 w-4 mr-2" />
                      {converting ? "Converting..." : "Create Invoice"}
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Create Invoice?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This will create a new invoice from this sales order using the delivered quantities.
                        {salesOrder.status === "PARTIALLY_DELIVERED" && (
                          <div className="mt-2 p-2 bg-amber-50 border border-amber-200 rounded text-amber-800">
                            <strong>Note:</strong> Only items with delivered quantities will be included in the invoice.
                          </div>
                        )}
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={async () => {
                          try {
                            setConverting(true)
                            const response = await fetch(
                              `/api/tenant/sales-orders/${salesOrder.id}/convert-to-invoice`,
                              { 
                                method: "POST",
                                headers: {
                                  "Content-Type": "application/json",
                                },
                                body: JSON.stringify({
                                  tenantId,
                                  useDeliveredQuantities: true,
                                  invoiceDate: new Date().toISOString().split('T')[0],
                                })
                              }
                            )
                            const data = await response.json()
                            if (response.ok) {
                              toast.success(data.message || "Invoice created successfully")
                              router.push(`/dashboard/invoices/${data.invoice.id}`)
                            } else {
                              toast.error(data.error || "Failed to create invoice")
                              setConverting(false)
                            }
                          } catch (error) {
                            console.error("Error creating invoice:", error)
                            toast.error("Failed to create invoice")
                            setConverting(false)
                          }
                        }}
                      >
                        Create Invoice
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </PermissionGuard>
            )}
            {canEdit && (
              <PermissionGuard moduleId="sales-orders" action="update">
                <Link href={`/dashboard/sales-orders/${salesOrder.id}/edit`}>
                  <Button variant="outline">
                    <IconEdit className="h-4 w-4 mr-2" />
                    Edit
                  </Button>
                </Link>
              </PermissionGuard>
            )}
            {canDelete && (
              <PermissionGuard moduleId="sales-orders" action="delete">
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive" disabled={deleting}>
                      <IconTrash className="h-4 w-4 mr-2" />
                      Delete
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This will permanently delete this sales order. This action cannot be
                        undone.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </PermissionGuard>
            )}
          </div>
        </div>

        {/* SO Info */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Sales Order Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Status</span>
                <Badge variant={getStatusBadgeVariant(salesOrder.status)}>
                  {getStatusLabel(salesOrder.status)}
                </Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">SO Number</span>
                <span className="font-medium">{salesOrder.soNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Customer</span>
                <span className="font-medium">
                  {salesOrder.customer.firstName} {salesOrder.customer.lastName}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Store</span>
                <span className="font-medium">{salesOrder.store.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Order Date</span>
                <span className="font-medium">
                  {format(new Date(salesOrder.orderDate), "MMM dd, yyyy")}
                </span>
              </div>
              {salesOrder.expectedDeliveryDate && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Expected Delivery</span>
                  <span className="font-medium">
                    {format(new Date(salesOrder.expectedDeliveryDate), "MMM dd, yyyy")}
                  </span>
                </div>
              )}
              {salesOrder.deliveryDate && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Delivery Date</span>
                  <span className="font-medium">
                    {format(new Date(salesOrder.deliveryDate), "MMM dd, yyyy")}
                  </span>
                </div>
              )}
              {salesOrder.reference && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Reference</span>
                  <span className="font-medium">{salesOrder.reference}</span>
                </div>
              )}
              {salesOrder.invoice && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Invoice</span>
                  <Link
                    href={`/dashboard/invoices/${salesOrder.invoice.id}`}
                    className="font-medium text-blue-600 hover:underline"
                  >
                    {salesOrder.invoice.invoiceNumber}
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Financial Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="font-medium">
                  ${parseFloat(salesOrder.subtotal.toString()).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Tax</span>
                <span className="font-medium">
                  ${parseFloat(salesOrder.taxAmount.toString()).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between border-t pt-4">
                <span className="font-bold text-lg">Total</span>
                <span className="font-bold text-lg">
                  ${parseFloat(salesOrder.total.toString()).toFixed(2)}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Items */}
        <Card>
          <CardHeader>
            <CardTitle>Order Items</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="text-right">Ordered</TableHead>
                    <TableHead className="text-right">Delivered</TableHead>
                    <TableHead className="text-right">Unit Price</TableHead>
                    <TableHead className="text-right">Subtotal</TableHead>
                    <TableHead className="text-right">Tax</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {salesOrder.items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        {item.product ? (
                          <div>
                            <div className="font-medium">{item.product.name}</div>
                            {item.product.sku && (
                              <div className="text-sm text-muted-foreground">
                                SKU: {item.product.sku}
                              </div>
                            )}
                          </div>
                        ) : item.variantCombination ? (
                          <div>
                            <div className="font-medium">
                              {item.variantCombination.sku}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {formatVariantName(item.variantCombination)}
                            </div>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>{item.description}</TableCell>
                      <TableCell className="text-right">
                        {parseFloat(item.quantity.toString()).toFixed(2)}
                      </TableCell>
                      <TableCell className="text-right">
                        <span
                          className={
                            parseFloat(item.deliveredQty.toString()) >=
                            parseFloat(item.quantity.toString())
                              ? "text-green-600"
                              : "text-orange-600"
                          }
                        >
                          {parseFloat(item.deliveredQty.toString()).toFixed(2)}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        ${parseFloat(item.unitPrice.toString()).toFixed(2)}
                      </TableCell>
                      <TableCell className="text-right">
                        ${parseFloat(item.subtotal.toString()).toFixed(2)}
                      </TableCell>
                      <TableCell className="text-right">
                        ${parseFloat(item.taxAmount.toString()).toFixed(2)}
                        {item.taxes.length > 0 && (
                          <div className="text-xs text-muted-foreground">
                            {item.taxes.map((t) => t.taxName).join(", ")}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        ${parseFloat(item.total.toString()).toFixed(2)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {/* Notes */}
        {salesOrder.notes && (
          <Card>
            <CardHeader>
              <CardTitle>Notes</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm whitespace-pre-wrap">{salesOrder.notes}</p>
            </CardContent>
          </Card>
        )}
      </div>
    </ModuleGuard>
  )
}
