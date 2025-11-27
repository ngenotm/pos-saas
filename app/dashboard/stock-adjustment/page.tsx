"use client"

import { useEffect, useState } from "react"
import { useSession } from "next-auth/react"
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
  DialogFooter,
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
import { toast } from "sonner"
import {
  IconPlus,
  IconSearch,
  IconChevronLeft,
  IconChevronRight,
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconTrash,
} from "@tabler/icons-react"

interface Product {
  id: string
  name: string
  sku: string
  stock: number
}

interface Store {
  id: string
  name: string
}

interface AdjustmentItem {
  productId: string
  productName: string
  sku: string
  currentStock: number
  countedStock: number
  difference: number
}

interface StockAdjustment {
  id: string
  storeId: string
  store: {
    id: string
    name: string
  }
  adjustedBy: string
  notes: string | null
  createdAt: string
  items: AdjustmentTransaction[]
}

interface AdjustmentTransaction {
  id: string
  product: {
    id: string
    name: string
    sku: string
  }
  previousStock: number
  newStock: number
  quantity: number
  type: "IN" | "OUT"
}

interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

export default function StockAdjustmentPage() {
  const { data: session } = useSession()
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  
  // Products and Stores
  const [products, setProducts] = useState<Product[]>([])
  const [stores, setStores] = useState<Store[]>([])
  
  // Adjustment Form
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [selectedStore, setSelectedStore] = useState("")
  const [notes, setNotes] = useState("")
  const [adjustmentItems, setAdjustmentItems] = useState<AdjustmentItem[]>([])
  const [submitting, setSubmitting] = useState(false)
  
  // Add Item Form
  const [selectedProduct, setSelectedProduct] = useState("")
  const [countedStock, setCountedStock] = useState("")
  
  // History
  const [adjustments, setAdjustments] = useState<StockAdjustment[]>([])
  const [searchTerm, setSearchTerm] = useState("")
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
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
          toast.error("Failed to load tenant information")
        }
      } catch (error) {
        console.error("Error loading tenant:", error)
        toast.error("Error loading tenant information")
      }
    }
    fetchTenant()
  }, [])

  // Fetch products and stores
  useEffect(() => {
    if (tenantId) {
      fetchProducts()
      fetchStores()
      fetchAdjustments()
    }
  }, [tenantId])

  const fetchProducts = async () => {
    try {
      const response = await fetch(`/api/tenant/products?limit=1000`)
      if (response.ok) {
        const data = await response.json()
        setProducts(data.products)
      }
    } catch (error) {
      console.error("Error fetching products:", error)
    }
  }

  const fetchStores = async () => {
    try {
      const response = await fetch(`/api/tenant/stores?limit=1000`)
      if (response.ok) {
        const data = await response.json()
        setStores(data.stores)
      }
    } catch (error) {
      console.error("Error fetching stores:", error)
    }
  }

  const fetchAdjustments = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        page: pagination.page.toString(),
        limit: pagination.limit.toString(),
        search: searchTerm,
      })

      const response = await fetch(`/api/tenant/stock-adjustments?${params}`)
      if (response.ok) {
        const data = await response.json()
        setAdjustments(data.adjustments)
        setPagination(data.pagination)
      }
    } catch (error) {
      console.error("Error fetching adjustments:", error)
      toast.error("Failed to load stock adjustments")
    } finally {
      setLoading(false)
    }
  }

  // Add item to adjustment
  const handleAddItem = () => {
    if (!selectedProduct || !countedStock) {
      toast.error("Please select a product and enter counted stock")
      return
    }

    const product = products.find((p) => p.id === selectedProduct)
    if (!product) return

    const counted = parseInt(countedStock)
    if (isNaN(counted) || counted < 0) {
      toast.error("Please enter a valid stock count")
      return
    }

    // Check if product already in list
    if (adjustmentItems.find((item) => item.productId === selectedProduct)) {
      toast.error("Product already added to adjustment")
      return
    }

    const difference = counted - product.stock

    setAdjustmentItems([
      ...adjustmentItems,
      {
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        currentStock: product.stock,
        countedStock: counted,
        difference: difference,
      },
    ])

    // Reset form
    setSelectedProduct("")
    setCountedStock("")
  }

  // Remove item from adjustment
  const handleRemoveItem = (productId: string) => {
    setAdjustmentItems(adjustmentItems.filter((item) => item.productId !== productId))
  }

  // Submit adjustment
  const handleSubmitAdjustment = async () => {
    if (!selectedStore) {
      toast.error("Please select a store")
      return
    }

    if (adjustmentItems.length === 0) {
      toast.error("Please add at least one product to adjust")
      return
    }

    setSubmitting(true)

    try {
      const response = await fetch("/api/tenant/stock-adjustments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeId: selectedStore,
          notes: notes || null,
          items: adjustmentItems,
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to submit stock adjustment")
      }

      toast.success("Stock adjustment submitted successfully")
      setIsDialogOpen(false)
      resetForm()
      fetchAdjustments()
      fetchProducts() // Refresh product stock
    } catch (error: any) {
      console.error("Error submitting adjustment:", error)
      toast.error(error.message || "Failed to submit stock adjustment")
    } finally {
      setSubmitting(false)
    }
  }

  // Reset form
  const resetForm = () => {
    setSelectedStore("")
    setNotes("")
    setAdjustmentItems([])
    setSelectedProduct("")
    setCountedStock("")
  }

  // Open dialog
  const openDialog = () => {
    resetForm()
    setIsDialogOpen(true)
  }

  // Pagination
  const goToPage = (page: number) => {
    setPagination({ ...pagination, page })
  }

  useEffect(() => {
    if (tenantId) {
      fetchAdjustments()
    }
  }, [pagination.page, searchTerm])

  const totalAdjustments = adjustmentItems.reduce((sum, item) => sum + Math.abs(item.difference), 0)
  const positiveAdjustments = adjustmentItems.filter((item) => item.difference > 0).length
  const negativeAdjustments = adjustmentItems.filter((item) => item.difference < 0).length

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold">Stock Adjustments</h1>
          <p className="text-muted-foreground mt-1">
            Record physical inventory counts and adjust stock levels
          </p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={openDialog}>
              <IconAdjustments className="h-4 w-4 mr-2" />
              New Adjustment
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Stock Adjustment</DialogTitle>
              <DialogDescription>
                Record physical inventory counts and adjust stock levels
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-6 py-4">
              {/* Store Selection */}
              <div className="grid gap-2">
                <Label htmlFor="store">
                  Store <span className="text-red-500">*</span>
                </Label>
                <Select value={selectedStore} onValueChange={setSelectedStore}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a store" />
                  </SelectTrigger>
                  <SelectContent>
                    {stores.map((store) => (
                      <SelectItem key={store.id} value={store.id}>
                        {store.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Add Product Form */}
              <div className="border rounded-lg p-4 space-y-4 bg-muted/50">
                <h3 className="font-semibold">Add Product to Adjust</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="product">Product</Label>
                    <Select value={selectedProduct} onValueChange={setSelectedProduct}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select product" />
                      </SelectTrigger>
                      <SelectContent>
                        {products.map((product) => (
                          <SelectItem key={product.id} value={product.id}>
                            {product.name} ({product.sku}) - Current: {product.stock}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="counted">Counted Stock</Label>
                    <Input
                      id="counted"
                      type="number"
                      min="0"
                      value={countedStock}
                      onChange={(e) => setCountedStock(e.target.value)}
                      placeholder="Physical count"
                    />
                  </div>
                  <div className="flex items-end">
                    <Button onClick={handleAddItem} className="w-full">
                      <IconPlus className="h-4 w-4 mr-2" />
                      Add
                    </Button>
                  </div>
                </div>
              </div>

              {/* Adjustment Items Table */}
              {adjustmentItems.length > 0 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold">Items to Adjust</h3>
                    <div className="flex gap-4 text-sm">
                      <span className="text-green-600">+{positiveAdjustments} increases</span>
                      <span className="text-red-600">-{negativeAdjustments} decreases</span>
                      <span className="font-semibold">{totalAdjustments} total changes</span>
                    </div>
                  </div>
                  <div className="border rounded-lg">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Product</TableHead>
                          <TableHead>SKU</TableHead>
                          <TableHead className="text-right">Current</TableHead>
                          <TableHead className="text-right">Counted</TableHead>
                          <TableHead className="text-right">Difference</TableHead>
                          <TableHead></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {adjustmentItems.map((item) => (
                          <TableRow key={item.productId}>
                            <TableCell className="font-medium">{item.productName}</TableCell>
                            <TableCell>{item.sku}</TableCell>
                            <TableCell className="text-right">{item.currentStock}</TableCell>
                            <TableCell className="text-right font-semibold">
                              {item.countedStock}
                            </TableCell>
                            <TableCell className="text-right">
                              <Badge
                                variant={item.difference > 0 ? "default" : item.difference < 0 ? "destructive" : "secondary"}
                              >
                                {item.difference > 0 ? "+" : ""}{item.difference}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleRemoveItem(item.productId)}
                              >
                                <IconTrash className="h-4 w-4 text-destructive" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}

              {/* Notes */}
              <div className="grid gap-2">
                <Label htmlFor="notes">Notes (Optional)</Label>
                <Input
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Reason for adjustment, e.g., Physical count, Damaged items..."
                />
              </div>

              {/* Warning */}
              {adjustmentItems.length > 0 && (
                <div className="rounded-lg bg-orange-50 dark:bg-orange-950 p-4 flex gap-3">
                  <IconAlertTriangle className="h-5 w-5 text-orange-600 shrink-0 mt-0.5" />
                  <div className="text-sm text-orange-800 dark:text-orange-200">
                    <strong>Important:</strong> This will immediately update stock levels for all listed products. Make sure your counts are accurate.
                  </div>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsDialogOpen(false)
                  resetForm()
                }}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button
                onClick={handleSubmitAdjustment}
                disabled={submitting || adjustmentItems.length === 0}
              >
                {submitting ? "Submitting..." : "Submit Adjustment"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Search */}
      <div className="relative">
        <IconSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
        <Input
          placeholder="Search adjustments by store or notes..."
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value)
            setPagination({ ...pagination, page: 1 })
          }}
          className="pl-10"
        />
      </div>

      {/* Adjustments History */}
      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Store</TableHead>
              <TableHead>Items Adjusted</TableHead>
              <TableHead>Notes</TableHead>
              <TableHead>Adjusted By</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8">
                  <div className="flex items-center justify-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                  </div>
                </TableCell>
              </TableRow>
            ) : adjustments.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8">
                  <div className="flex flex-col items-center gap-2">
                    <IconAdjustments className="h-12 w-12 text-muted-foreground" />
                    <p className="text-muted-foreground">
                      {searchTerm
                        ? "No adjustments found matching your search"
                        : "No stock adjustments yet. Create your first adjustment!"}
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              adjustments.map((adjustment) => (
                <TableRow key={adjustment.id}>
                  <TableCell>
                    {new Date(adjustment.createdAt).toLocaleString()}
                  </TableCell>
                  <TableCell>{adjustment.store.name}</TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      {adjustment.items.map((item) => (
                        <div key={item.id} className="text-sm">
                          <span className="font-medium">{item.product.name}</span>
                          <span className="text-muted-foreground"> ({item.product.sku})</span>
                          {" → "}
                          <Badge
                            variant={item.type === "IN" ? "default" : "destructive"}
                            className="text-xs"
                          >
                            {item.previousStock} → {item.newStock} ({item.type === "IN" ? "+" : ""}{item.quantity})
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell>{adjustment.notes || "-"}</TableCell>
                  <TableCell>{adjustment.adjustedBy}</TableCell>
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
            {pagination.total} adjustments
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => goToPage(pagination.page - 1)}
              disabled={pagination.page === 1}
            >
              <IconChevronLeft className="h-4 w-4" />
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
                      <span className="px-2 text-muted-foreground">...</span>
                    )}
                    <Button
                      variant={page === pagination.page ? "default" : "outline"}
                      size="sm"
                      onClick={() => goToPage(page)}
                    >
                      {page}
                    </Button>
                  </div>
                ))}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => goToPage(pagination.page + 1)}
              disabled={pagination.page === pagination.totalPages}
            >
              <IconChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
