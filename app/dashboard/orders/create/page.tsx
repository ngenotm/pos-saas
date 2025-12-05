"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { toast } from "sonner"
import { 
  IconTrash, 
  IconSearch,
  IconArrowLeft,
  IconShoppingCart,
  IconUser,
  IconCreditCard,
  IconReceipt,
  IconPlus,
  IconRotateClockwise,
  IconDeviceDesktop,
} from "@tabler/icons-react"
import { useSelectedStore } from "@/hooks/use-selected-store"

interface VariantCombination {
  id: string
  sku: string
  barcode: string | null
  price: number
  cost: number | null
  stock: number
  isActive: boolean
  options: {
    option: {
      id: string
      value: string
      template: {
        id: string
        name: string
      }
    }
  }[]
}

interface Product {
  id: string
  name: string
  sku: string
  price: number
  stock: number
  variantCombinations?: VariantCombination[]
  _count?: {
    variantCombinations: number
  }
}

interface Customer {
  id: string
  firstName: string
  lastName: string
  email?: string
  phone?: string
}

interface Employee {
  id: string
  firstName: string
  lastName: string
  email?: string
  role: string
  isActive: boolean
}

interface PosDevice {
  id: string
  deviceName: string
  deviceCode: string
  deviceType?: string
  isActive: boolean
}

interface OrderItem {
  productId: string
  productName: string
  variantCombinationId?: string
  variantLabel?: string
  quantity: number
  price: number
  discount: number
  tax: number
  subtotal: number
}

