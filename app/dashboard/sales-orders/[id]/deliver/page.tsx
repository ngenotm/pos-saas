"use client"

import { useEffect, useState } from "react"
import { useRouter, useParams } from "next/navigation"
import Link from "next/link"
import { toast } from "sonner"
import { format } from "date-fns"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { IconArrowLeft, IconCheck, IconTruck } from "@tabler/icons-react"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"

interface SalesOrder {
  id: string
  soNumber: string
  customerId: string
  storeId: string
  orderDate: string
  expectedDeliveryDate: string | null
  status: string
  customer: {
    id: string
    firstName: string
    lastName: string
  }
  store: {
    id: string
    name: string
  }
  items: Array<{
    id: string
    productId: string | null
    variantCombinationId: string | null
    description: string
    quantity: number
    unitPrice: number
    deliveredQty: number
    product: {
      id: string
      name: string
      sku: string | null
      stock: number
    } | null
    variantCombination: {
      id: string
      sku: string
      stock: number
      options: Array<{
        option: {
          value: string
          template: {
            name: string
          }
        }
      }>
    } | null
  }>
}

interface DeliverItem {
  itemId: string
  deliverQty: number
}

function formatVariantName(variantCombination: any) {
  if (!variantCombination?.options || variantCombination.options.length === 0) {
    return variantCombination?.sku || ""
  }
  return variantCombination.options
    .map((opt: any) => `${opt.option.template.name}: ${opt.option.value}`)
    .join(", ")
}

