"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { PurchaseOrderForm } from "@/components/tenant/purchase-orders/purchase-order-form"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"

export default function NewPurchaseOrderPage() {
  const router = useRouter()
  const [tenantId, setTenantId] = useState<string | null>(null)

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
          router.push("/dashboard/purchase-orders")
        }
      } catch (error) {
        console.error("Error loading tenant:", error)
        toast.error("Error loading tenant information")
        router.push("/dashboard/purchase-orders")
      }
    }
    fetchTenant()
  }, [router])

  const handleSubmit = async (data: any) => {
    if (!tenantId) return

    try {
      const response = await fetch(
        `/api/tenant/purchase-orders?tenantId=${tenantId}`,
        {
          method: "POST",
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
        throw new Error(result.error || "Failed to create purchase order")
      }

      toast.success("Purchase order created successfully")
      router.push(`/dashboard/purchase-orders/${result.purchaseOrder.id}`)
    } catch (error: any) {
      console.error("Error creating purchase order:", error)
      toast.error(error.message || "Failed to create purchase order")
      throw error
    }
  }

  const handleCancel = () => {
    router.push("/dashboard/purchase-orders")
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

  return (
    <ModuleGuard moduleId="purchase-orders">
      <PermissionGuard moduleId="purchase-orders" action="create">
        <div className="space-y-6">
          <div>
            <h1 className="text-3xl font-bold">New Purchase Order</h1>
            <p className="text-muted-foreground">Create a new purchase order</p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Purchase Order Details</CardTitle>
            </CardHeader>
            <CardContent>
              <PurchaseOrderForm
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
