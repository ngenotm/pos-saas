"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { InvoiceForm } from "@/components/tenant/invoices/invoice-form"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"

export default function NewInvoicePage() {
  const router = useRouter()
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchTenant = async () => {
      try {
        const response = await fetch("/api/tenant/current")
        if (response.ok) {
          const tenant = await response.json()
          setTenantId(tenant.id)
        } else {
          toast.error("Failed to load tenant information")
          router.push("/dashboard")
        }
      } catch (error) {
        console.error("Error loading tenant:", error)
        toast.error("Error loading tenant information")
        router.push("/dashboard")
      } finally {
        setLoading(false)
      }
    }
    fetchTenant()
  }, [router])

  const handleSubmit = async (data: any) => {
    if (!tenantId) return

    try {
      const response = await fetch("/api/tenant/invoices", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          tenantId,
          ...data,
        }),
      })

      if (response.ok) {
        const result = await response.json()
        toast.success("Invoice created successfully")
        router.push(`/dashboard/invoices/${result.invoice.id}`)
      } else {
        const error = await response.json()
        toast.error("Failed to create invoice", {
          description: error.error,
        })
      }
    } catch (error) {
      console.error("Error creating invoice:", error)
      toast.error("Error creating invoice")
    }
  }

  const handleCancel = () => {
    router.push("/dashboard/invoices")
  }

  if (loading || !tenantId) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div>Loading...</div>
      </div>
    )
  }

  return (
    <ModuleGuard moduleId="invoices">
      <PermissionGuard moduleId="invoices" action="create">
        <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Create Invoice</h2>
            <p className="text-muted-foreground">
              Create a new invoice for your customer
            </p>
          </div>

          <InvoiceForm
            tenantId={tenantId}
            onSubmit={handleSubmit}
            onCancel={handleCancel}
          />
        </div>
      </PermissionGuard>
    </ModuleGuard>
  )
}
