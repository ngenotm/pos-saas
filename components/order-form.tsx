"use client"

import { useState, useEffect } from "react"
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
import { toast } from "sonner"
import { IconPlus, IconTrash, IconSearch } from "@tabler/icons-react"
import { useSelectedStore } from "@/hooks/use-selected-store"

interface Product {
  id: string
  name: string
  sku: string
  price: number
  stock: number
}

interface Customer {
  id: string
  firstName: string
  lastName: string
  email?: string
  phone?: string
}

interface PaymentMethod {
  id: string
  name: string
  source: string
  isCash: boolean
  isActive: boolean
}

interface OrderItem {
  productId: string
  productName: string
  quantity: number
  price: number
  discount: number
  tax: number
  subtotal: number
}

interface OrderFormProps {
  tenantId: string
  onSuccess: () => void
  onCancel: () => void
}

export function OrderForm({ tenantId, onSuccess, onCancel }: OrderFormProps) {
  const selectedStoreId = useSelectedStore()
  const [loading, setLoading] = useState(false)
  const [products, setProducts] = useState<Product[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([])
  const [searchProduct, setSearchProduct] = useState("")
  const [searchCustomer, setSearchCustomer] = useState("")
  
  // Form state
  const [customerId, setCustomerId] = useState<string>("")
  const [items, setItems] = useState<OrderItem[]>([])
  const [notes, setNotes] = useState("")
  const [taxRate, setTaxRate] = useState(10) // 10% default tax rate
  const [discountAmount, setDiscountAmount] = useState(0)
  const [tipAmount, setTipAmount] = useState(0)
  const [paymentMethodId, setPaymentMethodId] = useState<string>("")
  const [paymentStatus, setPaymentStatus] = useState<string>("PENDING")

  // Fetch products
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const params = new URLSearchParams({
          page: "1",
          limit: "100",
          search: searchProduct,
          tenantId: tenantId,
        })
        const response = await fetch(`/api/tenant/products?${params}`)
        const data = await response.json()
        
        if (response.ok) {
          setProducts(data.products || [])
        }
      } catch (error) {
        console.error("Error fetching products:", error)
      }
    }

    if (tenantId) {
      fetchProducts()
    }
  }, [tenantId, searchProduct])

  // Fetch customers
  useEffect(() => {
    const fetchCustomers = async () => {
      try {
        const params = new URLSearchParams({
          page: "1",
          limit: "100",
          search: searchCustomer,
          tenantId: tenantId,
        })
        const response = await fetch(`/api/tenant/customers?${params}`)
        const data = await response.json()
        
        if (response.ok) {
          setCustomers(data.customers || [])
        }
      } catch (error) {
        console.error("Error fetching customers:", error)
      }
    }

    if (tenantId) {
      fetchCustomers()
    }
  }, [tenantId, searchCustomer])

  // Fetch payment methods
  useEffect(() => {
    const fetchPaymentMethods = async () => {
      try {
        const params = new URLSearchParams({
          tenantId: tenantId,
        })
        const response = await fetch(`/api/tenant/payment-methods?${params}`)
        const data = await response.json()
        
        if (response.ok) {
          setPaymentMethods(data.paymentMethods || [])
          // Set default payment method if available
          if (data.paymentMethods && data.paymentMethods.length > 0 && !paymentMethodId) {
            setPaymentMethodId(data.paymentMethods[0].id)
          }
        }
      } catch (error) {
        console.error("Error fetching payment methods:", error)
      }
    }

    if (tenantId) {
      fetchPaymentMethods()
    }
  }, [tenantId, paymentMethodId])

  const addItem = (productId: string) => {
    const product = products.find(p => p.id === productId)
    if (!product) return

    // Check if product already in items
    const existingItem = items.find(item => item.productId === productId)
    if (existingItem) {
      // Increase quantity
      updateItemQuantity(productId, existingItem.quantity + 1)
      return
    }

    const price = Number(product.price)
    const newItem: OrderItem = {
      productId: product.id,
      productName: product.name,
      quantity: 1,
      price: price,
      discount: 0,
      tax: 0,
      subtotal: price,
    }

    setItems([...items, newItem])
  }

  const removeItem = (productId: string) => {
    setItems(items.filter(item => item.productId !== productId))
  }

  const updateItemQuantity = (productId: string, quantity: number) => {
    if (quantity < 1) {
      removeItem(productId)
      return
    }

    setItems(items.map(item => {
      if (item.productId === productId) {
        const subtotal = item.price * quantity - item.discount
        const tax = (subtotal * taxRate) / 100
        return {
          ...item,
          quantity,
          tax,
          subtotal: subtotal + tax,
        }
      }
      return item
    }))
  }

  const updateItemDiscount = (productId: string, discount: number) => {
    setItems(items.map(item => {
      if (item.productId === productId) {
        const subtotal = (item.price * item.quantity) - discount
        const tax = (subtotal * taxRate) / 100
        return {
          ...item,
          discount,
          tax,
          subtotal: subtotal + tax,
        }
      }
      return item
    }))
  }

  // Calculate totals
  const calculateTotals = () => {
    const itemsSubtotal = items.reduce((sum, item) => {
      return sum + (item.price * item.quantity - item.discount)
    }, 0)
    
    const itemsTax = items.reduce((sum, item) => sum + item.tax, 0)
    const subtotal = itemsSubtotal
    const tax = itemsTax
    const discount = discountAmount
    const tip = tipAmount
    const total = subtotal + tax - discount + tip

    return { subtotal, tax, discount, tip, total }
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
      // Create order
      const orderData = {
        tenantId,
        storeId: selectedStoreId,
        customerId: customerId || undefined,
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
        paymentMethodId,
        paymentStatus,
        notes: notes || undefined,
      }

      const response = await fetch("/api/tenant/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(orderData),
      })

      const result = await response.json()

      if (response.ok) {
        toast.success("Order created successfully", {
          description: `Order #${result.orderNumber} has been created`,
        })
        onSuccess()
      } else {
        toast.error("Failed to create order", {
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
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Store Info */}
      {!selectedStoreId && (
        <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3">
          <p className="text-sm text-yellow-800 dark:text-yellow-200">
            ⚠️ Please select a store from the navbar before creating an order
          </p>
        </div>
      )}
      
      {/* Customer Selection */}
      <div className="space-y-2">
        <Label htmlFor="customer">Customer (Optional)</Label>
        <Select value={customerId || undefined} onValueChange={setCustomerId}>
          <SelectTrigger>
            <SelectValue placeholder="Walk-in Customer (No customer selected)" />
          </SelectTrigger>
          <SelectContent>
            <div className="p-2">
              <div className="relative">
                <IconSearch className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search customers..."
                  value={searchCustomer}
                  onChange={(e) => setSearchCustomer(e.target.value)}
                  className="pl-8"
                  onClick={(e) => e.stopPropagation()}
                />
              </div>
            </div>
            {customers.map((customer) => (
              <SelectItem key={customer.id} value={customer.id}>
                {customer.firstName} {customer.lastName}
                {customer.email && ` (${customer.email})`}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Product Selection */}
      <div className="space-y-2">
        <Label>Add Products</Label>
        <Select onValueChange={addItem}>
          <SelectTrigger>
            <SelectValue placeholder="Select a product to add" />
          </SelectTrigger>
          <SelectContent>
            <div className="p-2">
              <div className="relative">
                <IconSearch className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search products..."
                  value={searchProduct}
                  onChange={(e) => setSearchProduct(e.target.value)}
                  className="pl-8"
                  onClick={(e) => e.stopPropagation()}
                />
              </div>
            </div>
            {products.map((product) => (
              <SelectItem key={product.id} value={product.id}>
                {product.name} - ${Number(product.price).toFixed(2)}
                {product.stock > 0 && ` (Stock: ${product.stock})`}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Order Items */}
      {items.length > 0 && (
        <div className="space-y-2">
          <Label>Order Items</Label>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[40%]">Product</TableHead>
                  <TableHead className="text-center w-[15%]">Quantity</TableHead>
                  <TableHead className="text-right w-[15%]">Unit Price</TableHead>
                  <TableHead className="text-right w-[15%]">Discount</TableHead>
                  <TableHead className="text-right w-[12%]">Total</TableHead>
                  <TableHead className="text-right w-[3%]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.productId}>
                    <TableCell className="font-medium">
                      {item.productName}
                    </TableCell>
                    <TableCell className="text-center">
                      <Input
                        type="number"
                        min="1"
                        value={item.quantity || ""}
                        onChange={(e) => updateItemQuantity(item.productId, parseInt(e.target.value) || 1)}
                        className="h-9 text-center w-20 mx-auto"
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      ${Number(item.price).toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={item.discount || ""}
                        onChange={(e) => updateItemDiscount(item.productId, parseFloat(e.target.value) || 0)}
                        className="h-9 text-right w-24 ml-auto"
                        placeholder="0.00"
                      />
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      ${Number(item.subtotal).toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeItem(item.productId)}
                        className="h-8 w-8 p-0"
                      >
                        <IconTrash className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {/* Order Totals */}
      {items.length > 0 && (
        <div className="space-y-3 p-4 bg-muted rounded-lg">
          <div className="flex justify-between text-sm">
            <span>Subtotal:</span>
            <span className="font-medium">${totals.subtotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span>Tax ({taxRate}%):</span>
            <span className="font-medium">${totals.tax.toFixed(2)}</span>
          </div>
          <div className="flex justify-between items-center text-sm">
            <span>Order Discount:</span>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={discountAmount || ""}
              onChange={(e) => setDiscountAmount(parseFloat(e.target.value) || 0)}
              className="w-32 h-8 text-right"
              placeholder="0.00"
            />
          </div>
          <div className="flex justify-between items-center text-sm">
            <span>Tip:</span>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={tipAmount || ""}
              onChange={(e) => setTipAmount(parseFloat(e.target.value) || 0)}
              className="w-32 h-8 text-right"
              placeholder="0.00"
            />
          </div>
          <div className="flex justify-between text-lg font-bold border-t pt-2">
            <span>Total:</span>
            <span>${totals.total.toFixed(2)}</span>
          </div>
        </div>
      )}

      {/* Payment Method */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="paymentMethod">Payment Method</Label>
          <Select value={paymentMethodId} onValueChange={setPaymentMethodId}>
            <SelectTrigger>
              <SelectValue placeholder="Select payment method" />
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
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="PENDING">Pending</SelectItem>
              <SelectItem value="COMPLETED">Completed</SelectItem>
              <SelectItem value="FAILED">Failed</SelectItem>
              <SelectItem value="REFUNDED">Refunded</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Notes */}
      <div className="space-y-2">
        <Label htmlFor="notes">Notes (Optional)</Label>
        <textarea
          id="notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Add any notes about this order..."
          rows={3}
          className="w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      {/* Form Actions */}
      <div className="flex justify-end space-x-2 pt-4 border-t">
        <Button type="button" variant="outline" onClick={onCancel} disabled={loading}>
          Cancel
        </Button>
        <Button type="submit" disabled={loading || items.length === 0}>
          {loading ? "Creating..." : "Create Order"}
        </Button>
      </div>
    </form>
  )
}
