"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PLAN_LIMITS } from "@/lib/plan-limits"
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
  IconSettings,
} from "@tabler/icons-react"
import { ProductForm } from "@/components/tenant/products/product-form"
import { useRouter } from "next/navigation"
import { useSelectedStore } from "@/hooks/use-selected-store"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"
import { usePermissions } from "@/hooks/usePermissions"

interface Product {
  id: string
  sku: string
  name: string
  price: number
  cost?: number
  stock: number // This will be calculated from inventory
  isActive: boolean
  productType?: 'SIMPLE' | 'COMBO'
  allowComboCustomization?: boolean
  comboTrackInventory?: boolean
  category?: {
    id: string
    name: string
  }
  inventory?: {
    quantity: number
    storeId: string
  }[]
  variantDimensions?: {
    id: string
    isRequired: boolean
    template: {
      id: string
      name: string
    }
  }[]
  variantCombinations?: {
    id: string
    sku: string
    price: number
    stock?: number
  }[]
  _count?: {
    variantDimensions: number
    variantCombinations: number
    comboItems?: number
  }
}

interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

export default function ProductsPage() {
  const router = useRouter()
  const selectedStoreId = useSelectedStore()
  const { permissions, loading: permissionsLoading, canAccessModule } = usePermissions()
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [tenantPlan, setTenantPlan] = useState<string>("STARTER")
  const [planLimits, setPlanLimits] = useState({ maxStores: 1, maxUsers: 2, maxProducts: 50, maxEmployees: 10 })
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  })
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)

  // Helper function to get stock badge variant
  const getStockBadgeVariant = (stock: number) => {
    if (stock === 0) return "destructive"
    if (stock <= 10) return "secondary"
    return "default"
  }

  // Fetch current tenant (authentication already verified by layout)
  useEffect(() => {
    console.log("=== PERMISSIONS DEBUG ===")
    console.log("Permissions loading:", permissionsLoading)
    console.log("Permissions object:", permissions)
    console.log("Can access 'products' module:", canAccessModule('products'))
    if (permissions) {
      console.log("Available modules:", Object.keys(permissions.permissions || {}))
    }
    console.log("========================")
  }, [permissions, permissionsLoading, canAccessModule])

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
          setTenantPlan(tenant.plan || "STARTER")
          
          // Set plan limits from centralized configuration
          const limits = PLAN_LIMITS[tenant.plan as keyof typeof PLAN_LIMITS] || PLAN_LIMITS.STARTER
          setPlanLimits(limits)
        } else {
          const error = await response.json()
          console.error("Failed to load tenant:", error)
          
          if (response.status === 404) {
            // No tenant found - show friendly message
            toast.error("No Store Found", {
              description: "Please create a store first to manage products."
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

  const fetchProducts = async (page = 1, searchQuery = search) => {
    if (!tenantId) return
    
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: pagination.limit.toString(),
        search: searchQuery,
        tenantId: tenantId,
      })
      
      // Add storeId filter if a store is selected
      if (selectedStoreId) {
        params.append('storeId', selectedStoreId)
      }

      const response = await fetch(`/api/tenant/products?${params}`)
      const data = await response.json()

      if (response.ok) {
        console.log("Products fetched:", data)
        setProducts(data.products || [])
        setPagination(data.pagination || {
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 0,
        })
      } else {
        console.error("Failed to load products:", data)
        toast.error("Failed to load products", {
          description: data.error || "Unknown error",
        })
      }
    } catch (error) {
      console.error("Error loading products:", error)
      toast.error("Error loading products")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (tenantId) {
      fetchProducts()
    }
  }, [tenantId, selectedStoreId]) // Refetch when store changes

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    fetchProducts(1, search)
  }

  const handleDelete = async (id: string) => {
    if (!tenantId) return
    
    if (!confirm("Are you sure you want to delete this product?")) {
      return
    }

    try {
      const response = await fetch(
        `/api/tenant/products/${id}?tenantId=${tenantId}`,
        {
          method: "DELETE",
        }
      )

      if (response.ok) {
        toast.success("Product deleted successfully")
        fetchProducts(pagination.page)
      } else {
        const data = await response.json()
        toast.error("Failed to delete product", {
          description: data.error,
        })
      }
    } catch (error) {
      toast.error("Error deleting product")
    }
  }

  const handleProductSaved = () => {
    setIsCreateDialogOpen(false)
    setEditingProduct(null)
    fetchProducts(pagination.page)
  }

  return (
    <ModuleGuard moduleId="products">
      <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
        {!tenantId ? (
          <div className="flex items-center justify-center h-[60vh]">
            <div className="text-center space-y-4">
              <div className="text-lg font-medium">Loading information...</div>
              {/* <p className="text-sm text-muted-foreground">
                Please wait while we set up your workspace
              </p>
              <p className="text-xs text-muted-foreground">
                Check the browser console (F12) for more details
              </p> */}
            </div>
          </div>
        ) : (
          <>
            {/* Limit reached warning */}
            {pagination.total >= planLimits.maxProducts && (
              <div className="p-4 border rounded-lg bg-orange-50 dark:bg-orange-950/20 border-orange-200 dark:border-orange-800">
                <div className="flex items-center gap-2">
                  <IconPlus className="h-5 w-5 text-orange-600" />
                  <div>
                    <p className="font-semibold text-orange-900 dark:text-orange-100">
                      Product Limit Reached
                    </p>
                    <p className="text-sm text-orange-700 dark:text-orange-300">
                      You've reached the maximum of {planLimits.maxProducts} product{planLimits.maxProducts > 1 ? 's' : ''} for your {tenantPlan} plan.
                      {' '}<a href="/dashboard/subscription" className="underline font-medium">Upgrade your plan</a> to add more products.
                    </p>
                  </div>
                </div>
              </div>
            )}

        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Products</h2>
            <p className="text-muted-foreground">
              Manage your product catalog
              {pagination.total > 0 && (
                <span className="ml-2">
                  ({pagination.total} / {planLimits.maxProducts === 999999 ? '∞' : planLimits.maxProducts} products)
                </span>
              )}
            </p>
          </div>
          <PermissionGuard moduleId="products" action="create">
              <Dialog 
            open={isCreateDialogOpen} 
            onOpenChange={(open) => {
              setIsCreateDialogOpen(open)
              if (!open) {
                // Reset editing product when dialog closes
                setEditingProduct(null)
              }
            }}
          >
            <DialogTrigger asChild>
              <Button 
                disabled={!tenantId || pagination.total >= planLimits.maxProducts}
              >
                <IconPlus className="mr-2 h-4 w-4" />
                Add Product
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>
                  {editingProduct ? "Edit Product" : "Create New Product"}
                </DialogTitle>
                <DialogDescription>
                  {editingProduct 
                    ? "Update product information"
                    : "Add a new product to your catalog"
                  }
                </DialogDescription>
              </DialogHeader>
              {tenantId ? (
                <ProductForm 
                  product={editingProduct}
                  tenantId={tenantId} 
                  onSuccess={handleProductSaved} 
                />
              ) : (
                <div className="py-8 text-center text-muted-foreground">
                  Loading tenant information...
                </div>
              )}
            </DialogContent>
          </Dialog>
        </PermissionGuard>
        </div>

      <div className="flex items-center gap-4">
        <form onSubmit={handleSearch} className="flex-1 flex gap-2">
          <div className="relative flex-1">
            <IconSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by name, SKU, or barcode..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Button type="submit">Search</Button>
        </form>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>SKU</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Variants</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead className="text-right">Cost</TableHead>
              <TableHead className="text-right">Stock</TableHead>
              <TableHead>Status</TableHead>
              <PermissionGuard moduleId="products" action={['update', 'delete']}>
                <TableHead className="text-right">Actions</TableHead>
              </PermissionGuard>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={10} className="text-center py-8">
                  Loading...
                </TableCell>
              </TableRow>
            ) : products.length === 0 ? (
              <TableRow>
                <TableCell colSpan={10} className="text-center py-8">
                  <div className="flex flex-col items-center gap-2">
                    <p className="text-muted-foreground">No products found</p>
                    <Button
                      variant="outline"
                      onClick={() => setIsCreateDialogOpen(true)}
                    >
                      <IconPlus className="mr-2 h-4 w-4" />
                      Add Your First Product
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              products.map((product) => (
                <TableRow key={product.id}>
                  <TableCell className="font-mono text-sm">
                    {product.sku || 'N/A'}
                  </TableCell>
                  <TableCell className="font-medium">{product.name || 'Unnamed'}</TableCell>
                  <TableCell>
                    {product.productType === 'COMBO' ? (
                      <Badge variant="default" className="bg-purple-500 hover:bg-purple-600">
                        Combo
                        {product._count?.comboItems ? ` (${product._count.comboItems})` : ''}
                      </Badge>
                    ) : (
                      <Badge variant="outline">Simple</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {product.category ? (
                      <Badge variant="outline">{product.category.name}</Badge>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {product._count?.variantCombinations ? (
                      <Badge variant="secondary" className="font-normal">
                        {product._count.variantCombinations} SKU{product._count.variantCombinations > 1 ? 's' : ''}
                      </Badge>
                    ) : product._count?.variantDimensions ? (
                      <Badge variant="outline" className="font-normal">
                        {product._count.variantDimensions} dimension{product._count.variantDimensions > 1 ? 's' : ''}
                      </Badge>
                    ) : (
                      <span className="text-muted-foreground text-sm">-</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    ${typeof product.price === 'number' ? product.price.toFixed(2) : '0.00'}
                  </TableCell>
                  <TableCell className="text-right">
                    {product.cost ? `$${typeof product.cost === 'number' ? product.cost.toFixed(2) : '0.00'}` : "-"}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Badge
                        variant={getStockBadgeVariant(product.stock)}
                        className="cursor-help"
                        title={
                          product.variantCombinations && product.variantCombinations.length > 0
                            ? "Total stock from all variant combinations"
                            : "Current stock (maintained by inventory transactions)"
                        }
                      >
                        {product.stock}
                      </Badge>
                      {product.variantCombinations && product.variantCombinations.length > 0 && (
                        <span className="text-xs text-muted-foreground">
                          (variants)
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={product.isActive ? "default" : "secondary"}>
                      {product.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <PermissionGuard moduleId="products" action={['update', 'delete']}>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <PermissionGuard moduleId="products" action="update">
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Configure Variants"
                            disabled={!tenantId}
                            onClick={() => router.push(`/dashboard/products/${product.id}/variants`)}
                          >
                            <IconSettings className="h-4 w-4" />
                          </Button>
                        </PermissionGuard>
                        <PermissionGuard moduleId="products" action="update">
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={!tenantId}
                            onClick={() => {
                              setEditingProduct(product)
                              setIsCreateDialogOpen(true)
                            }}
                          >
                            <IconEdit className="h-4 w-4" />
                          </Button>
                        </PermissionGuard>
                        <PermissionGuard moduleId="products" action="delete">
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={!tenantId}
                            onClick={() => handleDelete(product.id)}
                          >
                            <IconTrash className="h-4 w-4" />
                          </Button>
                        </PermissionGuard>
                      </div>
                    </TableCell>
                  </PermissionGuard>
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
            {pagination.total} products
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchProducts(pagination.page - 1)}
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
                      onClick={() => fetchProducts(page)}
                    >
                      {page}
                    </Button>
                  </div>
                ))}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchProducts(pagination.page + 1)}
              disabled={pagination.page === pagination.totalPages}
            >
              Next
              <IconChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </div>
      )}
      </>
      )}
      </div>
    </ModuleGuard>
  )
}