export default function DeliverSalesOrderPage() {
  const router = useRouter()
  const params = useParams()
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [salesOrder, setSalesOrder] = useState<SalesOrder | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [deliverQuantities, setDeliverQuantities] = useState<Record<string, number>>({})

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

  // Fetch sales order
  useEffect(() => {
    const fetchSalesOrder = async () => {
      if (!tenantId || !params.id) return

      try {
        const response = await fetch(
          `/api/tenant/sales-orders/${params.id}?tenantId=${tenantId}`
        )
        const data = await response.json()

        if (response.ok) {
          setSalesOrder(data.salesOrder)
          // Initialize deliver quantities with remaining amounts
          const initialQtys: Record<string, number> = {}
          data.salesOrder.items.forEach((item: any) => {
            const remaining =
              parseFloat(item.quantity.toString()) -
              parseFloat(item.deliveredQty.toString())
            initialQtys[item.id] = Math.max(0, remaining)
          })
          setDeliverQuantities(initialQtys)
        } else {
          toast.error(data.error || "Failed to load sales order")
          router.push("/dashboard/sales-orders")
        }
      } catch (error) {
        console.error("Error fetching sales order:", error)
        toast.error("Failed to load sales order")
        router.push("/dashboard/sales-orders")
      } finally {
        setLoading(false)
      }
    }

    fetchSalesOrder()
  }, [tenantId, params.id, router])

  const handleDeliverQtyChange = (itemId: string, value: string) => {
    const numValue = parseFloat(value) || 0
    setDeliverQuantities((prev) => ({
      ...prev,
      [itemId]: numValue,
    }))
  }

  const handleDeliverAll = () => {
    if (!salesOrder) return
    const allQtys: Record<string, number> = {}
    salesOrder.items.forEach((item) => {
      const remaining =
        parseFloat(item.quantity.toString()) -
        parseFloat(item.deliveredQty.toString())
      
      // Get available stock
      const availableStock = item.variantCombination 
        ? item.variantCombination.stock 
        : (item.product?.stock || 0)
      
      // Set delivery qty to minimum of remaining and available stock
      allQtys[item.id] = Math.min(Math.max(0, remaining), availableStock)
    })
    setDeliverQuantities(allQtys)
  }

  const handleClearAll = () => {
    if (!salesOrder) return
    const emptyQtys: Record<string, number> = {}
    salesOrder.items.forEach((item) => {
      emptyQtys[item.id] = 0
    })
    setDeliverQuantities(emptyQtys)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!salesOrder || !tenantId) return

    // Prepare items to deliver
    const itemsToDeliver: DeliverItem[] = []
    Object.entries(deliverQuantities).forEach(([itemId, deliverQty]) => {
      if (deliverQty > 0) {
        itemsToDeliver.push({ itemId, deliverQty })
      }
    })

    if (itemsToDeliver.length === 0) {
      toast.error("Please enter at least one quantity to deliver")
      return
    }

    try {
      setSubmitting(true)

      const response = await fetch(
        `/api/tenant/sales-orders/${salesOrder.id}/deliver?tenantId=${tenantId}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            tenantId,
            items: itemsToDeliver,
            deliveryDate: new Date().toISOString(),
          }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Failed to record delivery")
      }

      toast.success("Items delivered successfully")
      router.push(`/dashboard/sales-orders/${salesOrder.id}`)
    } catch (error: any) {
      console.error("Error delivering items:", error)
      toast.error(error.message || "Failed to record delivery")
    } finally {
      setSubmitting(false)
    }
  }

  const handleCancel = () => {
    if (salesOrder) {
      router.push(`/dashboard/sales-orders/${salesOrder.id}`)
    } else {
      router.push("/dashboard/sales-orders")
    }
  }

  if (!tenantId || loading) {
    return (
      <div className="container mx-auto py-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/4"></div>
          <div className="h-64 bg-gray-200 rounded"></div>
        </div>
      </div>
    )
  }

  if (!salesOrder) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">Sales order not found</p>
      </div>
    )
  }

  const canDeliver = ["CONFIRMED", "PROCESSING", "PARTIALLY_DELIVERED"].includes(
    salesOrder.status
  )

  if (!canDeliver) {
    return (
      <ModuleGuard moduleId="sales-orders">
        <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
          <div className="flex items-center gap-4">
            <Link href={`/dashboard/sales-orders/${salesOrder.id}`}>
              <Button variant="ghost" size="icon">
                <IconArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <div>
              <h1 className="text-3xl font-bold">Deliver Items</h1>
              <p className="text-muted-foreground">{salesOrder.soNumber}</p>
            </div>
          </div>
          <Card>
            <CardContent className="pt-6">
              <p className="text-center text-muted-foreground">
                This sales order cannot deliver items in its current status.
              </p>
            </CardContent>
          </Card>
        </div>
      </ModuleGuard>
    )
  }

  return (
    <ModuleGuard moduleId="sales-orders">
      <PermissionGuard moduleId="sales-orders" action="update">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link href={`/dashboard/sales-orders/${salesOrder.id}`}>
                <Button variant="ghost" size="icon" type="button">
                  <IconArrowLeft className="h-4 w-4" />
                </Button>
              </Link>
              <div>
                <h1 className="text-3xl font-bold">Deliver Items</h1>
                <p className="text-muted-foreground">{salesOrder.soNumber}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" onClick={handleClearAll}>
                Clear All
              </Button>
              <Button type="button" variant="outline" onClick={handleDeliverAll}>
                Deliver All Available
              </Button>
              <Button type="button" variant="outline" onClick={handleCancel}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                <IconCheck className="h-4 w-4 mr-2" />
                {submitting ? "Saving..." : "Record Delivery"}
              </Button>
            </div>
          </div>

          {/* SO Info */}
          <Card>
            <CardHeader>
              <CardTitle>Sales Order Information</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-muted-foreground">Customer</Label>
                <p className="text-sm font-medium">
                  {salesOrder.customer.firstName} {salesOrder.customer.lastName}
                </p>
              </div>
              <div>
                <Label className="text-muted-foreground">Store</Label>
                <p className="text-sm font-medium">{salesOrder.store.name}</p>
              </div>
              <div>
                <Label className="text-muted-foreground">Order Date</Label>
                <p className="text-sm">
                  {format(new Date(salesOrder.orderDate), "PPP")}
                </p>
              </div>
              {salesOrder.expectedDeliveryDate && (
                <div>
                  <Label className="text-muted-foreground">Expected Delivery</Label>
                  <p className="text-sm">
                    {format(new Date(salesOrder.expectedDeliveryDate), "PPP")}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Items to Deliver */}
          <Card>
            <CardHeader>
              <CardTitle>Items to Deliver</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead className="text-right">Available Stock</TableHead>
                    <TableHead className="text-right">Ordered</TableHead>
                    <TableHead className="text-right">Already Delivered</TableHead>
                    <TableHead className="text-right">Remaining</TableHead>
                    <TableHead className="text-right">Deliver Now</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {salesOrder.items.map((item) => {
                    const ordered = parseFloat(item.quantity.toString())
                    const alreadyDelivered = parseFloat(item.deliveredQty.toString())
                    const remaining = ordered - alreadyDelivered
                    const availableStock = item.variantCombination 
                      ? item.variantCombination.stock 
                      : (item.product?.stock || 0)

                    return (
                      <TableRow key={item.id}>
                        <TableCell>
                          <div className="font-medium">{item.description}</div>
                          {item.variantCombination && (
                            <div className="text-sm text-muted-foreground">
                              {formatVariantName(item.variantCombination)}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="font-mono text-sm">
                          {item.variantCombination?.sku || item.product?.sku || "-"}
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge variant={availableStock < remaining ? "destructive" : "default"}>
                            {availableStock}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">{ordered}</TableCell>
                        <TableCell className="text-right">{alreadyDelivered}</TableCell>
                        <TableCell className="text-right">
                          <span className="font-medium">{remaining}</span>
                        </TableCell>
                        <TableCell className="text-right">
                          <Input
                            type="number"
                            min="0"
                            max={Math.min(remaining, availableStock)}
                            step="0.001"
                            value={deliverQuantities[item.id] || 0}
                            onChange={(e) =>
                              handleDeliverQtyChange(item.id, e.target.value)
                            }
                            className="w-24 ml-auto"
                          />
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>

              {salesOrder.items.some((item) => {
                const remaining =
                  parseFloat(item.quantity.toString()) -
                  parseFloat(item.deliveredQty.toString())
                const availableStock = item.variantCombination 
                  ? item.variantCombination.stock 
                  : (item.product?.stock || 0)
                return availableStock < remaining
              }) && (
                <div className="mt-4 p-4 bg-amber-50 border border-amber-200 rounded-lg">
                  <p className="text-sm text-amber-800">
                    <strong>Warning:</strong> Some items have insufficient stock to fulfill the remaining order quantity.
                    You can only deliver up to the available stock quantity.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </form>
      </PermissionGuard>
    </ModuleGuard>
  )
}
