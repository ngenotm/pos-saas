"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { SalesOrderForm } from "@/components/tenant/sales-orders/sales-order-form"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"

export default function NewSalesOrderPage() {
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

  const handleSubmit = async (data: any) => {
    if (!tenantId) return

    try {
      const response = await fetch(
        `/api/tenant/sales-orders?tenantId=${tenantId}`,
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

      if (response.ok) {
        toast.success("Sales order created successfully")
        router.push(`/dashboard/sales-orders/${result.salesOrder.id}`)
      } else {
        toast.error(result.error || "Failed to create sales order")
      }
    } catch (error) {
      console.error("Error creating sales order:", error)
      toast.error("An error occurred while creating the sales order")
    }
  }

  const handleCancel = () => {
    router.push("/dashboard/sales-orders")
  }

  if (!tenantId) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-muted-foreground">Loading...</div>
      </div>
    )
  }

  return (
    <ModuleGuard moduleId="sales-orders">
      <PermissionGuard moduleId="sales-orders" action="create">
        <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">New Sales Order</h1>
            <p className="text-muted-foreground">Create a new sales order</p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Sales Order Details</CardTitle>
            </CardHeader>
            <CardContent>
              <SalesOrderForm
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
