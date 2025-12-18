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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { toast } from "sonner"
import { 
  IconPlus, 
  IconSearch, 
  IconChevronLeft,
  IconChevronRight,
  IconPackageImport,
  IconPackageExport,
  IconArrowDown,
  IconArrowUp,
} from "@tabler/icons-react"

interface InventoryTransaction {
  id: string
  productId: string
  variantCombinationId?: string | null
  storeId: string
  type: "IN" | "OUT"
  quantity: number
  previousStock: number
  newStock: number
  reason?: string
  referenceNumber?: string
  notes?: string
  createdAt: string
  product?: {
    id: string
    name: string
    sku: string
  }
  variantCombination?: {
    id: string
    sku: string
    options: Array<{
      option: {
        value: string
        displayOrder: number
        template: {
          name: string
        }
      }
    }>
  } | null
  store?: {
    id: string
    name: string
  }
}

interface VariantOption {
  option: {
    id: string
    value: string
    displayOrder: number
    template: {
      id: string
      name: string
    }
  }
}

interface VariantCombination {
  id: string
  sku: string
  price: number
  cost: number | null
  stock: number
  options: VariantOption[]
}

interface Product {
  id: string
  name: string
  sku: string
  stock: number
  variantCombinations?: VariantCombination[]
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

export default function InventoryPage() {
  const { data: session, status } = useSession()
  const [transactions, setTransactions] = useState<InventoryTransaction[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [stores, setStores] = useState<Store[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [transactionType, setTransactionType] = useState<"all" | "IN" | "OUT">("all")
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  })

  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isVariantDialogOpen, setIsVariantDialogOpen] = useState(false)
  const [selectedProductForVariant, setSelectedProductForVariant] = useState<Product | null>(null)
  const [formData, setFormData] = useState({
    productId: "",
    variantCombinationId: "",
    storeId: "",
    type: "IN" as "IN" | "OUT",
    quantity: "",
    reason: "",
    referenceNumber: "",
    notes: "",
  })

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

  // Fetch products
  useEffect(() => {
    const fetchProducts = async () => {
      if (!tenantId) return
      
      try {
        const response = await fetch(`/api/tenant/products?tenantId=${tenantId}&limit=1000`)
        if (response.ok) {
          const data = await response.json()
          setProducts(data.products || [])
        }
      } catch (error) {
        console.error("Error loading products:", error)
      }
    }
    fetchProducts()
  }, [tenantId])

  // Handle product selection with variant check
  const handleProductSelect = (productId: string) => {
    const product = products.find(p => p.id === productId)
    
    if (product && product.variantCombinations && product.variantCombinations.length > 0) {
      // Product has variants - open variant selection dialog
      setSelectedProductForVariant(product)
      setFormData({ ...formData, productId, variantCombinationId: "" })
      setIsVariantDialogOpen(true)
    } else {
      // Product has no variants - select directly
      setFormData({ ...formData, productId, variantCombinationId: "" })
    }
  }

  // Handle variant selection
  const handleVariantSelect = (variantCombinationId: string) => {
    setFormData({ ...formData, variantCombinationId })
    setIsVariantDialogOpen(false)
  }

  // Fetch stores
  useEffect(() => {
    const fetchStores = async () => {
      if (!tenantId) return
      
      try {
        const response = await fetch(`/api/tenant/stores?tenantId=${tenantId}&limit=1000`)
        if (response.ok) {
          const data = await response.json()
          setStores(data.stores || [])
        }
      } catch (error) {
        console.error("Error loading stores:", error)
      }
    }
    fetchStores()
  }, [tenantId])

