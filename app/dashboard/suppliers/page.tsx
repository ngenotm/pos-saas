"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { SupplierForm } from "@/components/tenant/suppliers/supplier-form"
import {
  IconPlus,
  IconSearch,
  IconEdit,
  IconTrash,
  IconChevronLeft,
  IconChevronRight,
  IconEye,
} from "@tabler/icons-react"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"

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
}

interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

export default function SuppliersPage() {
  const router = useRouter()
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null)
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  })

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

  const fetchSuppliers = async (page = 1, searchQuery = search) => {
    if (!tenantId) return

    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: pagination.limit.toString(),
        search: searchQuery,
        tenantId: tenantId,
      })

      if (statusFilter && statusFilter !== "all") {
        params.append("isActive", statusFilter)
      }

      const response = await fetch(`/api/tenant/suppliers?${params}`)
      const data = await response.json()

      if (response.ok) {
        setSuppliers(data.suppliers || [])
        setPagination(data.pagination || {
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 0,
        })
      } else {
        toast.error("Failed to load suppliers", {
          description: data.error,
        })
      }
    } catch (error) {
      console.error("Error loading suppliers:", error)
      toast.error("Error loading suppliers")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (tenantId) {
      fetchSuppliers(1, search)
    }
  }, [tenantId, statusFilter])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    fetchSuppliers(1, search)
  }

  const handleCreateSupplier = async (data: any) => {
    try {
      const response = await fetch("/api/tenant/suppliers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, tenantId }),
      })

      const result = await response.json()

      if (response.ok) {
        toast.success("Supplier created successfully")
        setIsCreateOpen(false)
        fetchSuppliers(pagination.page)
      } else {
        toast.error("Failed to create supplier", {
          description: result.error,
        })
      }
    } catch (error) {
      console.error("Error creating supplier:", error)
      toast.error("Error creating supplier")
    }
  }

  const handleUpdateSupplier = async (data: any) => {
    if (!selectedSupplier) return

    try {
      const response = await fetch(`/api/tenant/suppliers/${selectedSupplier.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, tenantId }),
      })

      const result = await response.json()

      if (response.ok) {
        toast.success("Supplier updated successfully")
        setIsEditOpen(false)
        setSelectedSupplier(null)
        fetchSuppliers(pagination.page)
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

  const handleDeleteSupplier = async (supplier: Supplier) => {
    if (!confirm(`Are you sure you want to delete ${supplier.name}?`)) {
      return
    }

    try {
      const response = await fetch(`/api/tenant/suppliers/${supplier.id}?tenantId=${tenantId}`, {
        method: "DELETE",
      })

      if (response.ok) {
        toast.success("Supplier deleted successfully")
        fetchSuppliers(pagination.page)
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

  const handleViewSupplier = (supplier: Supplier) => {
    router.push(`/dashboard/suppliers/${supplier.id}`)
  }

  return (
    <ModuleGuard moduleId="suppliers">
      <div className="container mx-auto py-6 space-y-6">
        {/* Header */}
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold">Suppliers</h1>
            <p className="text-muted-foreground">Manage your supplier information</p>
          </div>
          <PermissionGuard moduleId="suppliers" action="create">
            <Button onClick={() => setIsCreateOpen(true)}>
              <IconPlus className="h-4 w-4 mr-2" />
              Add Supplier
            </Button>
          </PermissionGuard>
        </div>

        {/* Filters */}
        <div className="flex gap-4">
          <form onSubmit={handleSearch} className="flex gap-2 flex-1">
            <div className="relative flex-1">
              <IconSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
              <Input
                type="search"
                placeholder="Search suppliers..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Button type="submit">Search</Button>
          </form>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="All Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="true">Active</SelectItem>
              <SelectItem value="false">Inactive</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Table */}
        <div className="border rounded-lg">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>City</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Payment Terms</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8">
                    Loading suppliers...
                  </TableCell>
                </TableRow>
              ) : suppliers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8">
                    No suppliers found
                  </TableCell>
                </TableRow>
              ) : (
                suppliers.map((supplier) => (
                  <TableRow key={supplier.id}>
                    <TableCell className="font-medium">{supplier.name}</TableCell>
                    <TableCell>{supplier.city || "-"}</TableCell>
                    <TableCell>{supplier.phone || "-"}</TableCell>
                    <TableCell>{supplier.email || "-"}</TableCell>
                    <TableCell>{supplier.paymentTerms || "-"}</TableCell>
                    <TableCell>
                      <Badge variant={supplier.isActive ? "default" : "secondary"}>
                        {supplier.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleViewSupplier(supplier)}
                        >
                          <IconEye className="h-4 w-4" />
                        </Button>
                        <PermissionGuard moduleId="suppliers" action="update">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              setSelectedSupplier(supplier)
                              setIsEditOpen(true)
                            }}
                          >
                            <IconEdit className="h-4 w-4" />
                          </Button>
                        </PermissionGuard>
                        <PermissionGuard moduleId="suppliers" action="delete">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDeleteSupplier(supplier)}
                          >
                            <IconTrash className="h-4 w-4" />
                          </Button>
                        </PermissionGuard>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Showing {(pagination.page - 1) * pagination.limit + 1} to{" "}
              {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}{" "}
              suppliers
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="icon"
                disabled={pagination.page === 1}
                onClick={() => fetchSuppliers(pagination.page - 1)}
              >
                <IconChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                disabled={pagination.page === pagination.totalPages}
                onClick={() => fetchSuppliers(pagination.page + 1)}
              >
                <IconChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {/* Create Dialog */}
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create New Supplier</DialogTitle>
              <DialogDescription>
                Add a new supplier to your system
              </DialogDescription>
            </DialogHeader>
            <SupplierForm
              onSubmit={handleCreateSupplier}
              onCancel={() => setIsCreateOpen(false)}
            />
          </DialogContent>
        </Dialog>

        {/* Edit Dialog */}
        <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Supplier</DialogTitle>
              <DialogDescription>
                Update supplier information
              </DialogDescription>
            </DialogHeader>
            {selectedSupplier && (
              <SupplierForm
                supplier={selectedSupplier}
                onSubmit={handleUpdateSupplier}
                onCancel={() => {
                  setIsEditOpen(false)
                  setSelectedSupplier(null)
                }}
              />
            )}
          </DialogContent>
        </Dialog>
      </div>
    </ModuleGuard>
  )
}