interface PaymentMethod {
  id: string
  name: string
  isCash: boolean
  isCashRounded: boolean
  cashRoundPrecision: number
  cashRoundMethod: string
  isVoucher: boolean
  isRounded: boolean
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export default function CreateOrderPage() {
  const router = useRouter()
  const selectedStoreId = useSelectedStore()
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [products, setProducts] = useState<Product[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [posDevices, setPosDevices] = useState<PosDevice[]>([])
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([])
  const [searchProduct, setSearchProduct] = useState("")
  const [searchCustomer, setSearchCustomer] = useState("")
  
  // Variant selection state
  const [isVariantDialogOpen, setIsVariantDialogOpen] = useState(false)
  const [selectedProductForVariant, setSelectedProductForVariant] = useState<Product | null>(null)
  
  // Form state
  const [customerId, setCustomerId] = useState<string>("")
  const [employeeId, setEmployeeId] = useState<string>("")
  const [posDeviceId, setPosDeviceId] = useState<string>("")
  const [items, setItems] = useState<OrderItem[]>([])
  const [notes, setNotes] = useState("")
  const [taxRate, setTaxRate] = useState(10)
  const [discountAmount, setDiscountAmount] = useState(0)
  const [tipAmount, setTipAmount] = useState(0)
  const [paymentMethod, setPaymentMethod] = useState<string>("")
  const [paymentStatus, setPaymentStatus] = useState<string>("PENDING")
  
  // Refund state
  const [isRefund, setIsRefund] = useState(false)
  const [originalOrderId, setOriginalOrderId] = useState<string | null>(null)
  const [originalOrderNumber, setOriginalOrderNumber] = useState<string | null>(null)

  // Load refund data from sessionStorage on mount
  useEffect(() => {
    const refundDataStr = sessionStorage.getItem('refundOrderData')
    if (refundDataStr) {
      try {
        const refundData = JSON.parse(refundDataStr)
        setIsRefund(refundData.isRefund)
        setOriginalOrderId(refundData.originalOrderId)
        setOriginalOrderNumber(refundData.originalOrderNumber)
        setCustomerId(refundData.customerId || "")
        setItems(refundData.items || [])
        setNotes(`Refund for Order #${refundData.originalOrderNumber}`)
        
        // Clear sessionStorage after loading
        sessionStorage.removeItem('refundOrderData')
        
        toast.info("Refund Order", {
          description: `Creating refund for Order #${refundData.originalOrderNumber}`,
        })
      } catch (error) {
        console.error("Error loading refund data:", error)
      }
    }
  }, [])

  // Fetch tenant
  useEffect(() => {
    const fetchTenant = async () => {
      try {
        const response = await fetch("/api/tenant/current")
        if (response.ok) {
          const tenant = await response.json()
          setTenantId(tenant.id)
        }
      } catch (error) {
        console.error("Error loading tenant:", error)
      }
    }
    fetchTenant()
  }, [])

  // Fetch products
  useEffect(() => {
    const fetchProducts = async () => {
      if (!tenantId) return
      try {
        const params = new URLSearchParams({
          page: "1",
          limit: "100",
          search: searchProduct,
          tenantId: tenantId,
        })
        const response = await fetch(`/api/tenant/products?${params}`)
        if (response.ok) {
          const data = await response.json()
          setProducts(data.products || [])
        }
      } catch (error) {
        console.error("Error loading products:", error)
      }
    }
    fetchProducts()
  }, [tenantId, searchProduct])

  // Fetch customers
  useEffect(() => {
    const fetchCustomers = async () => {
      if (!tenantId) return
      try {
        const params = new URLSearchParams({
          page: "1",
          limit: "100",
          search: searchCustomer,
          tenantId: tenantId,
        })
        const response = await fetch(`/api/tenant/customers?${params}`)
        if (response.ok) {
          const data = await response.json()
          setCustomers(data.customers || [])
        }
      } catch (error) {
        console.error("Error loading customers:", error)
      }
    }
    fetchCustomers()
  }, [tenantId, searchCustomer])

  // Fetch employees
  useEffect(() => {
    const fetchEmployees = async () => {
      if (!tenantId) return
      try {
        const params = new URLSearchParams({
          tenantId: tenantId,
        })
        const response = await fetch(`/api/tenant/employees?${params}`)
        if (response.ok) {
          const data = await response.json()
          setEmployees(data.employees || [])
        }
      } catch (error) {
        console.error("Error loading employees:", error)
      }
    }
    fetchEmployees()
  }, [tenantId])

  // Fetch POS devices
  useEffect(() => {
    const fetchPosDevices = async () => {
      if (!tenantId || !selectedStoreId) return
      try {
        const params = new URLSearchParams({
          tenantId: tenantId,
          storeId: selectedStoreId,
          isActive: "true",
        })
        const response = await fetch(`/api/tenant/pos-devices?${params}`)
        if (response.ok) {
          const data = await response.json()
          setPosDevices(data.devices || [])
        }
      } catch (error) {
        console.error("Error loading POS devices:", error)
      }
    }
    fetchPosDevices()
  }, [tenantId, selectedStoreId])

  // Fetch payment methods
  useEffect(() => {
    const fetchPaymentMethods = async () => {
      if (!tenantId) return
      try {
        const response = await fetch(`/api/tenant/payment-methods?tenantId=${tenantId}&limit=50`)
        if (response.ok) {
          const data = await response.json()
          const activeMethods = data.paymentMethods.filter((method: PaymentMethod) => method.isActive)
          setPaymentMethods(activeMethods)
          
          // Set default payment method if available and none is selected
          if (activeMethods.length > 0 && !paymentMethod) {
            const defaultMethod = activeMethods.find((method: PaymentMethod) => method.isCash) || activeMethods[0]
            setPaymentMethod(defaultMethod.id)
          }
        }
      } catch (error) {
        console.error("Error loading payment methods:", error)
        // Set fallback payment methods if API fails
        const fallbackMethods: PaymentMethod[] = [
          {
            id: "cash",
            name: "Cash",
            isCash: true,
            isCashRounded: false,
            cashRoundPrecision: 2,
            cashRoundMethod: "ROUND",
            isVoucher: false,
            isRounded: false,
            isActive: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          }
        ]
        setPaymentMethods(fallbackMethods)
        setPaymentMethod("cash")
      }
    }
    fetchPaymentMethods()
  }, [tenantId, paymentMethod])

  const addItem = (productId: string, variantCombinationId?: string) => {
    const product = products.find(p => p.id === productId)
    if (!product) return

    // If product has variants and no variant selected, show variant selection dialog
    if (!variantCombinationId && product._count?.variantCombinations && product._count.variantCombinations > 0) {
      setSelectedProductForVariant(product)
      setIsVariantDialogOpen(true)
      return
    }

    // Find the specific variant if provided
    let price = Number(product.price)
    let variantLabel = ""
    let sku = product.sku
    
    if (variantCombinationId && product.variantCombinations) {
      const variant = product.variantCombinations.find(v => v.id === variantCombinationId)
      if (variant) {
        price = Number(variant.price)
        variantLabel = variant.options.map(o => o.option.value).join(" + ")
        sku = variant.sku
      }
    }

    // Check if this exact product+variant combination already exists
    const existingItem = items.find(item => 
      item.productId === productId && 
      item.variantCombinationId === variantCombinationId
    )
    
    if (existingItem) {
      updateItemQuantity(productId, existingItem.quantity + 1, variantCombinationId)
      return
    }

    const newItem: OrderItem = {
      productId: product.id,
      productName: product.name,
      variantCombinationId,
      variantLabel,
      quantity: 1,
      price: price,
      discount: 0,
      tax: 0,
      subtotal: price,
    }

    setItems([...items, newItem])
    toast.success(`Added ${product.name}${variantLabel ? ` (${variantLabel})` : ''} to order`)
  }

  const removeItem = (productId: string, variantCombinationId?: string) => {
    setItems(items.filter(item => 
      !(item.productId === productId && item.variantCombinationId === variantCombinationId)
    ))
  }

  const updateItemQuantity = (productId: string, quantity: number, variantCombinationId?: string) => {
    // For refund orders, allow negative quantities
    // For regular orders, remove item if quantity < 1
    if (!isRefund && quantity < 1) {
      removeItem(productId, variantCombinationId)
      return
    }

    setItems(items.map(item => {
      if (item.productId === productId && item.variantCombinationId === variantCombinationId) {
        const subtotal = item.price * quantity - item.discount
        const tax = subtotal * (taxRate / 100)
        return { ...item, quantity, subtotal, tax }
      }
      return item
    }))
  }

  const updateItemDiscount = (productId: string, discount: number) => {
    setItems(items.map(item => {
      if (item.productId === productId) {
        const subtotal = item.price * item.quantity - discount
        const tax = subtotal * (taxRate / 100)
        return { ...item, discount, subtotal, tax }
      }
      return item
    }))
  }

  const calculateTotals = () => {
    const itemsSubtotal = items.reduce((sum, item) => {
      return sum + (item.price * item.quantity - item.discount)
    }, 0)
    
    const itemsTax = items.reduce((sum, item) => sum + item.tax, 0)
    const subtotal = Number(itemsSubtotal) || 0
    const tax = Number(itemsTax) || 0
    const discount = Number(discountAmount) || 0
    const tip = Number(tipAmount) || 0
    const total = subtotal + tax - discount + tip

    return { 
      subtotal: Number(subtotal) || 0, 
      tax: Number(tax) || 0, 
      discount: Number(discount) || 0, 
      tip: Number(tip) || 0, 
      total: Number(total) || 0 
    }
  }

  const totals = calculateTotals()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (items.length === 0) {
      toast.error("Please add at least one item to the order")
      return
    }

    if (!selectedStoreId) {
      toast.error("Please select a store from the navbar")
      return
    }

    setLoading(true)

    try {
      const orderData = {
        tenantId,
        storeId: selectedStoreId,
        customerId: customerId || undefined,
        employeeId: employeeId || undefined,
        posDeviceId: posDeviceId || undefined,
        items: items.map(item => ({
          productId: item.productId,
          quantity: item.quantity,
          price: item.price,
          discount: item.discount,
          tax: item.tax,
          subtotal: item.subtotal,
        })),
        subtotal: totals.subtotal,
        tax: totals.tax,
        discount: totals.discount,
        tip: totals.tip,
        total: totals.total,
        paymentMethod,
        paymentStatus,
        isRefund, // NEW: Flag for refund orders
        originalOrderId, // NEW: Link to original order
        notes: notes || undefined,
      }

      const response = await fetch("/api/tenant/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(orderData),
      })

      const result = await response.json()

      if (response.ok) {
        toast.success(isRefund ? "Refund order created successfully" : "Order created successfully", {
          description: isRefund 
            ? `Refund Order #${result.orderNumber} for ${originalOrderNumber}`
            : `Order #${result.orderNumber} has been created`,
        })
        router.push("/dashboard/orders")
      } else {
        toast.error(isRefund ? "Failed to create refund order" : "Failed to create order", {
          description: result.error || "Unknown error",
        })
      }
    } catch (error) {
      console.error("Error creating order:", error)
      toast.error("Failed to create order")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex-1 space-y-6 p-4 md:p-8 pt-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => router.push("/dashboard/orders")}
            >
              <IconArrowLeft className="h-5 w-5" />
            </Button>
            <h2 className="text-3xl font-bold tracking-tight flex items-center gap-2">
              {isRefund ? (
                <>
                  <IconRotateClockwise className="h-7 w-7 text-orange-600" />
                  <span>Create Refund Order</span>
                </>
              ) : (
                "Create New Order"
              )}
            </h2>
          </div>
          <p className="text-muted-foreground">
            {isRefund 
              ? `Refund for Order #${originalOrderNumber}` 
              : "Add products and customer information to create an order"}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => router.push("/dashboard/orders")}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={loading || items.length === 0 || !selectedStoreId}
            size="lg"
            className={isRefund ? "bg-orange-600 hover:bg-orange-700" : ""}
          >
            {loading ? "Creating..." : (isRefund ? "Create Refund" : "Create Order")}
          </Button>
        </div>
      </div>

