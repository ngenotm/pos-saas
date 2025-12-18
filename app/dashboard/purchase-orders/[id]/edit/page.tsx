"use client"

import { useEffect, useState } from "react"
import { useRouter, useParams } from "next/navigation"
import { toast } from "sonner"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { PurchaseOrderForm } from "@/components/tenant/purchase-orders/purchase-order-form"
import { ModuleGuard } from "@/components/auth/ModuleGuard"

export default function EditPurchaseOrderPage() {
  const router = useRouter()
  const params = useParams()
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [purchaseOrder, setPurchaseOrder] = useState<any>(null)
  const [loading, setLoading] = useState(true)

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

  const handleSubmit = async (data: any) => {
    try {
      const response = await fetch(
        `/api/tenant/purchase-orders/${params.id}?tenantId=${tenantId}`,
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

      if (!response.ok) {
        throw new Error(result.error || "Failed to update purchase order")
      }

      toast.success("Purchase order updated successfully")
      router.push(`/dashboard/purchase-orders/${params.id}`)
    } catch (error: any) {
      console.error("Error updating purchase order:", error)
      toast.error(error.message || "Failed to update purchase order")
      throw error
    }
  }

  const handleCancel = () => {
    router.push(`/dashboard/purchase-orders/${params.id}`)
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

  return (
    <ModuleGuard moduleId="purchase-orders">
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Edit Purchase Order</h1>
          <p className="text-muted-foreground">
            Update purchase order {purchaseOrder.poNumber}
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Purchase Order Details</CardTitle>
          </CardHeader>
          <CardContent>
            <PurchaseOrderForm
              purchaseOrder={purchaseOrder}
              onSubmit={handleSubmit}
              onCancel={handleCancel}
              tenantId={tenantId!}
            />
          </CardContent>
        </Card>
      </div>
    </ModuleGuard>
  )
}