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
  IconPercentage,
  IconCalendar,
} from "@tabler/icons-react"
import { PromotionForm } from "@/components/tenant/promotions/promotion-form"

interface Promotion {
  id: string
  name: string
  description?: string
  promotionType: string
  discountValue: number
  discountType: "percentage" | "fixed"
  minQuantity?: number
  maxQuantity?: number
  minAmount?: number
  maxAmount?: number
  startDate: Date
  endDate: Date
  isActive: boolean
  maxUses?: number
  usageCount: number
  createdAt: Date
  updatedAt: Date
}

interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

const promotionTypeLabels: Record<string, string> = {
  buy_x_quantity_get_special_price: "Buy X Qty Get Special Price",
  buy_x_get_y: "Buy X Get Y Free",
  buy_x_partial_quantity_get_special_price: "Buy X Partial Qty Get Special Price",
  buy_x_get_dis_y: "Buy X Get Discount On Y",
  discount_total: "Discount on Total",
  quantity_discount: "Qty Percent Discount",
  quantity_price: "Qty Fix Discount",
  fixed_price_on_multi_product: "Fixed Price Combo",
  free_product_on_multi_product: "Free Product Combo",
  combination_product_fixed_price: "Combo Fixed Price",
  discount_on_multi_product: "Discount on Combo",
  discount_on_multi_category: "Discount on Categories",
}

