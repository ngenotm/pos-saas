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
  IconPackage,
  IconFileInvoice,
} from "@tabler/icons-react"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"

interface PurchaseOrder {
  id: string
  poNumber: string
  supplierId: string
  storeId: string
  orderDate: string
  expectedDate: string | null
  receivedDate: string | null
  reference: string | null
  subtotal: number
  taxAmount: number
  total: number
  status: string
  notes: string | null
  createdAt: string
  updatedAt: string
  supplier: {
    id: string
    name: string
    email: string | null
    phone: string | null
  }
  store: {
    id: string
    name: string
  }
  items: Array<{
    id: string
    productId: string | null
    description: string
    quantity: number
    unitPrice: number
    receivedQty: number
    subtotal: number
    taxAmount: number
    total: number
    product: {
      id: string
      name: string
      sku: string | null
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
    case "SUBMITTED":
      return "default"
    case "CONFIRMED":
      return "default"
    case "PARTIALLY_RECEIVED":
      return "default"
    case "RECEIVED":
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
    case "SUBMITTED":
      return "Submitted"
    case "CONFIRMED":
      return "Confirmed"
    case "PARTIALLY_RECEIVED":
      return "Partially Received"
    case "RECEIVED":
      return "Received"
    case "CANCELLED":
      return "Cancelled"
    case "CLOSED":
      return "Closed"
    default:
      return status
  }
}

export default function PurchaseOrderDetailPage() {
  const router = useRouter()
  const params = useParams()
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [purchaseOrder, setPurchaseOrder] = useState<PurchaseOrder | null>(null)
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
        } else {
          router.push("/login")
        }
      } catch (error) {
        console.error("Error fetching tenant:", error)
        router.push("/login")
      }
    }

    fetchTenant()
  }, [router])

  // Fetch purchase order
  useEffect(() => {
    const fetchPurchaseOrder = async () => {
      if (!tenantId || !params.id) return

      try {
        const response = await fetch(
          `/api/tenant/purchase-orders/${params.id}?tenantId=${tenantId}`
        )
        const data = await response.json()

        if (response.ok) {
          setPurchaseOrder(data.purchaseOrder)
        } else {
          toast.error(data.error || "Failed to load purchase order")
          router.push("/dashboard/purchase-orders")
        }
      } catch (error) {
        console.error("Error fetching purchase order:", error)
        toast.error("Failed to load purchase order")
        router.push("/dashboard/purchase-orders")
      } finally {
        setLoading(false)
      }
    }

    fetchPurchaseOrder()
  }, [tenantId, params.id, router])

  const handleDelete = async () => {
    try {
      setDeleting(true)
      const response = await fetch(
        `/api/tenant/purchase-orders/${params.id}?tenantId=${tenantId}`,
        {
          method: "DELETE",
        }
      )

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || "Failed to delete purchase order")
      }

      toast.success("Purchase order deleted successfully")
      router.push("/dashboard/purchase-orders")
    } catch (error: any) {
      console.error("Error deleting purchase order:", error)
      toast.error(error.message || "Failed to delete purchase order")
      setDeleting(false)
    }
  }

  if (!tenantId) {
    return (
      <div className="container mx-auto py-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/4"></div>
          <div className="h-64 bg-gray-200 rounded"></div>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">Loading purchase order...</p>
      </div>
    )
  }

  if (!purchaseOrder) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">Purchase order not found</p>
      </div>
    )
  }

  const canReceive = ["SUBMITTED", "CONFIRMED", "PARTIALLY_RECEIVED"].includes(
    purchaseOrder.status
  )
  const canEdit = purchaseOrder.status === "DRAFT"
  const canDelete = purchaseOrder.status === "DRAFT"
  const canConvertToBill = ["RECEIVED", "PARTIALLY_RECEIVED"].includes(
    purchaseOrder.status
  )

  return (
    <ModuleGuard moduleId="purchase-orders">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/dashboard/purchase-orders">
              <Button variant="ghost" size="icon">
                <IconArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <div>
              <h1 className="text-3xl font-bold">{purchaseOrder.poNumber}</h1>
              <p className="text-muted-foreground">Purchase order details</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {canReceive && (
              <PermissionGuard moduleId="purchase-orders" action="update">
                <Link href={`/dashboard/purchase-orders/${purchaseOrder.id}/receive`}>
                  <Button variant="default">
                    <IconPackage className="h-4 w-4 mr-2" />
                    Receive Items
                  </Button>
                </Link>
              </PermissionGuard>
            )}
            {canConvertToBill && (
              <PermissionGuard moduleId="bills" action="create">
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="default" disabled={converting}>
                      <IconFileInvoice className="h-4 w-4 mr-2" />
                      {converting ? "Converting..." : "Convert to Bill"}
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Convert to Bill?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This will create a new bill from this purchase order using the received quantities.
                        The purchase order will be marked as CLOSED and cannot be modified after conversion.
                        {purchaseOrder.status === "PARTIALLY_RECEIVED" && (
                          <div className="mt-2 p-2 bg-amber-50 border border-amber-200 rounded text-amber-800">
                            <strong>Note:</strong> Only items with received quantities will be included in the bill.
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
                              `/api/tenant/purchase-orders/${purchaseOrder.id}/convert-to-bill?tenantId=${tenantId}`,
                              { 
                                method: "POST",
                                headers: {
                                  "Content-Type": "application/json",
                                },
                                body: JSON.stringify({
                                  tenantId,
                                  useReceivedQuantities: true,
                                })
                              }
                            )
                            const data = await response.json()
                            if (response.ok) {
                              toast.success(data.message || "Bill created successfully")
                              router.push(`/dashboard/bills/${data.bill.id}`)
                            } else {
                              toast.error(data.error || "Failed to convert to bill")
                              setConverting(false)
                            }
                          } catch (error) {
                            console.error("Error converting to bill:", error)
                            toast.error("Failed to convert to bill")
                            setConverting(false)
                          }
                        }}
                      >
                        Convert to Bill
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </PermissionGuard>
            )}
            {canEdit && (
              <PermissionGuard moduleId="purchase-orders" action="update">
                <Link href={`/dashboard/purchase-orders/${purchaseOrder.id}/edit`}>
                  <Button variant="outline">
                    <IconEdit className="h-4 w-4 mr-2" />
                    Edit
                  </Button>
                </Link>
              </PermissionGuard>
            )}
            {canDelete && (
              <PermissionGuard moduleId="purchase-orders" action="delete">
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
                        This will permanently delete this purchase order. This action cannot be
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

        {/* PO Info */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Purchase Order Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Status</span>
                <Badge variant={getStatusBadgeVariant(purchaseOrder.status)}>
                  {getStatusLabel(purchaseOrder.status)}
                </Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">PO Number</span>
                <span className="font-medium">{purchaseOrder.poNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Supplier</span>
                <span className="font-medium">{purchaseOrder.supplier.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Store</span>
                <span className="font-medium">{purchaseOrder.store.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Order Date</span>
                <span className="font-medium">
                  {format(new Date(purchaseOrder.orderDate), "MMM dd, yyyy")}
                </span>
              </div>
              {purchaseOrder.expectedDate && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Expected Date</span>
                  <span className="font-medium">
                    {format(new Date(purchaseOrder.expectedDate), "MMM dd, yyyy")}
                  </span>
                </div>
              )}
              {purchaseOrder.receivedDate && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Received Date</span>
                  <span className="font-medium">
                    {format(new Date(purchaseOrder.receivedDate), "MMM dd, yyyy")}
                  </span>
                </div>
              )}
              {purchaseOrder.reference && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Reference</span>
                  <span className="font-medium">{purchaseOrder.reference}</span>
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
                  ${parseFloat(purchaseOrder.subtotal.toString()).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Tax</span>
                <span className="font-medium">
                  ${parseFloat(purchaseOrder.taxAmount.toString()).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between border-t pt-4">
                <span className="font-bold text-lg">Total</span>
                <span className="font-bold text-lg">
                  ${parseFloat(purchaseOrder.total.toString()).toFixed(2)}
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
                    <TableHead className="text-right">Received</TableHead>
                    <TableHead className="text-right">Unit Price</TableHead>
                    <TableHead className="text-right">Subtotal</TableHead>
                    <TableHead className="text-right">Tax</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {purchaseOrder.items.map((item) => (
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
                            parseFloat(item.receivedQty.toString()) >=
                            parseFloat(item.quantity.toString())
                              ? "text-green-600"
                              : "text-orange-600"
                          }
                        >
                          {parseFloat(item.receivedQty.toString()).toFixed(2)}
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
        {purchaseOrder.notes && (
          <Card>
            <CardHeader>
              <CardTitle>Notes</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm whitespace-pre-wrap">{purchaseOrder.notes}</p>
            </CardContent>
          </Card>
        )}
      </div>
    </ModuleGuard>
  )
}
