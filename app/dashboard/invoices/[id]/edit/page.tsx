"use client"

import { useEffect, useState } from "react"
import { useRouter, useParams } from "next/navigation"
import { toast } from "sonner"
import { InvoiceForm } from "@/components/tenant/invoices/invoice-form"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"

interface InvoiceData {
  id: string
  invoiceNumber: string
  invoiceDate: string
  dueDate?: string
  customerId?: string
  orderId?: string
  storeId?: string
  billTo?: string
  billToEmail?: string
  billToPhone?: string
  billToAddress?: string
  billToCity?: string
  billToState?: string
  billToPostalCode?: string
  billToCountry?: string
  shipTo?: string
  shipToAddress?: string
  shipToCity?: string
  shipToState?: string
  shipToPostalCode?: string
  shipToCountry?: string
  subtotal: number
  taxAmount: number
  discountAmount: number
  total: number
  amountPaid: number
  amountDue: number
  status: string
  paymentStatus: string
  notes?: string
  terms?: string
  items: Array<{
    id: string
    lineNumber: number
    productId?: string
    productName: string
    variantId?: string
    description?: string
    quantity: number
    unitPrice: number
    taxRate: number
    taxAmount: number
    discountAmount: number
    total: number
  }>
}

export default function EditInvoicePage() {
  const router = useRouter()
  const params = useParams()
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [invoice, setInvoice] = useState<InvoiceData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchTenant = async () => {
      try {
        const response = await fetch("/api/tenant/current")
        if (response.ok) {
          const tenant = await response.json()
          console.log("Tenant loaded:", tenant)
          setTenantId(tenant.id)
        } else {
          console.error("Failed to fetch tenant:", response.status)
          setError("Failed to load tenant information")
          toast.error("Failed to load tenant information")
          setLoading(false)
        }
      } catch (error) {
        console.error("Error loading tenant:", error)
        setError("Error loading tenant information")
        toast.error("Error loading tenant information")
        setLoading(false)
      }
    }
    fetchTenant()
  }, [])

  useEffect(() => {
    const fetchInvoice = async () => {
      if (!tenantId || !params.id) {
        console.log("Missing tenantId or params.id:", { tenantId, paramId: params.id })
        return
      }

      console.log("Fetching invoice:", params.id, "for tenant:", tenantId)
      setLoading(true)
      setError(null)
      
      try {
        const url = `/api/tenant/invoices/${params.id}?tenantId=${tenantId}`
        console.log("Fetching from URL:", url)
        
        const response = await fetch(url)
        console.log("Response status:", response.status)
        
        if (response.ok) {
          const data = await response.json()
          console.log("Invoice data received:", data)
          
          // Check if invoice can be edited
          if (data.status === "VOID") {
            toast.error("Cannot edit a voided invoice")
            router.push(`/dashboard/invoices/${params.id}`)
            return
          }
          
          if (data.status === "PAID" || data.paymentStatus === "PAID") {
            toast.error("Cannot edit a paid invoice")
            router.push(`/dashboard/invoices/${params.id}`)
            return
          }
          
          setInvoice(data)
        } else {
          const errorData = await response.json().catch(() => ({ error: "Unknown error" }))
          console.error("Failed to load invoice:", response.status, errorData)
          setError(`Failed to load invoice: ${errorData.error || response.statusText}`)
          toast.error("Failed to load invoice")
        }
      } catch (error) {
        console.error("Error loading invoice:", error)
        setError("Error loading invoice")
        toast.error("Error loading invoice")
      } finally {
        setLoading(false)
      }
    }

    if (tenantId && params.id) {
      fetchInvoice()
    }
  }, [tenantId, params.id, router])

  const handleSubmit = async (data: any) => {
    if (!tenantId || !params.id) return

    try {
      const response = await fetch(`/api/tenant/invoices/${params.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          tenantId,
          ...data,
        }),
      })

      if (response.ok) {
        toast.success("Invoice updated successfully")
        router.push(`/dashboard/invoices/${params.id}`)
      } else {
        const error = await response.json()
        toast.error("Failed to update invoice", {
          description: error.error,
        })
      }
    } catch (error) {
      console.error("Error updating invoice:", error)
      toast.error("Error updating invoice")
    }
  }

  const handleCancel = () => {
    router.push(`/dashboard/invoices/${params.id}`)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="space-y-4 text-center">
          <div className="text-lg">Loading invoice...</div>
          <div className="text-sm text-muted-foreground">
            TenantId: {tenantId || "Loading..."}
          </div>
          <div className="text-sm text-muted-foreground">
            Invoice ID: {params.id}
          </div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="space-y-4 text-center">
          <div className="text-lg text-red-600">Error loading invoice</div>
          <div className="text-sm text-muted-foreground">{error}</div>
          <button
            onClick={() => router.push("/dashboard/invoices")}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            Back to Invoices
          </button>
        </div>
      </div>
    )
  }

  if (!invoice) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="space-y-4 text-center">
          <div className="text-lg">Invoice not found</div>
          <button
            onClick={() => router.push("/dashboard/invoices")}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            Back to Invoices
          </button>
        </div>
      </div>
    )
  }

  // Transform invoice data for the form
  const initialData = {
    customerId: invoice.customerId,
    orderId: invoice.orderId,
    storeId: invoice.storeId,
    invoiceDate: new Date(invoice.invoiceDate),
    dueDate: invoice.dueDate ? new Date(invoice.dueDate) : undefined,
    billTo: invoice.billTo,
    billToEmail: invoice.billToEmail,
    billToPhone: invoice.billToPhone,
    billToAddress: invoice.billToAddress,
    billToCity: invoice.billToCity,
    billToState: invoice.billToState,
    billToPostalCode: invoice.billToPostalCode,
    billToCountry: invoice.billToCountry,
    shipTo: invoice.shipTo,
    shipToAddress: invoice.shipToAddress,
    shipToCity: invoice.shipToCity,
    shipToState: invoice.shipToState,
    shipToPostalCode: invoice.shipToPostalCode,
    shipToCountry: invoice.shipToCountry,
    notes: invoice.notes,
    terms: invoice.terms,
    status: invoice.status,
    items: invoice.items.map(item => ({
      id: item.id,
      productId: item.productId || "",
      productName: item.productName,
      variantId: item.variantId,
      description: item.description || "",
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      taxRate: item.taxRate,
      taxAmount: item.taxAmount,
      discountAmount: item.discountAmount,
      total: item.total,
    })),
  }

  return (
    <ModuleGuard moduleId="financial">
      <PermissionGuard moduleId="financial" action="update">
        <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Edit Invoice</h2>
            <p className="text-muted-foreground">
              Update invoice {invoice.invoiceNumber}
            </p>
          </div>

          <InvoiceForm
            tenantId={tenantId!}
            initialData={initialData}
            onSubmit={handleSubmit}
            onCancel={handleCancel}
          />
        </div>
      </PermissionGuard>
    </ModuleGuard>
  )
}
