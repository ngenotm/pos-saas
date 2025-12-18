"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { toast } from "sonner"
import {
  IconArrowLeft,
  IconEdit,
  IconTrash,
  IconMail,
  IconPhone,
  IconMapPin,
  IconFileText,
  IconCreditCard,
  IconPackage,
  IconReceipt,
} from "@tabler/icons-react"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { SupplierForm } from "@/components/tenant/suppliers/supplier-form"

interface Supplier {
  id: string
  name: string
  email?: string
  phone?: string
  address?: string
  city?: string
  state?: string
  zipCode?: string
  country?: string
  taxId?: string
  registrationNo?: string
  paymentTerms?: string
  creditLimit?: number
  notes?: string
  isActive: boolean
  createdAt: string
  updatedAt: string
  _count?: {
    purchaseOrders: number
    bills: number
  }
  stats?: {
    totalPurchased: number
    totalPaid: number
    totalOutstanding: number
  }
}

export default function SupplierDetailPage() {
  const params = useParams()
  const router = useRouter()
  const supplierId = params?.id as string
  const [supplier, setSupplier] = useState<Supplier | null>(null)
  const [loading, setLoading] = useState(true)
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [isEditOpen, setIsEditOpen] = useState(false)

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
        }
      } catch (error) {
        console.error("Error loading tenant:", error)
        toast.error("Error loading tenant information")
      }
    }
    fetchTenant()
  }, [])

  const fetchSupplier = async () => {
    if (!tenantId || !supplierId) return

    setLoading(true)
    try {
      const response = await fetch(`/api/tenant/suppliers/${supplierId}?tenantId=${tenantId}`)
      const data = await response.json()

      if (response.ok) {
        setSupplier(data.supplier)
      } else {
        toast.error("Failed to load supplier", {
          description: data.error,
        })
        router.push("/dashboard/suppliers")
      }
    } catch (error) {
      console.error("Error loading supplier:", error)
      toast.error("Error loading supplier")
      router.push("/dashboard/suppliers")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (tenantId) {
      fetchSupplier()
    }
  }, [tenantId, supplierId])

  const handleUpdateSupplier = async (data: any) => {
    if (!supplier) return

    try {
      const response = await fetch(`/api/tenant/suppliers/${supplier.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, tenantId }),
      })

      const result = await response.json()

      if (response.ok) {
        toast.success("Supplier updated successfully")
        setIsEditOpen(false)
        fetchSupplier()
      } else {
        toast.error("Failed to update supplier", {
          description: result.error,
        })
      }
    } catch (error) {
      console.error("Error updating supplier:", error)
      toast.error("Error updating supplier")
    }
  }

  const handleDeleteSupplier = async () => {
    if (!supplier) return
    if (!confirm(`Are you sure you want to delete ${supplier.name}?`)) {
      return
    }

    try {
      const response = await fetch(`/api/tenant/suppliers/${supplier.id}?tenantId=${tenantId}`, {
        method: "DELETE",
      })

      if (response.ok) {
        toast.success("Supplier deleted successfully")
        router.push("/dashboard/suppliers")
      } else {
        const result = await response.json()
        toast.error("Failed to delete supplier", {
          description: result.error,
        })
      }
    } catch (error) {
      console.error("Error deleting supplier:", error)
      toast.error("Error deleting supplier")
    }
  }

  if (loading) {
    return (
      <div className="container mx-auto py-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/4"></div>
          <div className="h-64 bg-gray-200 rounded"></div>
        </div>
      </div>
    )
  }

  if (!supplier) {
    return null
  }

  return (
    <ModuleGuard moduleId="suppliers">
      <div className="container mx-auto py-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="outline" size="icon" onClick={() => router.back()}>
              <IconArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-3xl font-bold flex items-center gap-2">
                {supplier.name}
                <Badge variant={supplier.isActive ? "default" : "secondary"}>
                  {supplier.isActive ? "Active" : "Inactive"}
                </Badge>
              </h1>
              <p className="text-muted-foreground">Supplier Details</p>
            </div>
          </div>
          <div className="flex gap-2">
            <PermissionGuard moduleId="suppliers" action="update">
              <Button variant="outline" onClick={() => setIsEditOpen(true)}>
                <IconEdit className="h-4 w-4 mr-2" />
                Edit
              </Button>
            </PermissionGuard>
            <PermissionGuard moduleId="suppliers" action="delete">
              <Button variant="destructive" onClick={handleDeleteSupplier}>
                <IconTrash className="h-4 w-4 mr-2" />
                Delete
              </Button>
            </PermissionGuard>
          </div>
        </div>

        {/* Statistics Cards */}
        {supplier.stats && (
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Purchased</CardTitle>
                <IconPackage className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  ${supplier.stats.totalPurchased.toLocaleString()}
                </div>
                <p className="text-xs text-muted-foreground">
                  {supplier._count?.purchaseOrders || 0} purchase orders
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Paid</CardTitle>
                <IconCreditCard className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  ${supplier.stats.totalPaid.toLocaleString()}
                </div>
                <p className="text-xs text-muted-foreground">
                  {supplier._count?.bills || 0} bills
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Outstanding</CardTitle>
                <IconReceipt className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  ${supplier.stats.totalOutstanding.toLocaleString()}
                </div>
                <p className="text-xs text-muted-foreground">Amount due</p>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Supplier Information */}
        <div className="grid gap-6 md:grid-cols-2">
          {/* Contact Information */}
          <Card>
            <CardHeader>
              <CardTitle>Contact Information</CardTitle>
              <CardDescription>Primary contact details</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {supplier.taxId && (
                <div className="flex items-start gap-3">
                  <IconFileText className="h-5 w-5 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-sm font-medium">Tax ID / VAT Number</p>
                    <p className="text-sm text-muted-foreground">{supplier.taxId}</p>
                  </div>
                </div>
              )}

              {supplier.registrationNo && (
                <div className="flex items-start gap-3">
                  <IconFileText className="h-5 w-5 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-sm font-medium">Registration Number</p>
                    <p className="text-sm text-muted-foreground">{supplier.registrationNo}</p>
                  </div>
                </div>
              )}

              {supplier.email && (
                <div className="flex items-start gap-3">
                  <IconMail className="h-5 w-5 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-sm font-medium">Email</p>
                    <a
                      href={`mailto:${supplier.email}`}
                      className="text-sm text-blue-600 hover:underline"
                    >
                      {supplier.email}
                    </a>
                  </div>
                </div>
              )}

              {supplier.phone && (
                <div className="flex items-start gap-3">
                  <IconPhone className="h-5 w-5 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-sm font-medium">Phone</p>
                    <a
                      href={`tel:${supplier.phone}`}
                      className="text-sm text-blue-600 hover:underline"
                    >
                      {supplier.phone}
                    </a>
                  </div>
                </div>
              )}

              {(supplier.address || supplier.city || supplier.state || supplier.zipCode || supplier.country) && (
                <div className="flex items-start gap-3">
                  <IconMapPin className="h-5 w-5 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-sm font-medium">Address</p>
                    <div className="text-sm text-muted-foreground">
                      {supplier.address && <p>{supplier.address}</p>}
                      {(supplier.city || supplier.state || supplier.zipCode) && (
                        <p>
                          {[supplier.city, supplier.state, supplier.zipCode]
                            .filter(Boolean)
                            .join(", ")}
                        </p>
                      )}
                      {supplier.country && <p>{supplier.country}</p>}
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Business Information */}
          <Card>
            <CardHeader>
              <CardTitle>Business Information</CardTitle>
              <CardDescription>Additional supplier details</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {supplier.taxId && (
                <div>
                  <p className="text-sm font-medium">Tax ID / VAT Number</p>
                  <p className="text-sm text-muted-foreground">{supplier.taxId}</p>
                </div>
              )}

              {supplier.paymentTerms && (
                <div>
                  <p className="text-sm font-medium">Payment Terms</p>
                  <p className="text-sm text-muted-foreground">{supplier.paymentTerms}</p>
                </div>
              )}

              <Separator />

              <div>
                <p className="text-sm font-medium">Created</p>
                <p className="text-sm text-muted-foreground">
                  {new Date(supplier.createdAt).toLocaleDateString()}
                </p>
              </div>

              <div>
                <p className="text-sm font-medium">Last Updated</p>
                <p className="text-sm text-muted-foreground">
                  {new Date(supplier.updatedAt).toLocaleDateString()}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Notes */}
          {supplier.notes && (
            <Card className="md:col-span-2">
              <CardHeader>
                <CardTitle>Notes</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                  {supplier.notes}
                </p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Edit Dialog */}
        <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Supplier</DialogTitle>
              <DialogDescription>Update supplier information</DialogDescription>
            </DialogHeader>
            <SupplierForm
              supplier={supplier}
              onSubmit={handleUpdateSupplier}
              onCancel={() => setIsEditOpen(false)}
            />
          </DialogContent>
        </Dialog>
      </div>
    </ModuleGuard>
  )
}
