"use client"

import { useEffect, useState } from "react"
import { useRouter, useParams } from "next/navigation"
import { toast } from "sonner"
import { Loader2 } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { SalesOrderForm } from "@/components/tenant/sales-orders/sales-order-form"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"

export default function EditSalesOrderPage() {
  const router = useRouter()
  const params = useParams()
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [salesOrder, setSalesOrder] = useState<any | null>(null)
  const [loading, setLoading] = useState(true)

  // Fetch current tenant
  useEffect(() => {
    const fetchTenant = async () => {
      try {
        const response = await fetch("/api/tenant/current")
        if (response.ok) {
          const tenant = await response.json()
          setTenantId(tenant.id)
        } else {
          toast.error("Failed to load tenant information")
          router.push("/dashboard/sales-orders")
        }
      } catch (error) {
        console.error("Error loading tenant:", error)
        toast.error("Error loading tenant information")
        router.push("/dashboard/sales-orders")
      }
    }
    fetchTenant()
  }, [router])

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
          // Check if order can be edited
          if (!['DRAFT'].includes(data.salesOrder.status)) {
            toast.error("Only draft sales orders can be edited")
            router.push(`/dashboard/sales-orders/${params.id}`)
            return
          }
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

  const handleSubmit = async (data: any) => {
    if (!tenantId || !params.id) return

    try {
      const response = await fetch(
        `/api/tenant/sales-orders/${params.id}?tenantId=${tenantId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ...data,
            tenantId: tenantId,
          }),
        }
      )

      const result = await response.json()

      if (response.ok) {
        toast.success("Sales order updated successfully")
        router.push(`/dashboard/sales-orders/${params.id}`)
      } else {
        toast.error(result.error || "Failed to update sales order")
      }
    } catch (error) {
      console.error("Error updating sales order:", error)
      toast.error("An error occurred while updating the sales order")
    }
  }

  const handleCancel = () => {
    router.push(`/dashboard/sales-orders/${params.id}`)
  }

  if (loading) {
    return (
      <ModuleGuard moduleId="sales-orders">
        <PermissionGuard moduleId="sales-orders" action="update">
          <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
            {/* Header Skeleton */}
            <div>
              <div className="h-9 w-80 bg-muted rounded animate-pulse mb-2" />
              <div className="h-4 w-64 bg-muted rounded animate-pulse" />
            </div>

            {/* Form Card Skeleton */}
            <Card>
              <CardHeader>
                <div className="h-6 w-48 bg-muted rounded animate-pulse" />
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Customer & Date Section */}
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="space-y-2">
                    <div className="h-4 w-24 bg-muted rounded animate-pulse" />
                    <div className="h-10 w-full bg-muted rounded animate-pulse" />
                  </div>
                  <div className="space-y-2">
                    <div className="h-4 w-24 bg-muted rounded animate-pulse" />
                    <div className="h-10 w-full bg-muted rounded animate-pulse" />
                  </div>
                </div>

                {/* Order Date & Expected Delivery */}
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="space-y-2">
                    <div className="h-4 w-28 bg-muted rounded animate-pulse" />
                    <div className="h-10 w-full bg-muted rounded animate-pulse" />
                  </div>
                  <div className="space-y-2">
                    <div className="h-4 w-40 bg-muted rounded animate-pulse" />
                    <div className="h-10 w-full bg-muted rounded animate-pulse" />
                  </div>
                </div>

                {/* Reference */}
                <div className="space-y-2">
                  <div className="h-4 w-24 bg-muted rounded animate-pulse" />
                  <div className="h-10 w-full bg-muted rounded animate-pulse" />
                </div>

                {/* Order Items Section */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="h-6 w-32 bg-muted rounded animate-pulse" />
                    <div className="h-10 w-32 bg-muted rounded animate-pulse" />
                  </div>
                  
                  {/* Items Table */}
                  <div className="space-y-3 border rounded-lg p-4">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="grid grid-cols-12 gap-4 items-center">
                        <div className="col-span-5">
                          <div className="h-10 w-full bg-muted rounded animate-pulse" />
                        </div>
                        <div className="col-span-2">
                          <div className="h-10 w-full bg-muted rounded animate-pulse" />
                        </div>
                        <div className="col-span-2">
                          <div className="h-10 w-full bg-muted rounded animate-pulse" />
                        </div>
                        <div className="col-span-2">
                          <div className="h-10 w-full bg-muted rounded animate-pulse" />
                        </div>
                        <div className="col-span-1">
                          <div className="h-10 w-10 bg-muted rounded animate-pulse" />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Totals */}
                  <div className="flex justify-end">
                    <div className="space-y-3 w-72">
                      {[1, 2, 3].map((i) => (
                        <div key={i} className="flex justify-between items-center">
                          <div className="h-4 w-24 bg-muted rounded animate-pulse" />
                          <div className="h-4 w-32 bg-muted rounded animate-pulse" />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Notes Section */}
                <div className="space-y-2">
                  <div className="h-4 w-16 bg-muted rounded animate-pulse" />
                  <div className="h-24 w-full bg-muted rounded animate-pulse" />
                </div>

                {/* Action Buttons */}
                <div className="flex justify-end gap-4">
                  <div className="h-10 w-24 bg-muted rounded animate-pulse" />
                  <div className="h-10 w-32 bg-muted rounded animate-pulse" />
                </div>
              </CardContent>
            </Card>

            {/* Loading indicator */}
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              <span className="ml-2 text-muted-foreground">Loading sales order form...</span>
            </div>
          </div>
        </PermissionGuard>
      </ModuleGuard>
    )
  }

  if (!salesOrder || !tenantId) {
    return (
      <ModuleGuard moduleId="sales-orders">
        <PermissionGuard moduleId="sales-orders" action="update">
          <div className="flex h-full items-center justify-center">
            <div className="text-center">
              <h2 className="text-2xl font-bold mb-2">Sales Order Not Found</h2>
              <p className="text-muted-foreground mb-4">
                The sales order you're trying to edit doesn't exist or has been deleted.
              </p>
            </div>
          </div>
        </PermissionGuard>
      </ModuleGuard>
    )
  }

  return (
    <ModuleGuard moduleId="sales-orders">
      <PermissionGuard moduleId="sales-orders" action="update">
        <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              Edit Sales Order: {salesOrder.soNumber}
            </h1>
            <p className="text-muted-foreground">Update sales order details</p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Sales Order Details</CardTitle>
            </CardHeader>
            <CardContent>
              <SalesOrderForm
                salesOrder={salesOrder}
                onSubmit={handleSubmit}
                onCancel={handleCancel}
                tenantId={tenantId}
              />
            </CardContent>
          </Card>
        </div>
      </PermissionGuard>
    </ModuleGuard>
  )
}
