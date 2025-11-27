"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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
  DialogFooter,
} from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Separator } from "@/components/ui/separator"
import { toast } from "sonner"
import {
  IconPlus,
  IconEdit,
  IconTrash,
  IconSearch,
  IconChevronLeft,
  IconChevronRight,
} from "@tabler/icons-react"

interface Product {
  id: string
  name: string
  sku: string
  price: number
  variants: ProductVariant[]
}

interface ProductVariant {
  id: string
  name: string
  displayOrder: number
  isRequired: boolean
  isActive: boolean
  items: ProductVariantItem[]
}

interface ProductVariantItem {
  id: string
  value: string
  priceAdjustment: number
  sku?: string
  stock?: number
  displayOrder: number
  isActive: boolean
}

interface VariantFormData {
  name: string
  displayOrder: number
  isRequired: boolean
  isActive: boolean
  items: {
    value: string
    priceAdjustment: number
    sku?: string
    stock?: number
    displayOrder: number
    isActive: boolean
  }[]
}

interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

export default function ProductVariantsPage() {
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [products, setProducts] = useState<Product[]>([])
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [search, setSearch] = useState("")
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  })
  
  // Dialog states
  const [isVariantDialogOpen, setIsVariantDialogOpen] = useState(false)
  const [editingVariant, setEditingVariant] = useState<ProductVariant | null>(null)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [deletingVariant, setDeletingVariant] = useState<ProductVariant | null>(null)
  
  // Form state
  const [variantForm, setVariantForm] = useState<VariantFormData>({
    name: "",
    displayOrder: 0,
    isRequired: false,
    isActive: true,
    items: [],
  })

  // Fetch tenant
  useEffect(() => {
    const fetchTenant = async () => {
      try {
        const response = await fetch("/api/tenant/current")
        if (response.ok) {
          const tenant = await response.json()
          setTenantId(tenant.id)
        } else {
          const error = await response.json()
          if (response.status === 404) {
            toast.error("No Store Found", {
              description: "Please create a store first."
            })
            setTimeout(() => {
              window.location.href = "/signup"
            }, 2000)
          } else if (response.status === 401) {
            toast.error("Not authenticated", {
              description: "Please log in to continue"
            })
            setTimeout(() => {
              window.location.href = "/login"
            }, 1500)
          }
        }
      } catch (error) {
        console.error("Error loading tenant:", error)
        toast.error("Error loading tenant information")
      }
    }
    fetchTenant()
  }, [])

  const fetchProducts = async (page = 1, searchQuery = search) => {
    if (!tenantId) return
    
    setLoading(true)
    try {
      const params = new URLSearchParams({
        tenantId: tenantId,
        page: page.toString(),
        limit: pagination.limit.toString(),
        search: searchQuery,
        includeVariants: "true",
      })
      
      const response = await fetch(`/api/tenant/products/variants?${params}`)
      if (response.ok) {
        const data = await response.json()
        setProducts(data.products || [])
        setPagination(data.pagination || {
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 0,
        })
      } else {
        const error = await response.json()
        toast.error("Failed to load products", {
          description: error.error || "Unknown error",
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
  }, [tenantId])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    fetchProducts(1, search)
  }

  const openCreateVariantDialog = (product: Product) => {
    setSelectedProduct(product)
    setEditingVariant(null)
    setVariantForm({
      name: "",
      displayOrder: product.variants.length,
      isRequired: false,
      isActive: true,
      items: [],
    })
    setIsVariantDialogOpen(true)
  }

  const openEditVariantDialog = (product: Product, variant: ProductVariant) => {
    setSelectedProduct(product)
    setEditingVariant(variant)
    setVariantForm({
      name: variant.name,
      displayOrder: variant.displayOrder,
      isRequired: variant.isRequired,
      isActive: variant.isActive,
      items: variant.items.map(item => ({
        value: item.value,
        priceAdjustment: item.priceAdjustment,
        sku: item.sku,
        stock: item.stock,
        displayOrder: item.displayOrder,
        isActive: item.isActive,
      })),
    })
    setIsVariantDialogOpen(true)
  }

  const addVariantItem = () => {
    setVariantForm({
      ...variantForm,
      items: [
        ...variantForm.items,
        {
          value: "",
          priceAdjustment: 0,
          sku: "",
          stock: undefined,
          displayOrder: variantForm.items.length,
          isActive: true,
        },
      ],
    })
  }

  const updateVariantItem = (index: number, field: string, value: any) => {
    const updatedItems = [...variantForm.items]
    updatedItems[index] = {
      ...updatedItems[index],
      [field]: value,
    }
    setVariantForm({ ...variantForm, items: updatedItems })
  }

  const removeVariantItem = (index: number) => {
    const updatedItems = variantForm.items.filter((_, i) => i !== index)
    setVariantForm({ ...variantForm, items: updatedItems })
  }

  const handleSubmitVariant = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!selectedProduct || !variantForm.name.trim()) {
      toast.error("Variant name is required")
      return
    }

    if (variantForm.items.length === 0) {
      toast.error("Please add at least one variant option")
      return
    }

    setLoading(true)

    try {
      const url = editingVariant
        ? `/api/tenant/products/${selectedProduct.id}/variants/${editingVariant.id}`
        : `/api/tenant/products/${selectedProduct.id}/variants`

      const method = editingVariant ? "PUT" : "POST"

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          ...variantForm,
        }),
      })

      const result = await response.json()

      if (response.ok) {
        toast.success(
          editingVariant
            ? "Variant updated successfully"
            : "Variant created successfully"
        )
        setIsVariantDialogOpen(false)
        fetchProducts()
      } else {
        toast.error(result.error || "Failed to save variant")
      }
    } catch (error) {
      console.error("Error saving variant:", error)
      toast.error("Failed to save variant")
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteVariant = async () => {
    if (!selectedProduct || !deletingVariant) return

    setLoading(true)

    try {
      const response = await fetch(
        `/api/tenant/products/${selectedProduct.id}/variants/${deletingVariant.id}?tenantId=${tenantId}`,
        { method: "DELETE" }
      )

      if (response.ok) {
        toast.success("Variant deleted successfully")
        setIsDeleteDialogOpen(false)
        setDeletingVariant(null)
        fetchProducts()
      } else {
        const result = await response.json()
        toast.error(result.error || "Failed to delete variant")
      }
    } catch (error) {
      console.error("Error deleting variant:", error)
      toast.error("Failed to delete variant")
    } finally {
      setLoading(false)
    }
  }

  const filteredProducts = products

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
              <h2 className="text-3xl font-bold tracking-tight">Product Variants</h2>
              <p className="text-muted-foreground">
                Manage product variations like size, color, and options
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <form onSubmit={handleSearch} className="flex-1 flex gap-2">
              <div className="relative flex-1">
                <IconSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search by product name or SKU..."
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
                  <TableHead>Product Name</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead className="text-center">Variants</TableHead>
                  <TableHead className="text-center">Options</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8">
                      Loading...
                    </TableCell>
                  </TableRow>
                ) : products.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8">
                      <div className="flex flex-col items-center gap-2">
                        <p className="text-muted-foreground">
                          {search ? "No products found matching your search" : "No products available"}
                        </p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  products.map((product) => (
                    <TableRow key={product.id}>
                      <TableCell className="font-mono text-sm">
                        {product.sku || 'N/A'}
                      </TableCell>
                      <TableCell className="font-medium">
                        {product.name || 'Unnamed'}
                      </TableCell>
                      <TableCell className="text-right">
                        ${typeof product.price === 'number' ? product.price.toFixed(2) : '0.00'}
                      </TableCell>
                      <TableCell className="text-center">
                        {product.variants.length > 0 ? (
                          <Badge variant="secondary" className="font-normal">
                            {product.variants.length} variant{product.variants.length > 1 ? 's' : ''}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground text-sm">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {product.variants.length > 0 ? (
                          <div className="flex flex-col gap-1">
                            {product.variants.map((variant) => (
                              <div key={variant.id} className="text-xs">
                                <span className="font-medium">{variant.name}:</span>
                                <span className="text-muted-foreground ml-1">
                                  {variant.items.length} option{variant.items.length > 1 ? 's' : ''}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-sm">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={!tenantId}
                            onClick={() => openCreateVariantDialog(product)}
                          >
                            <IconPlus className="h-4 w-4 mr-1" />
                            Add
                          </Button>
                          {product.variants.length > 0 && (
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={!tenantId}
                              onClick={() => openEditVariantDialog(product, product.variants[0])}
                            >
                              <IconEdit className="h-4 w-4" />
                            </Button>
                          )}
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

      {/* Create/Edit Variant Dialog */}
      <Dialog open={isVariantDialogOpen} onOpenChange={setIsVariantDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingVariant ? "Edit Variant" : "Create Variant"}
            </DialogTitle>
            <DialogDescription>
              {editingVariant
                ? `Update variant for ${selectedProduct?.name}`
                : `Add a new variant to ${selectedProduct?.name}`}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitVariant} className="space-y-6">
            {/* Variant Settings */}
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="variantName">
                    Variant Name <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="variantName"
                    placeholder="e.g., Size, Color, Material"
                    value={variantForm.name}
                    onChange={(e) =>
                      setVariantForm({ ...variantForm, name: e.target.value })
                    }
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="displayOrder">Display Order</Label>
                  <Input
                    id="displayOrder"
                    type="number"
                    min="0"
                    value={variantForm.displayOrder}
                    onChange={(e) =>
                      setVariantForm({
                        ...variantForm,
                        displayOrder: parseInt(e.target.value) || 0,
                      })
                    }
                  />
                </div>
              </div>

              <div className="flex items-center space-x-6">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="isRequired"
                    checked={variantForm.isRequired}
                    onCheckedChange={(checked) =>
                      setVariantForm({
                        ...variantForm,
                        isRequired: checked as boolean,
                      })
                    }
                  />
                  <Label htmlFor="isRequired" className="cursor-pointer">
                    Required (customers must select this variant)
                  </Label>
                </div>

                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="isActive"
                    checked={variantForm.isActive}
                    onCheckedChange={(checked) =>
                      setVariantForm({
                        ...variantForm,
                        isActive: checked as boolean,
                      })
                    }
                  />
                  <Label htmlFor="isActive" className="cursor-pointer">
                    Active
                  </Label>
                </div>
              </div>
            </div>

            <Separator />

            {/* Variant Items */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label className="text-base">Variant Options</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addVariantItem}
                >
                  <IconPlus className="h-4 w-4 mr-2" />
                  Add Option
                </Button>
              </div>

              {variantForm.items.length === 0 ? (
                <div className="border-2 border-dashed rounded-lg p-8 text-center">
                  <p className="text-sm text-muted-foreground">
                    No options added yet. Click "Add Option" to create variant options.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {variantForm.items.map((item, index) => (
                    <div
                      key={index}
                      className="border rounded-lg p-4 space-y-3"
                    >
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        <div className="space-y-2">
                          <Label>
                            Value <span className="text-red-500">*</span>
                          </Label>
                          <Input
                            placeholder="e.g., Small, Red"
                            value={item.value}
                            onChange={(e) =>
                              updateVariantItem(index, "value", e.target.value)
                            }
                            required
                          />
                        </div>

                        <div className="space-y-2">
                          <Label>Price Adjustment</Label>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="0.00"
                            value={item.priceAdjustment}
                            onChange={(e) =>
                              updateVariantItem(
                                index,
                                "priceAdjustment",
                                parseFloat(e.target.value) || 0
                              )
                            }
                          />
                        </div>

                        <div className="space-y-2">
                          <Label>SKU (Optional)</Label>
                          <Input
                            placeholder="e.g., TSHIRT-S-RED"
                            value={item.sku || ""}
                            onChange={(e) =>
                              updateVariantItem(index, "sku", e.target.value)
                            }
                          />
                        </div>

                        <div className="space-y-2">
                          <Label>Stock (Optional)</Label>
                          <Input
                            type="number"
                            min="0"
                            placeholder="e.g., 100"
                            value={item.stock || ""}
                            onChange={(e) =>
                              updateVariantItem(
                                index,
                                "stock",
                                e.target.value ? parseInt(e.target.value) : undefined
                              )
                            }
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div className="flex items-center space-x-2">
                            <Label className="text-xs">Display Order:</Label>
                            <Input
                              type="number"
                              min="0"
                              className="w-20"
                              value={item.displayOrder}
                              onChange={(e) =>
                                updateVariantItem(
                                  index,
                                  "displayOrder",
                                  parseInt(e.target.value) || 0
                                )
                              }
                            />
                          </div>

                          <div className="flex items-center space-x-2">
                            <Checkbox
                              checked={item.isActive}
                              onCheckedChange={(checked) =>
                                updateVariantItem(index, "isActive", checked as boolean)
                              }
                            />
                            <Label className="text-xs cursor-pointer">Active</Label>
                          </div>
                        </div>

                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeVariantItem(index)}
                        >
                          <IconTrash className="h-4 w-4 mr-2" />
                          Remove
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsVariantDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                {loading
                  ? "Saving..."
                  : editingVariant
                  ? "Update Variant"
                  : "Create Variant"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Variant</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete the variant "{deletingVariant?.name}"?
              This action cannot be undone and will remove all variant options.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteVariant}
              disabled={loading}
            >
              {loading ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