  // Fetch inventory transactions
  const fetchTransactions = async (page = 1, searchQuery = search, type = transactionType) => {
    if (!tenantId) return
    
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: pagination.limit.toString(),
        search: searchQuery,
        tenantId: tenantId,
      })

      if (type !== "all") {
        params.append("type", type)
      }

      const response = await fetch(`/api/tenant/inventory?${params}`)
      const data = await response.json()

      if (response.ok) {
        setTransactions(data.transactions || [])
        setPagination(data.pagination || {
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 0,
        })
      } else {
        toast.error("Failed to load inventory transactions", {
          description: data.error || "Unknown error",
        })
      }
    } catch (error) {
      console.error("Error loading transactions:", error)
      toast.error("Error loading inventory transactions")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (tenantId) {
      fetchTransactions()
    }
  }, [tenantId])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    fetchTransactions(1, search, transactionType)
  }

  const handleTabChange = (value: string) => {
    const type = value as "all" | "IN" | "OUT"
    setTransactionType(type)
    fetchTransactions(1, search, type)
  }

  const openDialog = () => {
    setFormData({
      productId: "",
      variantCombinationId: "",
      storeId: "",
      type: "IN",
      quantity: "",
      reason: "",
      referenceNumber: "",
      notes: "",
    })
    setIsDialogOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!tenantId) return

    if (!formData.productId || !formData.storeId || !formData.quantity) {
      toast.error("Please fill in all required fields")
      return
    }

    try {
      const response = await fetch("/api/tenant/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          ...formData,
          variantCombinationId: formData.variantCombinationId || undefined,
          quantity: parseInt(formData.quantity),
        }),
      })

      if (response.ok) {
        toast.success("Inventory transaction recorded successfully")
        setIsDialogOpen(false)
        fetchTransactions(pagination.page)
        // Refresh products to show updated stock
        const productsResponse = await fetch(`/api/tenant/products?tenantId=${tenantId}&limit=1000`)
        if (productsResponse.ok) {
          const productsData = await productsResponse.json()
          setProducts(productsData.products || [])
        }
      } else {
        const data = await response.json()
        toast.error("Failed to record transaction", {
          description: data.error,
        })
      }
    } catch (error) {
      toast.error("Error recording transaction")
    }
  }

  if (status === "loading" || !tenantId) {
    return (
      <div className="flex items-center justify-center h-96">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    )
  }

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Inventory Management</h2>
          <p className="text-muted-foreground">
            Track incoming and outgoing inventory
          </p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={openDialog}>
              <IconPlus className="mr-2 h-4 w-4" />
              New Transaction
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Record Inventory Transaction</DialogTitle>
              <DialogDescription>
                Add or remove stock from your inventory
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <Label htmlFor="type">Transaction Type *</Label>
                  <Select 
                    value={formData.type} 
                    onValueChange={(value: "IN" | "OUT") => setFormData({ ...formData, type: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="IN">
                        <div className="flex items-center gap-2">
                          <IconArrowDown className="h-4 w-4 text-green-600" />
                          Stock In (Incoming)
                        </div>
                      </SelectItem>
                      <SelectItem value="OUT">
                        <div className="flex items-center gap-2">
                          <IconArrowUp className="h-4 w-4 text-red-600" />
                          Stock Out (Outgoing)
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="col-span-2">
                  <Label htmlFor="productId">Product *</Label>
                  <Select 
                    value={formData.productId} 
                    onValueChange={handleProductSelect}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select a product" />
                    </SelectTrigger>
                    <SelectContent>
                      {products.map((product) => (
                        <SelectItem key={product.id} value={product.id}>
                          {product.name} ({product.sku}) - Stock: {product.stock}
                          {product.variantCombinations && product.variantCombinations.length > 0 && (
                            <Badge variant="secondary" className="ml-2">Has Variants</Badge>
                          )}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {formData.variantCombinationId && (
                    <p className="text-sm text-muted-foreground mt-1">
                      Variant selected: {
                        products
                          .find(p => p.id === formData.productId)
                          ?.variantCombinations?.find(v => v.id === formData.variantCombinationId)
                          ?.options.map(o => o.option.value).join(" • ")
                      }
                    </p>
                  )}
                </div>

                <div className="col-span-2">
                  <Label htmlFor="storeId">Store *</Label>
                  <Select 
                    value={formData.storeId} 
                    onValueChange={(value) => setFormData({ ...formData, storeId: value })}
                  >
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

                <div>
                  <Label htmlFor="quantity">Quantity *</Label>
                  <Input
                    id="quantity"
                    type="number"
                    min="1"
                    value={formData.quantity}
                    onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="referenceNumber">Reference Number</Label>
                  <Input
                    id="referenceNumber"
                    placeholder="PO-12345"
                    value={formData.referenceNumber}
                    onChange={(e) => setFormData({ ...formData, referenceNumber: e.target.value })}
                  />
                </div>

                <div className="col-span-2">
                  <Label htmlFor="reason">Reason</Label>
                  <Input
                    id="reason"
                    placeholder="Purchase, Return, Damage, etc."
                    value={formData.reason}
                    onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                  />
                </div>

                <div className="col-span-2">
                  <Label htmlFor="notes">Notes</Label>
                  <Input
                    id="notes"
                    placeholder="Additional information"
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  />
                </div>
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">
                  Record Transaction
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Variant Selection Dialog */}
      <Dialog open={isVariantDialogOpen} onOpenChange={setIsVariantDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Select Variant</DialogTitle>
            <DialogDescription>
              Choose which variant of {selectedProductForVariant?.name} to adjust inventory for
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4">
            {selectedProductForVariant?.variantCombinations?.map((variant) => (
              <div
                key={variant.id}
                onClick={() => handleVariantSelect(variant.id)}
                className="border rounded-lg p-4 cursor-pointer hover:border-primary hover:bg-accent transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">SKU: {variant.sku}</span>
                    <Badge variant={variant.stock > 0 ? "default" : "destructive"}>
                      Stock: {variant.stock}
                    </Badge>
                  </div>
                  
                  <div className="flex flex-wrap gap-1">
                    {variant.options.map((opt, idx) => (
                      <Badge key={idx} variant="outline">
                        {opt.option.template.name}: {opt.option.value}
                      </Badge>
                    ))}
                  </div>
                  
                  <div className="text-sm text-muted-foreground">
                    Price: ${Number(variant.price).toFixed(2)}
                    {variant.cost && ` • Cost: $${Number(variant.cost).toFixed(2)}`}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsVariantDialogOpen(false)
                setFormData({ ...formData, productId: "", variantCombinationId: "" })
              }}
            >
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Tabs defaultValue="all" value={transactionType} onValueChange={handleTabChange}>
        <TabsList>
          <TabsTrigger value="all">All Transactions</TabsTrigger>
          <TabsTrigger value="IN">
            <IconArrowDown className="mr-2 h-4 w-4" />
            Stock In
          </TabsTrigger>
          <TabsTrigger value="OUT">
            <IconArrowUp className="mr-2 h-4 w-4" />
            Stock Out
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="flex items-center gap-4">
        <form onSubmit={handleSearch} className="flex-1 flex gap-2">
          <div className="relative flex-1">
            <IconSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by product, SKU, reference number..."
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
              <TableHead>Date</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Product</TableHead>
              <TableHead>Store</TableHead>
              <TableHead className="text-right">Previous Stock</TableHead>
              <TableHead className="text-right">Quantity</TableHead>
              <TableHead className="text-right">New Stock</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead>Reference</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center py-8">
                  Loading...
                </TableCell>
              </TableRow>
            ) : transactions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center py-8">
                  <div className="flex flex-col items-center gap-2">
                    <IconPackageImport className="h-12 w-12 text-muted-foreground" />
                    <p className="text-muted-foreground">No inventory transactions found</p>
                    <Button variant="outline" onClick={openDialog}>
                      <IconPlus className="mr-2 h-4 w-4" />
                      Record First Transaction
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              transactions.map((transaction) => (
                <TableRow key={transaction.id}>
                  <TableCell>
                    {new Date(transaction.createdAt).toLocaleDateString()}
                  </TableCell>
                  <TableCell>
                    <Badge variant={transaction.type === "IN" ? "default" : "destructive"}>
                      {transaction.type === "IN" ? (
                        <><IconArrowDown className="mr-1 h-3 w-3" /> In</>
                      ) : (
                        <><IconArrowUp className="mr-1 h-3 w-3" /> Out</>
                      )}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div>
                      <div className="font-medium">{transaction.product?.name}</div>
                      <div className="text-sm text-muted-foreground">
                        SKU: {transaction.product?.sku}
                      </div>
                      {transaction.variantCombination && (
                        <div className="mt-1 space-y-1">
                          <div className="flex flex-wrap gap-1">
                            {transaction.variantCombination.options
                              .sort((a, b) => a.option.displayOrder - b.option.displayOrder)
                              .map((opt, idx) => (
                                <Badge key={idx} variant="secondary" className="text-xs">
                                  {opt.option.template.name}: {opt.option.value}
                                </Badge>
                              ))}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            Variant SKU: {transaction.variantCombination.sku}
                          </div>
                          <div className="text-xs text-muted-foreground font-mono">
                            ID: {transaction.variantCombinationId}
                          </div>
                        </div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>{transaction.store?.name}</TableCell>
                  <TableCell className="text-right">{transaction.previousStock}</TableCell>
                  <TableCell className="text-right font-medium">
                    <span className={transaction.type === "IN" ? "text-green-600" : "text-red-600"}>
                      {transaction.type === "IN" ? "+" : "-"}{transaction.quantity}
                    </span>
                  </TableCell>
                  <TableCell className="text-right font-medium">{transaction.newStock}</TableCell>
                  <TableCell>{transaction.reason || "-"}</TableCell>
                  <TableCell>{transaction.referenceNumber || "-"}</TableCell>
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
            {pagination.total} transactions
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchTransactions(pagination.page - 1)}
              disabled={pagination.page === 1}
            >
              <IconChevronLeft className="h-4 w-4 mr-1" />
              Previous
            </Button>
            <div className="flex items-center gap-2 px-3">
              <span className="text-sm text-muted-foreground">
                Page {pagination.page} of {pagination.totalPages}
              </span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchTransactions(pagination.page + 1)}
              disabled={pagination.page === pagination.totalPages}
            >
              Next
              <IconChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
