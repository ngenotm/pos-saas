"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { IconArrowLeft } from "@tabler/icons-react"
import { BillForm } from "@/components/tenant/bills/bill-form"
import { toast } from "sonner"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"

export default function EditBillPage() {
  const params = useParams()
  const router = useRouter()
  const billId = params?.id as string
  const [bill, setBill] = useState<any | null>(null)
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

  // Fetch bill
  useEffect(() => {
    const fetchBill = async () => {
      if (!tenantId || !billId) return

      setLoading(true)
      try {
        const response = await fetch(`/api/tenant/bills/${billId}?tenantId=${tenantId}`)
        const data = await response.json()

        if (response.ok) {
          // Check if bill can be edited
          if (data.bill.status !== "DRAFT") {
            toast.error("Only draft bills can be edited")
            router.push(`/dashboard/bills/${billId}`)
            return
          }
          setBill(data.bill)
        } else {
          toast.error("Failed to load bill", {
            description: data.error,
          })
          router.push("/dashboard/bills")
        }
      } catch (error) {
        console.error("Error loading bill:", error)
        toast.error("Error loading bill")
        router.push("/dashboard/bills")
      } finally {
        setLoading(false)
      }
    }
    fetchBill()
  }, [tenantId, billId, router])

  const handleUpdateBill = async (data: any) => {
    if (!tenantId || !billId) return

    try {
      const response = await fetch(`/api/tenant/bills/${billId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, tenantId }),
      })

      const result = await response.json()

      if (response.ok) {
        toast.success("Bill updated successfully")
        router.push(`/dashboard/bills/${billId}`)
      } else {
        toast.error("Failed to update bill", {
          description: result.error,
        })
      }
    } catch (error) {
      console.error("Error updating bill:", error)
      toast.error("Error updating bill")
    }
  }

  if (loading || !bill) {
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
      <PermissionGuard moduleId="bills" action="update">
        <div className="container mx-auto py-6 space-y-6">
          {/* Header */}
          <div className="flex items-center gap-4">
            <Button variant="outline" size="icon" onClick={() => router.back()}>
              <IconArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-3xl font-bold">Edit Bill</h1>
              <p className="text-muted-foreground">Update bill {bill.billNumber}</p>
            </div>
          </div>

          {/* Form */}
          <Card>
            <CardHeader>
              <CardTitle>Bill Information</CardTitle>
              <CardDescription>
                Modify the bill details and line items
              </CardDescription>
            </CardHeader>
            <CardContent>
              <BillForm
                bill={bill}
                tenantId={tenantId!}
                onSubmit={handleUpdateBill}
                onCancel={() => router.back()}
              />
            </CardContent>
          </Card>
        </div>
      </PermissionGuard>
    </ModuleGuard>
  )
}
