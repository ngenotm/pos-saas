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
  DialogTrigger,
} from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { 
  IconPlus, 
  IconSearch, 
  IconEdit, 
  IconTrash,
  IconChevronLeft,
  IconChevronRight,
} from "@tabler/icons-react"
import { TaxForm } from "@/components/tenant/taxes/tax-form"

interface Tax {
  id: string
  name: string
  amount: number
  type: 'INCLUDE' | 'EXCLUDE'
  isActive: boolean
  createdAt: string
  updatedAt: string
}

interface Store {
  id: string
  name: string
}

interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

export default function TaxesPage() {
  const [taxes, setTaxes] = useState<Tax[]>([])
  const [stores, setStores] = useState<Store[]>([])
  const [selectedStore, setSelectedStore] = useState<Store | null>(null)
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0
  })
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [selectedTax, setSelectedTax] = useState<Tax | null>(null)
  const [tenantId, setTenantId] = useState<string | null>(null)

  // Fetch tenant info first, then stores
  useEffect(() => {
    fetchTenantInfo()
  }, [])

  useEffect(() => {
    if (tenantId) {
      fetchStores()
    }
  }, [tenantId])

  // Fetch taxes when store is selected
  useEffect(() => {
    if (selectedStore) {
      fetchTaxes()
    }
  }, [selectedStore, pagination.page, searchTerm])

  const fetchTenantInfo = async () => {
    try {
      const response = await fetch("/api/tenant/info")
      if (response.ok) {
        const data = await response.json()
        setTenantId(data.tenantId)
      }
    } catch (error) {
      console.error("Failed to fetch tenant info:", error)
    }
  }

  const fetchStores = async () => {
    if (!tenantId) return
    
    try {
      const response = await fetch(`/api/tenant/stores?tenantId=${tenantId}&limit=100`)
      if (response.ok) {
        const data = await response.json()
        setStores(data.stores || [])
        // Auto-select first store if available
        if (data.stores?.length > 0) {
          setSelectedStore(data.stores[0])
        }
      }
    } catch (error) {
      console.error("Failed to fetch stores:", error)
      toast.error("Failed to load stores")
    }
  }

  const fetchTaxes = async () => {
    if (!selectedStore) return
    
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: pagination.page.toString(),
        limit: pagination.limit.toString(),
        storeId: selectedStore.id,
        ...(searchTerm && { search: searchTerm })
      })

      const response = await fetch(`/api/tenant/taxes?${params}`)
      
      if (!response.ok) {
        throw new Error("Failed to fetch taxes")
      }

      const data = await response.json()
      setTaxes(data.taxes || [])
      setPagination(data.pagination || {
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 0
      })
    } catch (error) {
      console.error("Failed to fetch taxes:", error)
      toast.error("Failed to load taxes")
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (tax: Tax) => {
    if (!confirm(`Are you sure you want to delete "${tax.name}"? This action cannot be undone.`)) {
      return
    }

    try {
      const response = await fetch(`/api/tenant/taxes/${tax.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenantId, storeId: selectedStore?.id }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.message || "Failed to delete tax")
      }

      toast.success("Tax deleted successfully")
      fetchTaxes()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete tax")
    }
  }

  const handleEdit = (tax: Tax) => {
    setSelectedTax(tax)
    setIsDialogOpen(true)
  }

  const handleCreate = () => {
    setSelectedTax(null)
    setIsDialogOpen(true)
  }

  const handleFormSuccess = () => {
    setIsDialogOpen(false)
    setSelectedTax(null)
    fetchTaxes()
  }

  const formatAmount = (amount: number | undefined | null) => {
    if (amount == null || isNaN(amount)) {
      return '0.00%'
    }
    return `${Number(amount).toFixed(2)}%`
  }

  const formatDate = (dateString: string | undefined | null) => {
    if (!dateString) {
      return 'N/A'
    }
    try {
      const date = new Date(dateString)
      if (isNaN(date.getTime())) {
        return 'Invalid Date'
      }
      return date.toLocaleDateString()
    } catch {
      return 'Invalid Date'
    }
  }

  if (!selectedStore && stores.length === 0) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center">
          <h2 className="text-lg font-semibold">No Stores Available</h2>
          <p className="text-muted-foreground">You need to create a store first to manage taxes.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-screen overflow-hidden">
      <div className="flex flex-1 flex-col overflow-hidden">
        <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
          <div className="flex items-center justify-between space-y-2">
            <div>
              <h2 className="text-3xl font-bold tracking-tight">Taxes</h2>
              <p className="text-muted-foreground">
                Manage tax configurations for your store
              </p>
            </div>
          </div>

          {/* Store Selection */}
          {stores.length > 1 && (
            <div className="flex items-center space-x-2">
              <label className="text-sm font-medium">Store:</label>
              <select
                value={selectedStore?.id || ""}
                onChange={(e) => {
                  const store = stores.find(s => s.id === e.target.value)
                  setSelectedStore(store || null)
                }}
                className="px-3 py-1 border rounded-md"
              >
                {stores.map((store) => (
                  <option key={store.id} value={store.id}>
                    {store.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {selectedStore && (
            <>
              {/* Search and Actions */}
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="relative">
                    <IconSearch className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search taxes..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-8"
                    />
                  </div>
                </div>
                <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                  <DialogTrigger asChild>
                    <Button onClick={handleCreate}>
                      <IconPlus className="mr-2 h-4 w-4" />
                      Add Tax
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-[600px]">
                    <DialogHeader>
                      <DialogTitle>
                        {selectedTax ? "Edit Tax" : "Create New Tax"}
                      </DialogTitle>
                      <DialogDescription>
                        {selectedTax 
                          ? "Update the tax configuration below." 
                          : "Add a new tax configuration for your store."}
                      </DialogDescription>
                    </DialogHeader>
                    <TaxForm
                      tax={selectedTax || undefined}
                      tenantId={tenantId}
                      storeId={selectedStore.id}
                      onSuccess={handleFormSuccess}
                    />
                  </DialogContent>
                </Dialog>
              </div>

              {/* Taxes Table */}
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Created</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8">
                          Loading taxes...
                        </TableCell>
                      </TableRow>
                    ) : taxes.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8">
                          <div className="text-center">
                            <p className="text-lg font-semibold">No taxes found</p>
                            <p className="text-muted-foreground mb-4">
                              {searchTerm 
                                ? `No taxes match "${searchTerm}"`
                                : "Get started by creating your first tax configuration"}
                            </p>
                            <Button onClick={handleCreate}>
                              <IconPlus className="mr-2 h-4 w-4" />
                              Add Tax
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : (
                      taxes.map((tax) => (
                        <TableRow key={tax.id}>
                          <TableCell className="font-medium">{tax.name}</TableCell>
                          <TableCell>{formatAmount(tax.amount)}</TableCell>
                          <TableCell>
                            <Badge variant={tax.type === 'EXCLUDE' ? 'default' : 'secondary'}>
                              {tax.type === 'EXCLUDE' ? 'Exclude' : 'Include'}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant={tax.isActive ? 'default' : 'secondary'}>
                              {tax.isActive ? 'Active' : 'Inactive'}
                            </Badge>
                          </TableCell>
                          <TableCell>{formatDate(tax.createdAt)}</TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end space-x-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleEdit(tax)}
                              >
                                <IconEdit className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDelete(tax)}
                              >
                                <IconTrash className="h-4 w-4" />
                              </Button>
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
                  <div className="text-sm text-muted-foreground">
                    Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
                  </div>
                  <div className="flex items-center space-x-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}
                      disabled={pagination.page <= 1}
                    >
                      <IconChevronLeft className="h-4 w-4" />
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}
                      disabled={pagination.page >= pagination.totalPages}
                    >
                      Next
                      <IconChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}