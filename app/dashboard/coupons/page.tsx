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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"
import { 
  IconPlus, 
  IconSearch, 
  IconEdit, 
  IconTrash,
  IconChevronLeft,
  IconChevronRight,
  IconEye,
  IconX,
  IconTicket,
} from "@tabler/icons-react"

interface Coupon {
  id: string
  code: string
  name: string
  description?: string
  couponType: string
  discountValue: number
  minPurchaseAmount?: number
  maxDiscountAmount?: number
  applicableProductIds: string[]
  applicableCategoryIds: string[]
  maxUses?: number
  maxUsesPerCustomer?: number
  usageCount: number
  startDate: string
  endDate: string
  isActive: boolean
  notes?: string
  _count?: {
    usages: number
  }
}

interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

export default function CouponsPage() {
  const [coupons, setCoupons] = useState<Coupon[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  })
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null)
  const [selectedCoupon, setSelectedCoupon] = useState<any>(null)
  const [isDetailsDialogOpen, setIsDetailsDialogOpen] = useState(false)

  // Form state
  const [formData, setFormData] = useState({
    code: "",
    name: "",
    description: "",
    couponType: "PERCENTAGE",
    discountValue: "",
    minPurchaseAmount: "",
    maxDiscountAmount: "",
    maxUses: "",
    maxUsesPerCustomer: "",
    startDate: "",
    endDate: "",
    isActive: true,
    notes: "",
  })

  // Fetch current tenant
  useEffect(() => {
    const fetchTenant = async () => {
      try {
        const response = await fetch("/api/tenant/current")
        if (response.ok) {
          const tenant = await response.json()
          setTenantId(tenant.id)
        } else if (response.status === 404) {
          toast.error("No Store Found", {
            description: "Please create a store first."
          })
          setTimeout(() => window.location.href = "/signup", 2000)
        }
      } catch (error) {
        console.error("Error loading tenant:", error)
        toast.error("Error loading tenant information")
      }
    }
    fetchTenant()
  }, [])

  const fetchCoupons = async (page = 1, searchQuery = search) => {
    if (!tenantId) return
    
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: pagination.limit.toString(),
        search: searchQuery,
        tenantId: tenantId,
      })

      if (statusFilter) params.append("status", statusFilter)

      const response = await fetch(`/api/tenant/coupons?${params}`)
      const data = await response.json()

      if (response.ok) {
        setCoupons(data.coupons || [])
        setPagination(data.pagination || {
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 0,
        })
      } else {
        toast.error("Failed to load coupons", {
          description: data.error || "Unknown error",
        })
      }
    } catch (error) {
      console.error("Error loading coupons:", error)
      toast.error("Error loading coupons")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (tenantId) {
      fetchCoupons()
    }
  }, [tenantId, statusFilter])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    fetchCoupons(1, search)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!tenantId) return

    try {
      const payload = {
        tenantId,
        code: formData.code.toUpperCase(),
        name: formData.name,
        description: formData.description || null,
        couponType: formData.couponType,
        discountValue: parseFloat(formData.discountValue),
        minPurchaseAmount: formData.minPurchaseAmount ? parseFloat(formData.minPurchaseAmount) : null,
        maxDiscountAmount: formData.maxDiscountAmount ? parseFloat(formData.maxDiscountAmount) : null,
        applicableProductIds: [],
        applicableCategoryIds: [],
        maxUses: formData.maxUses ? parseInt(formData.maxUses) : null,
        maxUsesPerCustomer: formData.maxUsesPerCustomer ? parseInt(formData.maxUsesPerCustomer) : null,
        startDate: new Date(formData.startDate).toISOString(),
        endDate: new Date(formData.endDate).toISOString(),
        isActive: formData.isActive,
        notes: formData.notes || null,
      }

      const url = editingCoupon
        ? `/api/tenant/coupons/${editingCoupon.id}?tenantId=${tenantId}`
        : `/api/tenant/coupons`

      const response = await fetch(url, {
        method: editingCoupon ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      if (response.ok) {
        toast.success(editingCoupon ? "Coupon updated" : "Coupon created")
        setIsCreateDialogOpen(false)
        setEditingCoupon(null)
        setFormData({
          code: "",
          name: "",
          description: "",
          couponType: "PERCENTAGE",
          discountValue: "",
          minPurchaseAmount: "",
          maxDiscountAmount: "",
          maxUses: "",
          maxUsesPerCustomer: "",
          startDate: "",
          endDate: "",
          isActive: true,
          notes: "",
        })
        fetchCoupons(pagination.page)
      } else {
        const data = await response.json()
        toast.error("Failed to save coupon", {
          description: data.error,
        })
      }
    } catch (error) {
      toast.error("Error saving coupon")
    }
  }

  const handleDelete = async (id: string) => {
    if (!tenantId) return
    
    if (!confirm("Are you sure you want to delete this coupon?")) {
      return
    }

    try {
      const response = await fetch(
        `/api/tenant/coupons/${id}?tenantId=${tenantId}`,
        { method: "DELETE" }
      )

      if (response.ok) {
        toast.success("Coupon deleted successfully")
        fetchCoupons(pagination.page)
      } else {
        const data = await response.json()
        toast.error("Failed to delete coupon", {
          description: data.error,
        })
      }
    } catch (error) {
      toast.error("Error deleting coupon")
    }
  }

  const handleEdit = (coupon: Coupon) => {
    setEditingCoupon(coupon)
    setFormData({
      code: coupon.code,
      name: coupon.name,
      description: coupon.description || "",
      couponType: coupon.couponType,
      discountValue: coupon.discountValue.toString(),
      minPurchaseAmount: coupon.minPurchaseAmount?.toString() || "",
      maxDiscountAmount: coupon.maxDiscountAmount?.toString() || "",
      maxUses: coupon.maxUses?.toString() || "",
      maxUsesPerCustomer: coupon.maxUsesPerCustomer?.toString() || "",
      startDate: new Date(coupon.startDate).toISOString().split('T')[0],
      endDate: new Date(coupon.endDate).toISOString().split('T')[0],
      isActive: coupon.isActive,
      notes: coupon.notes || "",
    })
    setIsCreateDialogOpen(true)
  }

  const viewDetails = async (coupon: Coupon) => {
    try {
      const response = await fetch(`/api/tenant/coupons/${coupon.id}?tenantId=${tenantId}`)
      if (response.ok) {
        const fullCoupon = await response.json()
        setSelectedCoupon(fullCoupon)
        setIsDetailsDialogOpen(true)
      } else {
        toast.error("Failed to load coupon details")
      }
    } catch (error) {
      toast.error("Error loading coupon details")
    }
  }

  const getTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      PERCENTAGE: "default",
      FIXED_AMOUNT: "secondary",
      FREE_SHIPPING: "default",
      FREE_PRODUCT: "secondary",
      BUY_X_GET_Y: "default",
    }
    return colors[type] || "secondary"
  }

  const clearFilters = () => {
    setSearch("")
    setStatusFilter("")
  }

  const isExpired = (endDate: string) => new Date(endDate) < new Date()
  const isActive = (coupon: Coupon) => 
    coupon.isActive && 
    new Date(coupon.startDate) <= new Date() && 
    new Date(coupon.endDate) >= new Date()

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      {!tenantId ? (
        <div className="flex items-center justify-center h-[60vh]">
          <div className="text-center space-y-4">
            <div className="text-lg font-medium">Loading information...</div>
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-3xl font-bold tracking-tight">Coupons</h2>
              <p className="text-muted-foreground">
                Manage discount coupons and promotions
                {pagination.total > 0 && (
                  <span className="ml-2">
                    ({pagination.total} total coupons)
                  </span>
                )}
              </p>
            </div>
            <Dialog 
              open={isCreateDialogOpen} 
              onOpenChange={(open) => {
                setIsCreateDialogOpen(open)
                if (!open) {
                  setEditingCoupon(null)
                  setFormData({
                    code: "",
                    name: "",
                    description: "",
                    couponType: "PERCENTAGE",
                    discountValue: "",
                    minPurchaseAmount: "",
                    maxDiscountAmount: "",
                    maxUses: "",
                    maxUsesPerCustomer: "",
                    startDate: "",
                    endDate: "",
                    isActive: true,
                    notes: "",
                  })
                }
              }}
            >
              <DialogTrigger asChild>
                <Button disabled={!tenantId}>
                  <IconPlus className="mr-2 h-4 w-4" />
                  Add Coupon
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>
                    {editingCoupon ? "Edit Coupon" : "Create New Coupon"}
                  </DialogTitle>
                  <DialogDescription>
                    {editingCoupon 
                      ? "Update coupon information"
                      : "Add a new discount coupon"
                    }
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSave} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="code">Coupon Code *</Label>
                      <Input
                        id="code"
                        value={formData.code}
                        onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                        placeholder="SUMMER2024"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="name">Name *</Label>
                      <Input
                        id="name"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="Summer Sale"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="description">Description</Label>
                    <Input
                      id="description"
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="Discount description"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="couponType">Discount Type *</Label>
                      <Select 
                        value={formData.couponType} 
                        onValueChange={(value) => setFormData({ ...formData, couponType: value })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="PERCENTAGE">Percentage</SelectItem>
                          <SelectItem value="FIXED_AMOUNT">Fixed Amount</SelectItem>
                          <SelectItem value="FREE_SHIPPING">Free Shipping</SelectItem>
                          <SelectItem value="FREE_PRODUCT">Free Product</SelectItem>
                          <SelectItem value="BUY_X_GET_Y">Buy X Get Y</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="discountValue">
                        Discount Value * {formData.couponType === "PERCENTAGE" ? "(%)" : "($)"}
                      </Label>
                      <Input
                        id="discountValue"
                        type="number"
                        step="0.01"
                        value={formData.discountValue}
                        onChange={(e) => setFormData({ ...formData, discountValue: e.target.value })}
                        placeholder="10.00"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="minPurchaseAmount">Min Purchase Amount</Label>
                      <Input
                        id="minPurchaseAmount"
                        type="number"
                        step="0.01"
                        value={formData.minPurchaseAmount}
                        onChange={(e) => setFormData({ ...formData, minPurchaseAmount: e.target.value })}
                        placeholder="0.00"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="maxDiscountAmount">Max Discount Amount</Label>
                      <Input
                        id="maxDiscountAmount"
                        type="number"
                        step="0.01"
                        value={formData.maxDiscountAmount}
                        onChange={(e) => setFormData({ ...formData, maxDiscountAmount: e.target.value })}
                        placeholder="100.00"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="maxUses">Max Total Uses</Label>
                      <Input
                        id="maxUses"
                        type="number"
                        value={formData.maxUses}
                        onChange={(e) => setFormData({ ...formData, maxUses: e.target.value })}
                        placeholder="Unlimited"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="maxUsesPerCustomer">Max Uses Per Customer</Label>
                      <Input
                        id="maxUsesPerCustomer"
                        type="number"
                        value={formData.maxUsesPerCustomer}
                        onChange={(e) => setFormData({ ...formData, maxUsesPerCustomer: e.target.value })}
                        placeholder="Unlimited"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="startDate">Start Date *</Label>
                      <Input
                        id="startDate"
                        type="date"
                        value={formData.startDate}
                        onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="endDate">End Date *</Label>
                      <Input
                        id="endDate"
                        type="date"
                        value={formData.endDate}
                        onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="notes">Notes</Label>
                    <Input
                      id="notes"
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      placeholder="Internal notes"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="isActive"
                      checked={formData.isActive}
                      onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                      className="rounded"
                    />
                    <Label htmlFor="isActive">Active</Label>
                  </div>

                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsCreateDialogOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button type="submit">
                      {editingCoupon ? "Update" : "Create"} Coupon
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>

          <div className="flex items-center gap-2">
            <form onSubmit={handleSearch} className="flex gap-2 flex-1">
              <div className="relative flex-1 max-w-md">
                <IconSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search by code or name..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
            </form>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value=" ">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
                <SelectItem value="expired">Expired</SelectItem>
              </SelectContent>
            </Select>

            {(search || statusFilter) && (
              <Button
                variant="ghost"
                size="icon"
                onClick={clearFilters}
                title="Clear all filters"
              >
                <IconX className="h-4 w-4" />
              </Button>
            )}
          </div>

          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Value</TableHead>
                  <TableHead className="text-right">Usage</TableHead>
                  <TableHead>Valid Period</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8">
                      Loading...
                    </TableCell>
                  </TableRow>
                ) : coupons.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8">
                      <div className="flex flex-col items-center gap-2">
                        <IconTicket className="h-12 w-12 text-muted-foreground" />
                        <p className="text-muted-foreground">No coupons found</p>
                        <Button
                          variant="outline"
                          onClick={() => setIsCreateDialogOpen(true)}
                        >
                          <IconPlus className="mr-2 h-4 w-4" />
                          Add Your First Coupon
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  coupons.map((coupon) => (
                    <TableRow key={coupon.id}>
                      <TableCell className="font-mono font-medium">
                        {coupon.code}
                      </TableCell>
                      <TableCell>{coupon.name}</TableCell>
                      <TableCell>
                        <Badge variant={getTypeColor(coupon.couponType) as any}>
                          {coupon.couponType.replace(/_/g, ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {coupon.couponType === 'PERCENTAGE' 
                          ? `${parseFloat(coupon.discountValue.toString()).toFixed(0)}%`
                          : `$${parseFloat(coupon.discountValue.toString()).toFixed(2)}`
                        }
                      </TableCell>
                      <TableCell className="text-right">
                        {coupon._count?.usages || coupon.usageCount}
                        {coupon.maxUses && ` / ${coupon.maxUses}`}
                      </TableCell>
                      <TableCell className="text-sm">
                        <div>{new Date(coupon.startDate).toLocaleDateString()}</div>
                        <div className="text-muted-foreground">
                          to {new Date(coupon.endDate).toLocaleDateString()}
                        </div>
                      </TableCell>
                      <TableCell>
                        {isActive(coupon) ? (
                          <Badge variant="default">Active</Badge>
                        ) : isExpired(coupon.endDate) ? (
                          <Badge variant="destructive">Expired</Badge>
                        ) : coupon.isActive ? (
                          <Badge variant="secondary">Scheduled</Badge>
                        ) : (
                          <Badge variant="secondary">Inactive</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => viewDetails(coupon)}
                            title="View Details"
                          >
                            <IconEye className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={!tenantId}
                            onClick={() => handleEdit(coupon)}
                          >
                            <IconEdit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={!tenantId}
                            onClick={() => handleDelete(coupon.id)}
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
              <p className="text-sm text-muted-foreground">
                Showing {(pagination.page - 1) * pagination.limit + 1} to{" "}
                {Math.min(pagination.page * pagination.limit, pagination.total)} of{" "}
                {pagination.total} coupons
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fetchCoupons(pagination.page - 1)}
                  disabled={pagination.page === 1}
                >
                  <IconChevronLeft className="h-4 w-4 mr-1" />
                  Previous
                </Button>
                <div className="flex items-center gap-1">
                  {Array.from({ length: pagination.totalPages }, (_, i) => i + 1)
                    .filter(
                      (page) =>
                        page === 1 ||
                        page === pagination.totalPages ||
                        Math.abs(page - pagination.page) <= 1
                    )
                    .map((page, index, array) => (
                      <div key={page} className="flex items-center">
                        {index > 0 && array[index - 1] !== page - 1 && (
                          <span className="px-2">...</span>
                        )}
                        <Button
                          variant={page === pagination.page ? "default" : "outline"}
                          size="sm"
                          onClick={() => fetchCoupons(page)}
                        >
                          {page}
                        </Button>
                      </div>
                    ))}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fetchCoupons(pagination.page + 1)}
                  disabled={pagination.page === pagination.totalPages}
                >
                  Next
                  <IconChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </div>
          )}

          {/* Details Dialog */}
          <Dialog open={isDetailsDialogOpen} onOpenChange={setIsDetailsDialogOpen}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Coupon Details</DialogTitle>
                <DialogDescription>
                  Code: {selectedCoupon?.code}
                </DialogDescription>
              </DialogHeader>
              {selectedCoupon && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-muted-foreground">Name</p>
                      <p className="font-medium">{selectedCoupon.name}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Type</p>
                      <Badge variant={getTypeColor(selectedCoupon.couponType) as any}>
                        {selectedCoupon.couponType.replace(/_/g, ' ')}
                      </Badge>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Discount Value</p>
                      <p className="font-medium">
                        {selectedCoupon.couponType === 'PERCENTAGE' 
                          ? `${parseFloat(selectedCoupon.discountValue.toString()).toFixed(0)}%`
                          : `$${parseFloat(selectedCoupon.discountValue.toString()).toFixed(2)}`
                        }
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Usage</p>
                      <p className="font-medium">
                        {selectedCoupon._count?.usages || selectedCoupon.usageCount}
                        {selectedCoupon.maxUses && ` / ${selectedCoupon.maxUses}`}
                      </p>
                    </div>
                  </div>

                  {selectedCoupon.description && (
                    <div>
                      <p className="text-sm text-muted-foreground">Description</p>
                      <p>{selectedCoupon.description}</p>
                    </div>
                  )}

                  <div className="border-t pt-4">
                    <h3 className="font-semibold mb-2">Conditions</h3>
                    <div className="grid grid-cols-2 gap-4">
                      {selectedCoupon.minPurchaseAmount && (
                        <div>
                          <p className="text-sm text-muted-foreground">Min Purchase</p>
                          <p>${parseFloat(selectedCoupon.minPurchaseAmount.toString()).toFixed(2)}</p>
                        </div>
                      )}
                      {selectedCoupon.maxDiscountAmount && (
                        <div>
                          <p className="text-sm text-muted-foreground">Max Discount</p>
                          <p>${parseFloat(selectedCoupon.maxDiscountAmount.toString()).toFixed(2)}</p>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="border-t pt-4">
                    <h3 className="font-semibold mb-2">Validity Period</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm text-muted-foreground">Start Date</p>
                        <p>{new Date(selectedCoupon.startDate).toLocaleDateString()}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">End Date</p>
                        <p>{new Date(selectedCoupon.endDate).toLocaleDateString()}</p>
                      </div>
                    </div>
                  </div>

                  {selectedCoupon.usages && selectedCoupon.usages.length > 0 && (
                    <div className="border-t pt-4">
                      <h3 className="font-semibold mb-2">Recent Usage</h3>
                      <div className="space-y-2">
                        {selectedCoupon.usages.slice(0, 5).map((usage: any) => (
                          <div key={usage.id} className="flex justify-between items-center border-b pb-2">
                            <div>
                              <p className="font-medium">
                                {usage.customer 
                                  ? `${usage.customer.firstName} ${usage.customer.lastName}`
                                  : 'Walk-in Customer'}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                {new Date(usage.usedAt).toLocaleString()}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="font-medium text-green-600">
                                -${parseFloat(usage.discountAmount.toString()).toFixed(2)}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  )
}