export default function PromotionsPage() {
  const [promotions, setPromotions] = useState<Promotion[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  })
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [editingPromotion, setEditingPromotion] = useState<Promotion | null>(null)

  // Fetch current tenant (authentication already verified by layout)
  useEffect(() => {
    const fetchTenant = async () => {
      try {
        console.log("Fetching tenant information...")
        const response = await fetch("/api/tenant/current")
        console.log("Tenant API response status:", response.status)
        
        if (response.ok) {
          const tenant = await response.json()
          console.log("Tenant loaded:", tenant)
          setTenantId(tenant.id)
        } else {
          const error = await response.json()
          console.error("Failed to load tenant:", error)
          
          if (response.status === 404) {
            // No tenant found - show friendly message
            toast.error("No Store Found", {
              description: "Please create a store first to manage promotions."
            })
            // Redirect to tenant signup after 2 seconds
            setTimeout(() => {
              window.location.href = "/signup"
            }, 2000)
          } else if (response.status === 401) {
            // Not authenticated
            toast.error("Not authenticated", {
              description: "Please log in to continue"
            })
            setTimeout(() => {
              window.location.href = "/login"
            }, 1500)
          } else {
            toast.error("Failed to load tenant information", {
              description: error.error || "Please try refreshing the page"
            })
          }
        }
      } catch (error) {
        console.error("Error loading tenant:", error)
        toast.error("Error loading tenant information", {
          description: "Please check your connection and try again"
        })
      }
    }

    // Fetch tenant on component mount (layout already verified authentication)
    fetchTenant()
  }, [])

  const fetchPromotions = async (page = 1, searchQuery = search) => {
    if (!tenantId) return
    
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: pagination.limit.toString(),
        search: searchQuery,
        tenantId: tenantId,
      })

      const response = await fetch(`/api/tenant/promotions?${params}`)
      const data = await response.json()

      if (response.ok) {
        console.log("Promotions fetched:", data)
        setPromotions(data.promotions || [])
        setPagination(data.pagination || {
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 0,
        })
      } else {
        console.error("Failed to load promotions:", data)
        toast.error("Failed to load promotions", {
          description: data.error || "Unknown error",
        })
      }
    } catch (error) {
      console.error("Error loading promotions:", error)
      toast.error("Error loading promotions")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (tenantId) {
      fetchPromotions()
    }
  }, [tenantId])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    fetchPromotions(1, search)
  }

  const handleDelete = async (id: string) => {
    if (!tenantId) return

    if (!confirm("Are you sure you want to delete this promotion?")) {
      return
    }

    try {
      const response = await fetch(
        `/api/tenant/promotions/${id}?tenantId=${tenantId}`,
        {
          method: "DELETE",
        }
      )

      if (response.ok) {
        toast.success("Promotion deleted successfully")
        fetchPromotions(pagination.page)
      } else {
        const data = await response.json()
        toast.error("Failed to delete promotion", {
          description: data.error,
        })
      }
    } catch (error) {
      toast.error("Error deleting promotion")
    }
  }

  const handlePromotionSaved = () => {
    setIsCreateDialogOpen(false)
    setEditingPromotion(null)
    fetchPromotions(pagination.page)
  }

  const formatDate = (dateString: string) => {
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: '2-digit'
    }).format(new Date(dateString))
  }

  const getStatusBadge = (promotion: Promotion) => {
    const now = new Date()
    const endDate = new Date(promotion.endDate)
    const startDate = new Date(promotion.startDate)
    
    if (!promotion.isActive) {
      return <Badge variant="secondary">Inactive</Badge>
    }
    
    if (startDate > now) {
      return <Badge variant="outline">Scheduled</Badge>
    }
    
    if (endDate < now) {
      return <Badge variant="destructive">Expired</Badge>
    }
    
    return <Badge variant="default">Active</Badge>
  }

  const activePromotionsCount = promotions.filter(p => {
    const now = new Date()
    const endDate = new Date(p.endDate)
    const startDate = new Date(p.startDate)
    return p.isActive && startDate <= now && endDate > now
  }).length

  const expiredPromotionsCount = promotions.filter(p => 
    new Date(p.endDate) < new Date()
  ).length

  const totalUsageCount = promotions.reduce((sum, p) => sum + (p.usageCount || 0), 0)

  if (!tenantId) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-200px)]">
        <div className="text-center">
          <h2 className="text-2xl font-semibold mb-2">Loading...</h2>
          <p className="text-muted-foreground">Please wait while we load your store information.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Promotions</h1>
          <p className="text-muted-foreground">
            Manage your store promotions and discount campaigns
          </p>
        </div>
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button className="flex items-center gap-2">
              <IconPlus className="h-4 w-4" />
              Add Promotion
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-[75vw] max-h-[90vh] overflow-hidden flex flex-col">
            <DialogHeader>
              <DialogTitle>Create New Promotion</DialogTitle>
              <DialogDescription>
                Add a new promotion to your store
              </DialogDescription>
            </DialogHeader>
            <div className="flex-1 overflow-y-auto pr-2">
              <PromotionForm
                tenantId={tenantId}
                onSuccess={handlePromotionSaved}
              />
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                Total Promotions
              </p>
              <p className="text-2xl font-bold">{promotions.length}</p>
            </div>
            <IconPercentage className="h-4 w-4 text-muted-foreground" />
          </div>
        </div>
        <div className="rounded-lg border p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                Active Promotions
              </p>
              <p className="text-2xl font-bold">{activePromotionsCount}</p>
            </div>
            <Badge variant="default" className="h-fit">Active</Badge>
          </div>
        </div>
        <div className="rounded-lg border p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                Expired Promotions
              </p>
              <p className="text-2xl font-bold">{expiredPromotionsCount}</p>
            </div>
            <Badge variant="destructive" className="h-fit">Expired</Badge>
          </div>
        </div>
        <div className="rounded-lg border p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                Total Usage
              </p>
              <p className="text-2xl font-bold">{totalUsageCount}</p>
            </div>
            <IconCalendar className="h-4 w-4 text-muted-foreground" />
          </div>
        </div>
      </div>

      {/* Search and Filter */}
      <div className="flex items-center space-x-2">
        <form onSubmit={handleSearch} className="flex-1 flex space-x-2">
          <div className="relative flex-1 max-w-sm">
            <IconSearch className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search promotions..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8"
            />
          </div>
          <Button type="submit" variant="secondary">
            Search
          </Button>
        </form>
      </div>

      {/* Promotions Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Discount</TableHead>
              <TableHead>Start Date</TableHead>
              <TableHead>End Date</TableHead>
              <TableHead>Usage</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-[100px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-6">
                  Loading promotions...
                </TableCell>
              </TableRow>
            ) : promotions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-6">
                  <div className="flex flex-col items-center space-y-2">
                    <IconPercentage className="h-8 w-8 text-muted-foreground" />
                    <div className="text-sm text-muted-foreground">No promotions found</div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsCreateDialogOpen(true)}
                    >
                      <IconPlus className="h-4 w-4 mr-2" />
                      Add your first promotion
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              promotions.map((promotion) => (
                <TableRow key={promotion.id}>
                  <TableCell className="font-medium">
                    <div>
                      <div className="font-semibold">{promotion.name}</div>
                      {promotion.description && (
                        <div className="text-sm text-muted-foreground truncate max-w-[200px]">
                          {promotion.description}
                        </div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="text-xs">
                      {promotionTypeLabels[promotion.promotionType] || promotion.promotionType}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <IconPercentage className="h-3 w-3" />
                      {promotion.discountType === "percentage" 
                        ? `${promotion.discountValue}%` 
                        : `$${promotion.discountValue.toFixed(2)}`}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2 text-sm">
                      <IconCalendar className="h-3 w-3" />
                      {formatDate(promotion.startDate.toString())}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2 text-sm">
                      <IconCalendar className="h-3 w-3" />
                      {formatDate(promotion.endDate.toString())}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">
                      {promotion.usageCount || 0}
                      {promotion.maxUses && ` / ${promotion.maxUses}`}
                    </div>
                  </TableCell>
                  <TableCell>
                    {getStatusBadge(promotion)}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center space-x-2">
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setEditingPromotion(promotion)}
                          >
                            <IconEdit className="h-4 w-4" />
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-[75vw] max-h-[90vh] overflow-hidden flex flex-col">
                          <DialogHeader>
                            <DialogTitle>Edit Promotion</DialogTitle>
                            <DialogDescription>
                              Update promotion information
                            </DialogDescription>
                          </DialogHeader>
                          <div className="flex-1 overflow-y-auto pr-2">
                            <PromotionForm
                              promotion={editingPromotion}
                              tenantId={tenantId}
                              onSuccess={handlePromotionSaved}
                            />
                          </div>
                        </DialogContent>
                      </Dialog>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(promotion.id)}
                        className="text-red-600 hover:text-red-700"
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
        <div className="flex items-center justify-between space-x-2 py-4">
          <div className="text-sm text-muted-foreground">
            Showing {((pagination.page - 1) * pagination.limit) + 1} to{" "}
            {Math.min(pagination.page * pagination.limit, pagination.total)} of{" "}
            {pagination.total} promotions
          </div>
          <div className="space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchPromotions(pagination.page - 1)}
              disabled={pagination.page <= 1}
            >
              <IconChevronLeft className="h-4 w-4" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchPromotions(pagination.page + 1)}
              disabled={pagination.page >= pagination.totalPages}
            >
              Next
              <IconChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
