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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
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
  IconLoader2,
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
  items: Array<{
    id: string
    product: {
      id: string
      name: string
      sku: string
    }
    previousStock: number
    newStock: number
    quantity: number
    type: string
  }>
}

export default function StockAdjustmentPage() {
  const { data: session, status } = useSession()
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  
  const [products, setProducts] = useState<Product[]>([])
  const [stores, setStores] = useState<Store[]>([])
  const [adjustments, setAdjustments] = useState<StockAdjustment[]>([])
  
  const [selectedStore, setSelectedStore] = useState<string>("")
  const [selectedProduct, setSelectedProduct] = useState<string>("")
  const [countedStock, setCountedStock] = useState<string>("")
  const [notes, setNotes] = useState<string>("")
  const [adjustmentItems, setAdjustmentItems] = useState<AdjustmentItem[]>([])
  
  const [searchTerm, setSearchTerm] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)

  // Fetch products and stores once on mount
  useEffect(() => {
    if (status === 'loading') {
      return
    }
    
    if (!session?.user?.tenantId) {
      setIsLoading(false)
      return
    }
    
    console.log('Fetching products and stores...')
    fetchProducts()
    fetchStores()
  }, [session?.user?.tenantId, status])

  // Fetch adjustments when page or search changes
  useEffect(() => {
    if (status === 'loading') {
      return
    }
    
    if (!session?.user?.tenantId) {
      setIsLoading(false)
      return
    }
    
    console.log('Fetching adjustments...', { currentPage, searchTerm })
    fetchAdjustments()
  }, [session?.user?.tenantId, status, currentPage, searchTerm])

  const fetchProducts = async () => {
    try {
      console.log('Fetching products from API...')
      const response = await fetch("/api/tenant/products")
      console.log('Products response status:', response.status)
      
      if (!response.ok) {
        const errorData = await response.json()
        console.error('Products API error:', errorData)
        throw new Error(errorData.error || "Failed to fetch products")
      }
      
      const data = await response.json()
      console.log('Products data received:', data)
      console.log('Products array length:', data.products?.length || 0)
      
      setProducts(data.products || [])
    } catch (error) {
      console.error("Error fetching products:", error)
      toast.error("Failed to load products")
    }
  }

  const fetchStores = async () => {
    try {
      console.log('Fetching stores from API...')
      const response = await fetch("/api/tenant/stores")
      console.log('Stores response status:', response.status)
      
      if (!response.ok) {
        const errorData = await response.json()
        console.error('Stores API error:', errorData)
        throw new Error(errorData.error || "Failed to fetch stores")
      }
      
      const data = await response.json()
      console.log('Stores data received:', data)
      console.log('Stores array length:', data.stores?.length || 0)
      
      setStores(data.stores || [])
    } catch (error) {
      console.error("Error fetching stores:", error)
      toast.error("Failed to load stores")
    }
  }

  const fetchAdjustments = async () => {
    try {
      setIsLoading(true)
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: "10",
        ...(searchTerm && { search: searchTerm })
      })
      
      const response = await fetch(`/api/tenant/stock-adjustments?${params}`)
      if (!response.ok) throw new Error("Failed to fetch adjustments")
      
      const data = await response.json()
      setAdjustments(data.adjustments || [])
      setTotalPages(data.pagination?.totalPages || 1)
    } catch (error) {
      console.error("Error fetching adjustments:", error)
      toast.error("Failed to load adjustment history")
    } finally {
      setIsLoading(false)
    }
  }

  const fetchData = async () => {
    await Promise.all([
      fetchProducts(),
      fetchStores(),
      fetchAdjustments()
    ])
  }

  const handleAddItem = () => {
    if (!selectedProduct) {
      toast.error("Please select a product")
      return
    }

    if (countedStock === "") {
      toast.error("Please enter counted stock")
      return
    }

    const product = products.find(p => p.id === selectedProduct)
    if (!product) {
      toast.error("Product not found")
      return
    }

    if (adjustmentItems.some(item => item.productId === selectedProduct)) {
      toast.error("Product already added to this adjustment")
      return
    }

    const counted = parseInt(countedStock)
    if (isNaN(counted) || counted < 0) {
      toast.error("Invalid counted stock value")
      return
    }

    const newItem: AdjustmentItem = {
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      currentStock: product.stock,
      countedStock: counted,
      difference: counted - product.stock
    }

    setAdjustmentItems([...adjustmentItems, newItem])
    setSelectedProduct("")
    setCountedStock("")
    toast.success("Product added to adjustment")
  }

  const handleRemoveItem = (productId: string) => {
    setAdjustmentItems(adjustmentItems.filter(item => item.productId !== productId))
    toast.success("Product removed from adjustment")
  }

  const handleSubmitAdjustment = async () => {
    if (!selectedStore) {
      toast.error("Please select a store")
      return
    }

    if (adjustmentItems.length === 0) {
      toast.error("Please add at least one product to adjust")
      return
    }

    try {
      setIsSubmitting(true)

      const response = await fetch("/api/tenant/stock-adjustments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeId: selectedStore,
          notes: notes.trim() || null,
          items: adjustmentItems.map(item => ({
            productId: item.productId,
            countedStock: item.countedStock
          }))
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Failed to create adjustment")
      }

      toast.success(data.message || `Stock adjustment created (${data.referenceNumber})`)
      
      setAdjustmentItems([])
      setSelectedStore("")
      setNotes("")
      setDialogOpen(false)
      
      await fetchData()
    } catch (error: any) {
      console.error("Error creating adjustment:", error)
      toast.error(error.message || "Failed to create stock adjustment")
    } finally {
      setIsSubmitting(false)
    }
  }

  const getDifferenceBadge = (difference: number) => {
    if (difference === 0) {
      return <Badge variant="outline">No Change</Badge>
    }
    if (difference > 0) {
      return <Badge className="bg-green-500 hover:bg-green-600">+{difference}</Badge>
    }
    return <Badge variant="destructive">{difference}</Badge>
  }

  // Show loading only when session is still loading
  if (status === 'loading') {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <IconLoader2 className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  // Show loading when fetching data
  if (isLoading && adjustments.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <IconLoader2 className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <IconAdjustments className="h-8 w-8" />
            Stock Adjustment
          </h1>
          <p className="text-muted-foreground mt-1">
            Adjust inventory stock levels for accurate tracking
          </p>
        </div>
        
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <IconPlus className="mr-2 h-4 w-4" />
              New Adjustment
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create Stock Adjustment</DialogTitle>
              <DialogDescription>
                Count your physical inventory and adjust the system stock to match
              </DialogDescription>
            </DialogHeader>

            <Alert className="border-orange-500 bg-orange-50 dark:bg-orange-950">
              <IconAlertTriangle className="h-4 w-4 text-orange-500" />
              <AlertDescription className="text-sm">
                Stock adjustments will immediately update product stock levels. Make sure your counts are accurate.
              </AlertDescription>
            </Alert>

            <div className="space-y-4">
              <div>
                <Label htmlFor="store">Store *</Label>
                <Select value={selectedStore} onValueChange={setSelectedStore}>
                  <SelectTrigger id="store">
                    <SelectValue placeholder={stores.length === 0 ? "No stores available" : "Select store"} />
                  </SelectTrigger>
                  <SelectContent>
                    {stores.length === 0 ? (
                      <div className="px-2 py-6 text-center text-sm text-muted-foreground">
                        No stores found. Please create a store first.
                      </div>
                    ) : (
                      stores.map(store => (
                        <SelectItem key={store.id} value={store.id}>
                          {store.name}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
                {stores.length === 0 && (
                  <p className="text-sm text-muted-foreground mt-1">
                    You need to create at least one store before making adjustments.
                  </p>
                )}
              </div>

              <div>
                <Label htmlFor="notes">Notes (Optional)</Label>
                <Input
                  id="notes"
                  placeholder="Reason for adjustment..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <div className="border rounded-lg p-4 space-y-3">
                <h3 className="font-semibold">Add Products</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="md:col-span-2">
                    <Label htmlFor="product">Product</Label>
                    <Select value={selectedProduct} onValueChange={setSelectedProduct}>
                      <SelectTrigger id="product">
                        <SelectValue placeholder={products.length === 0 ? "No products available" : "Select product"} />
                      </SelectTrigger>
                      <SelectContent>
                        {products.length === 0 ? (
                          <div className="px-2 py-6 text-center text-sm text-muted-foreground">
                            No products found. Please create products first.
                          </div>
                        ) : products.filter(p => !adjustmentItems.some(item => item.productId === p.id)).length === 0 ? (
                          <div className="px-2 py-6 text-center text-sm text-muted-foreground">
                            All products have been added to this adjustment.
                          </div>
                        ) : (
                          products
                            .filter(p => !adjustmentItems.some(item => item.productId === p.id))
                            .map(product => (
                              <SelectItem key={product.id} value={product.id}>
                                {product.name} ({product.sku}) - Current: {product.stock}
                              </SelectItem>
                            ))
                        )}
                      </SelectContent>
                    </Select>
                    {products.length === 0 && (
                      <p className="text-sm text-muted-foreground mt-1">
                        You need to create products before making adjustments.
                      </p>
                    )}
                  </div>
                  <div>
                    <Label htmlFor="countedStock">Counted Stock</Label>
                    <div className="flex gap-2">
                      <Input
                        id="countedStock"
                        type="number"
                        min="0"
                        placeholder="0"
                        value={countedStock}
                        onChange={(e) => setCountedStock(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault()
                            handleAddItem()
                          }
                        }}
                      />
                      <Button type="button" onClick={handleAddItem} size="icon">
                        <IconPlus className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              </div>

              {adjustmentItems.length > 0 && (
                <div className="border rounded-lg overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Product</TableHead>
                        <TableHead className="text-right">Current</TableHead>
                        <TableHead className="text-right">Counted</TableHead>
                        <TableHead className="text-right">Difference</TableHead>
                        <TableHead className="w-[50px]"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {adjustmentItems.map(item => (
                        <TableRow key={item.productId}>
                          <TableCell>
                            <div>
                              <div className="font-medium">{item.productName}</div>
                              <div className="text-sm text-muted-foreground">{item.sku}</div>
                            </div>
                          </TableCell>
                          <TableCell className="text-right">{item.currentStock}</TableCell>
                          <TableCell className="text-right">{item.countedStock}</TableCell>
                          <TableCell className="text-right">
                            {getDifferenceBadge(item.difference)}
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="icon"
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
              )}
            </div>

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  setDialogOpen(false)
                  setAdjustmentItems([])
                  setSelectedStore("")
                  setNotes("")
                  setSelectedProduct("")
                  setCountedStock("")
                }}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                onClick={handleSubmitAdjustment}
                disabled={isSubmitting || adjustmentItems.length === 0}
              >
                {isSubmitting && <IconLoader2 className="mr-2 h-4 w-4 animate-spin" />}
                Submit Adjustment
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Adjustment History</CardTitle>
          <CardDescription>View all stock adjustments and their details</CardDescription>
          <div className="flex items-center gap-2 mt-4">
            <div className="relative flex-1 max-w-sm">
              <IconSearch className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by store, notes, or reference..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value)
                  setCurrentPage(1)
                }}
                className="pl-8"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {adjustments.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground">
              <IconAdjustments className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>No stock adjustments found.</p>
              <p className="text-sm">Create your first adjustment above.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {adjustments.map(adjustment => (
                <div key={adjustment.id} className="border rounded-lg p-4 space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-semibold">{adjustment.id}</div>
                      <div className="text-sm text-muted-foreground">
                        {adjustment.store.name}  Adjusted by {adjustment.adjustedBy}  {new Date(adjustment.createdAt).toLocaleString()}
                      </div>
                      {adjustment.notes && (
                        <div className="text-sm mt-1 italic">{adjustment.notes}</div>
                      )}
                    </div>
                    <Badge variant="secondary">{adjustment.items.length} items</Badge>
                  </div>
                  <div className="border rounded-md overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Product</TableHead>
                          <TableHead className="text-right">Previous Stock</TableHead>
                          <TableHead className="text-right">New Stock</TableHead>
                          <TableHead className="text-right">Change</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {adjustment.items.map(item => (
                          <TableRow key={item.id}>
                            <TableCell>
                              <div>
                                <div className="font-medium">{item.product.name}</div>
                                <div className="text-sm text-muted-foreground">{item.product.sku}</div>
                              </div>
                            </TableCell>
                            <TableCell className="text-right">{item.previousStock}</TableCell>
                            <TableCell className="text-right">{item.newStock}</TableCell>
                            <TableCell className="text-right">
                              {getDifferenceBadge(item.type === "IN" ? item.quantity : -item.quantity)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              ))}

              {totalPages > 1 && (
                <div className="flex items-center justify-between pt-4">
                  <Button
                    variant="outline"
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                  >
                    <IconChevronLeft className="h-4 w-4 mr-1" />
                    Previous
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    Page {currentPage} of {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                  >
                    Next
                    <IconChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
