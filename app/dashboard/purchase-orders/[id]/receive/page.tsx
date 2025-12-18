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
import { IconArrowLeft, IconCheck } from "@tabler/icons-react"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"

interface PurchaseOrder {
  id: string
  poNumber: string
  supplierId: string
  storeId: string
  orderDate: string
  expectedDate: string | null
  status: string
  supplier: {
    id: string
    name: string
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
    product: {
      id: string
      name: string
      sku: string | null
    } | null
  }>
}

interface ReceiveItem {
  itemId: string
  receiveQty: number
}

export default function ReceivePurchaseOrderPage() {
  const router = useRouter()
  const params = useParams()
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [purchaseOrder, setPurchaseOrder] = useState<PurchaseOrder | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [receiveQuantities, setReceiveQuantities] = useState<Record<string, number>>({})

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
          // Initialize receive quantities with remaining amounts
          const initialQtys: Record<string, number> = {}
          data.purchaseOrder.items.forEach((item: any) => {
            const remaining =
              parseFloat(item.quantity.toString()) -
              parseFloat(item.receivedQty.toString())
            initialQtys[item.id] = Math.max(0, remaining)
          })
          setReceiveQuantities(initialQtys)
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

  const handleReceiveQtyChange = (itemId: string, value: string) => {
    const numValue = parseFloat(value) || 0
    setReceiveQuantities((prev) => ({
      ...prev,
      [itemId]: numValue,
    }))
  }

  const handleReceiveAll = () => {
    if (!purchaseOrder) return
    const allQtys: Record<string, number> = {}
    purchaseOrder.items.forEach((item) => {
      const remaining =
        parseFloat(item.quantity.toString()) -
        parseFloat(item.receivedQty.toString())
      allQtys[item.id] = Math.max(0, remaining)
    })
    setReceiveQuantities(allQtys)
  }

  const handleClearAll = () => {
    if (!purchaseOrder) return
    const emptyQtys: Record<string, number> = {}
    purchaseOrder.items.forEach((item) => {
      emptyQtys[item.id] = 0
    })
    setReceiveQuantities(emptyQtys)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!purchaseOrder || !tenantId) return

    // Prepare items to receive
    const itemsToReceive: ReceiveItem[] = []
    Object.entries(receiveQuantities).forEach(([itemId, receiveQty]) => {
      if (receiveQty > 0) {
        itemsToReceive.push({ itemId, receiveQty })
      }
    })

    if (itemsToReceive.length === 0) {
      toast.error("Please enter at least one quantity to receive")
      return
    }

    try {
      setSubmitting(true)

      const response = await fetch(
        `/api/tenant/purchase-orders/${purchaseOrder.id}/receive?tenantId=${tenantId}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            tenantId,
            items: itemsToReceive,
            receivedDate: new Date().toISOString(),
          }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Failed to record received items")
      }

      toast.success("Items received successfully")
      router.push(`/dashboard/purchase-orders/${purchaseOrder.id}`)
    } catch (error: any) {
      console.error("Error receiving items:", error)
      toast.error(error.message || "Failed to record received items")
    } finally {
      setSubmitting(false)
    }
  }

  const handleCancel = () => {
    if (purchaseOrder) {
      router.push(`/dashboard/purchase-orders/${purchaseOrder.id}`)
    } else {
      router.push("/dashboard/purchase-orders")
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

  if (!canReceive) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Link href={`/dashboard/purchase-orders/${purchaseOrder.id}`}>
            <Button variant="ghost" size="icon">
              <IconArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold">Receive Items</h1>
            <p className="text-muted-foreground">{purchaseOrder.poNumber}</p>
          </div>
        </div>
        <Card>
          <CardContent className="pt-6">
            <p className="text-center text-muted-foreground">
              This purchase order cannot receive items in its current status.
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <ModuleGuard moduleId="purchase-orders">
      <PermissionGuard moduleId="purchase-orders" action="update">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link href={`/dashboard/purchase-orders/${purchaseOrder.id}`}>
                <Button variant="ghost" size="icon" type="button">
                  <IconArrowLeft className="h-4 w-4" />
                </Button>
              </Link>
              <div>
                <h1 className="text-3xl font-bold">Receive Items</h1>
                <p className="text-muted-foreground">{purchaseOrder.poNumber}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" onClick={handleClearAll}>
                Clear All
              </Button>
              <Button type="button" variant="outline" onClick={handleReceiveAll}>
                Receive All Remaining
              </Button>
              <Button type="button" variant="outline" onClick={handleCancel}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                <IconCheck className="h-4 w-4 mr-2" />
                {submitting ? "Saving..." : "Record Receipt"}
              </Button>
            </div>
          </div>

          {/* PO Info */}
          <Card>
            <CardHeader>
              <CardTitle>Purchase Order Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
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
            </CardContent>
          </Card>

          {/* Items */}
          <Card>
            <CardHeader>
              <CardTitle>Receive Items</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead className="text-right">Ordered Qty</TableHead>
                      <TableHead className="text-right">Already Received</TableHead>
                      <TableHead className="text-right">Remaining</TableHead>
                      <TableHead className="text-right w-[150px]">Receive Now</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {purchaseOrder.items.map((item) => {
                      const orderedQty = parseFloat(item.quantity.toString())
                      const receivedQty = parseFloat(item.receivedQty.toString())
                      const remaining = orderedQty - receivedQty

                      return (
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
                            {orderedQty.toFixed(2)}
                          </TableCell>
                          <TableCell className="text-right">
                            {receivedQty >= orderedQty ? (
                              <Badge variant="default">Complete</Badge>
                            ) : receivedQty > 0 ? (
                              <span className="text-orange-600">{receivedQty.toFixed(2)}</span>
                            ) : (
                              <span className="text-muted-foreground">0.00</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            {remaining > 0 ? (
                              <span className="font-medium">{remaining.toFixed(2)}</span>
                            ) : (
                              <span className="text-muted-foreground">0.00</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <Input
                              type="number"
                              step="0.01"
                              min="0"
                              max={remaining}
                              value={receiveQuantities[item.id] || 0}
                              onChange={(e) =>
                                handleReceiveQtyChange(item.id, e.target.value)
                              }
                              disabled={remaining <= 0}
                              className="text-right"
                            />
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
              <div className="mt-4 text-sm text-muted-foreground">
                <p>
                  Enter the quantities received for each item. The system will automatically
                  update the purchase order status based on the received quantities.
                </p>
              </div>
            </CardContent>
          </Card>
        </form>
      </PermissionGuard>
    </ModuleGuard>
  )
}