      {!selectedStoreId && (
        <Card className="border-yellow-200 dark:border-yellow-800 bg-yellow-50 dark:bg-yellow-900/20">
          <CardContent className="pt-6">
            <p className="text-sm text-yellow-800 dark:text-yellow-200">
              ⚠️ Please select a store from the navbar before creating an order
            </p>
          </CardContent>
        </Card>
      )}

      <form onSubmit={handleSubmit}>
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Left Column - Order Lines (Takes 2 columns) */}
          <div className="lg:col-span-2 space-y-6">
            {/* Order Items Table */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <IconReceipt className="h-5 w-5" />
                      Order Lines
                    </CardTitle>
                    <CardDescription>Add products to build the order</CardDescription>
                  </div>
                  <Badge variant="outline" className="text-base px-3 py-1">
                    {items.length} {items.length === 1 ? 'Item' : 'Items'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Add Product Input */}
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <IconSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Search products by name or SKU and press Enter..."
                      value={searchProduct}
                      onChange={(e) => setSearchProduct(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          const firstProduct = products[0]
                          if (firstProduct) {
                            addItem(firstProduct.id)
                            setSearchProduct("")
                          }
                        }
                      }}
                      className="pl-9"
                    />
                  </div>
                  <Select 
                    value="" 
                    onValueChange={(value) => {
                      if (value) {
                        addItem(value)
                        setSearchProduct("")
                      }
                    }}
                  >
                    <SelectTrigger className="w-[180px]">
                      <SelectValue placeholder="Quick Add" />
                    </SelectTrigger>
                    <SelectContent>
                      {products.slice(0, 20).map((product) => (
                        <SelectItem key={product.id} value={product.id}>
                          {product.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Order Lines Table */}
                {items.length === 0 ? (
                  <div className="border-2 border-dashed rounded-lg p-12 text-center">
                    <IconShoppingCart className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">No items added yet</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      Search and add products to start building the order
                    </p>
                  </div>
                ) : (
                  <div className="rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/50">
                          <TableHead className="w-[35%]">Product</TableHead>
                          <TableHead className="text-center w-[15%]">Quantity</TableHead>
                          <TableHead className="text-right w-[12%]">Price</TableHead>
                          <TableHead className="text-right w-[15%]">Discount</TableHead>
                          <TableHead className="text-right w-[15%]">Subtotal</TableHead>
                          <TableHead className="text-center w-[8%]">Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {items.map((item, index) => (
                          <TableRow key={`${item.productId}-${item.variantCombinationId || 'no-variant'}-${index}`} className="hover:bg-muted/30">
                            <TableCell>
                              <div className="font-medium">{item.productName}</div>
                              {item.variantLabel && (
                                <div className="text-xs text-muted-foreground mt-0.5">
                                  <Badge variant="outline" className="text-xs">
                                    {item.variantLabel}
                                  </Badge>
                                </div>
                              )}
                              <div className="text-xs text-muted-foreground mt-0.5">
                                ${Number(item.price).toFixed(2)} each
                              </div>
                            </TableCell>
                            <TableCell className="text-center">
                              <div className="flex items-center justify-center gap-1">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="icon"
                                  className="h-8 w-8"
                                  onClick={() => updateItemQuantity(item.productId, item.quantity - 1, item.variantCombinationId)}
                                >
                                  -
                                </Button>
                                <Input
                                  type="number"
                                  min={isRefund ? undefined : "1"}
                                  value={item.quantity || ""}
                                  onChange={(e) => {
                                    const val = parseInt(e.target.value)
                                    if (!isNaN(val)) {
                                      updateItemQuantity(item.productId, val, item.variantCombinationId)
                                    }
                                  }}
                                  className="h-8 w-16 text-center"
                                />
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="icon"
                                  className="h-8 w-8"
                                  onClick={() => updateItemQuantity(item.productId, item.quantity + 1, item.variantCombinationId)}
                                >
                                  +
                                </Button>
                              </div>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="font-medium">
                                ${Number(item.price).toFixed(2)}
                              </div>
                            </TableCell>
                            <TableCell className="text-right">
                              <Input
                                type="number"
                                min="0"
                                step="0.01"
                                value={item.discount || ""}
                                onChange={(e) => updateItemDiscount(item.productId, parseFloat(e.target.value) || 0)}
                                className="h-8 text-right"
                                placeholder="0.00"
                              />
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="font-bold text-base">
                                ${Number(item.subtotal).toFixed(2)}
                              </div>
                            </TableCell>
                            <TableCell className="text-center">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => removeItem(item.productId, item.variantCombinationId)}
                                className="h-8 w-8 hover:bg-destructive/10 hover:text-destructive"
                              >
                                <IconTrash className="h-4 w-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                        
                        {/* Totals Row */}
                        <TableRow className="bg-muted/30 font-medium border-t-2">
                          <TableCell colSpan={4} className="text-right">
                            <div className="space-y-1">
                              <div className="text-sm text-muted-foreground">Subtotal</div>
                              <div className="text-sm text-muted-foreground">Tax ({taxRate}%)</div>
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="space-y-1">
                              <div className="text-sm">${totals.subtotal.toFixed(2)}</div>
                              <div className="text-sm">${totals.tax.toFixed(2)}</div>
                            </div>
                          </TableCell>
                          <TableCell></TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Column - Customer & Payment */}
          <div className="space-y-6">
            {/* Customer Selection */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <IconUser className="h-5 w-5" />
                  Customer
                </CardTitle>
                <CardDescription>Optional - Select a customer</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="relative">
                  <IconSearch className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search customers..."
                    value={searchCustomer}
                    onChange={(e) => setSearchCustomer(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <Select value={customerId || undefined} onValueChange={setCustomerId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Walk-in Customer" />
                  </SelectTrigger>
                  <SelectContent>
                    {customers.map((customer) => (
                      <SelectItem key={customer.id} value={customer.id}>
                        <div className="flex flex-col">
                          <span>{customer.firstName} {customer.lastName}</span>
                          {customer.email && (
                            <span className="text-xs text-muted-foreground">{customer.email}</span>
                          )}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </CardContent>
            </Card>

            {/* Employee Selection */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <IconUser className="h-5 w-5" />
                  Employee
                </CardTitle>
                <CardDescription>Select the employee creating this order</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Select value={employeeId || undefined} onValueChange={setEmployeeId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select Employee" />
                  </SelectTrigger>
                  <SelectContent>
                    {employees
                      .filter((employee) => employee.isActive)
                      .map((employee) => (
                        <SelectItem key={employee.id} value={employee.id}>
                          <div className="flex flex-col">
                            <span>
                              {employee.firstName} {employee.lastName}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {employee.role}
                            </span>
                          </div>
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </CardContent>
            </Card>

            {/* POS Device Selection */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <IconDeviceDesktop className="h-5 w-5" />
                  POS Device
                </CardTitle>
                <CardDescription>Select the device used for this order</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Select value={posDeviceId || undefined} onValueChange={setPosDeviceId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select Device" />
                  </SelectTrigger>
                  <SelectContent>
                    {posDevices.map((device) => (
                      <SelectItem key={device.id} value={device.id}>
                        <div className="flex flex-col">
                          <span>{device.deviceName}</span>
                          <span className="text-xs text-muted-foreground">
                            {device.deviceCode}
                            {device.deviceType && ` • ${device.deviceType}`}
                          </span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {posDevices.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    No active POS devices found for this store
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Order Summary */}
            {items.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Order Summary</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Subtotal</span>
                      <span className="font-medium">${totals.subtotal.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Tax ({taxRate}%)</span>
                      <span className="font-medium">${totals.tax.toFixed(2)}</span>
                    </div>
                    
                    <Separator />
                    
                    <div className="space-y-2">
                      <Label htmlFor="discount">Order Discount</Label>
                      <Input
                        id="discount"
                        type="number"
                        min="0"
                        step="0.01"
                        value={discountAmount || ""}
                        onChange={(e) => setDiscountAmount(parseFloat(e.target.value) || 0)}
                        placeholder="0.00"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="tip">Tip</Label>
                      <Input
                        id="tip"
                        type="number"
                        min="0"
                        step="0.01"
                        value={tipAmount || ""}
                        onChange={(e) => setTipAmount(parseFloat(e.target.value) || 0)}
                        placeholder="0.00"
                      />
                    </div>

                    <Separator />

                    <div className="flex justify-between text-lg font-bold">
                      <span>Total</span>
                      <span>${totals.total.toFixed(2)}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Payment */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <IconCreditCard className="h-5 w-5" />
                  Payment
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="paymentMethod">Payment Method</Label>
                  <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                    <SelectTrigger id="paymentMethod" disabled={paymentMethods.length === 0}>
                      <SelectValue placeholder={paymentMethods.length === 0 ? "Loading payment methods..." : "Select payment method"} />
                    </SelectTrigger>
                    <SelectContent>
                      {paymentMethods.map((method) => (
                        <SelectItem key={method.id} value={method.id}>
                          {method.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="paymentStatus">Payment Status</Label>
                  <Select value={paymentStatus} onValueChange={setPaymentStatus}>
                    <SelectTrigger id="paymentStatus">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PENDING">Pending</SelectItem>
                      <SelectItem value="COMPLETED">Completed</SelectItem>
                      <SelectItem value="FAILED">Failed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="notes">Notes (Optional)</Label>
                  <Input
                    id="notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Add order notes..."
                  />
                </div>
              </CardContent>
            </Card>

            {/* Action Buttons */}
            <div className="flex flex-col gap-2">
              <Button
                type="submit"
                size="lg"
                disabled={loading || items.length === 0 || !selectedStoreId}
                className="w-full"
              >
                {loading ? "Creating Order..." : "Create Order"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => router.push("/dashboard/orders")}
                className="w-full"
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      </form>

      {/* Variant Selection Dialog */}
      <Dialog open={isVariantDialogOpen} onOpenChange={setIsVariantDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Select Variant</DialogTitle>
            <DialogDescription>
              Choose a variant for {selectedProductForVariant?.name}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3 py-4">
            {selectedProductForVariant?.variantCombinations && selectedProductForVariant.variantCombinations.length > 0 ? (
              selectedProductForVariant.variantCombinations.map((variant) => {
                const variantLabel = variant.options.map(o => o.option.value).join(" + ")
                const isInStock = variant.stock > 0
                
                return (
                  <div
                    key={variant.id}
                    className={`border rounded-lg p-4 cursor-pointer transition-colors ${
                      isInStock 
                        ? 'hover:bg-muted/50 hover:border-primary' 
                        : 'opacity-50 cursor-not-allowed'
                    }`}
                    onClick={() => {
                      if (isInStock) {
                        addItem(selectedProductForVariant.id, variant.id)
                        setIsVariantDialogOpen(false)
                        setSelectedProductForVariant(null)
                      }
                    }}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="font-medium text-base mb-1">{variantLabel}</div>
                        <div className="flex flex-wrap gap-1.5 mb-2">
                          {variant.options.map((opt) => (
                            <Badge key={opt.option.id} variant="outline" className="text-xs">
                              {opt.option.template.name}: {opt.option.value}
                            </Badge>
                          ))}
                        </div>
                        <div className="flex items-center gap-3 text-sm text-muted-foreground">
                          <span className="font-mono">{variant.sku}</span>
                          <Separator orientation="vertical" className="h-4" />
                          <span>Stock: {variant.stock}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-lg font-bold">${Number(variant.price).toFixed(2)}</div>
                        {!isInStock && (
                          <Badge variant="destructive" className="mt-1">Out of Stock</Badge>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                No variants available
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsVariantDialogOpen(false)
                setSelectedProductForVariant(null)
              }}
            >
              Cancel
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
