"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { IconArrowLeft } from "@tabler/icons-react"
import { BillForm } from "@/components/tenant/bills/bill-form"
import { toast } from "sonner"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"

export default function NewBillPage() {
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
          router.push("/dashboard/bills")
        }
      } catch (error) {
        console.error("Error loading tenant:", error)
        toast.error("Error loading tenant information")
        router.push("/dashboard/bills")
      }
    }
    fetchTenant()
  }, [router])

  const handleCreateBill = async (data: any) => {
    if (!tenantId) return

    try {
      const response = await fetch("/api/tenant/bills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, tenantId }),
      })

      const result = await response.json()

      if (response.ok) {
        toast.success("Bill created successfully")
        router.push(`/dashboard/bills/${result.bill.id}`)
      } else {
        toast.error("Failed to create bill", {
          description: result.error,
        })
      }
    } catch (error) {
      console.error("Error creating bill:", error)
      toast.error("Error creating bill")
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

  return (
    <ModuleGuard moduleId="bills">
      <PermissionGuard moduleId="bills" action="create">
        <div className="container mx-auto py-6 space-y-6">
          {/* Header */}
          <div className="flex items-center gap-4">
            <Button variant="outline" size="icon" onClick={() => router.back()}>
              <IconArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-3xl font-bold">Create New Bill</h1>
              <p className="text-muted-foreground">Add a new supplier bill</p>
            </div>
          </div>

          {/* Form */}
          <Card>
            <CardHeader>
              <CardTitle>Bill Information</CardTitle>
              <CardDescription>
                Enter the bill details and line items
              </CardDescription>
            </CardHeader>
            <CardContent>
              <BillForm
                tenantId={tenantId}
                onSubmit={handleCreateBill}
                onCancel={() => router.back()}
              />
            </CardContent>
          </Card>
        </div>
      </PermissionGuard>
    </ModuleGuard>
  )
}
