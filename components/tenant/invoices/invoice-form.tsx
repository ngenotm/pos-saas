"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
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
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { toast } from "sonner"
import {
  IconPlus,
  IconTrash,
  IconCalendar,
  IconSearch,
  IconX,
  IconChevronDown,
} from "@tabler/icons-react"
import { format } from "date-fns"
import { cn } from "@/lib/utils"
import { useSelectedStore } from "@/hooks/use-selected-store"

interface Customer {
  id: string
  firstName: string
  lastName: string
  email?: string
  phone?: string
  address?: string
  city?: string
  state?: string
  postalCode?: string
  country?: string
}

interface Product {
  id: string
  name: string
  sku?: string
  price: number
  productTaxes?: {
    id: string
    tax: Tax
  }[]
  variants?: {
    id: string
    sku: string
    price: number
    combination: {
      id: string
      attributeValues: string
    }
  }[]
}

interface Tax {
  id: string
  name: string
  amount: number
  type: string
}

interface Store {
  id: string
  name: string
}

interface InvoiceItem {
  id: string
  productId: string
  productName: string
  variantId?: string
  variantName?: string
  description?: string
  quantity: number
  unitPrice: number
  taxRate: number
  taxAmount: number
  discountAmount: number
  total: number
  selectedTaxes?: Tax[]  // Multiple taxes per item
}

interface InvoiceFormData {
  customerId?: string
  orderId?: string
  storeId?: string
  invoiceDate: Date
  dueDate?: Date
  billTo?: string
  billToEmail?: string
  billToPhone?: string
  billToAddress?: string
  billToCity?: string
  billToState?: string
  billToPostalCode?: string
  billToCountry?: string
  shipTo?: string
  shipToAddress?: string
  shipToCity?: string
  shipToState?: string
  shipToPostalCode?: string
  shipToCountry?: string
  items: InvoiceItem[]
  notes?: string
  terms?: string
  status: string
}

interface InvoiceFormProps {
  tenantId: string
  initialData?: Partial<InvoiceFormData>
  onSubmit: (data: InvoiceFormData) => Promise<void>
  onCancel: () => void
}

export function InvoiceForm({ tenantId, initialData, onSubmit, onCancel }: InvoiceFormProps) {
  const [loading, setLoading] = useState(false)
  const [loadingStores, setLoadingStores] = useState(true)
  const [customers, setCustomers] = useState<Customer[]>([])
  const [stores, setStores] = useState<Store[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [availableTaxes, setAvailableTaxes] = useState<Tax[]>([])
  const [searchProduct, setSearchProduct] = useState("")
  const [taxDropdownOpen, setTaxDropdownOpen] = useState<{ [key: number]: boolean }>({})
  const selectedStoreId = useSelectedStore()

  const [formData, setFormData] = useState<InvoiceFormData>(() => ({
    invoiceDate: initialData?.invoiceDate || new Date(),
    status: initialData?.status || "DRAFT",
    items: (initialData?.items || []).map(item => ({
      ...item,
      selectedTaxes: item.selectedTaxes || []  // Initialize selectedTaxes
    })),
    storeId: initialData?.storeId || selectedStoreId || "",
    customerId: initialData?.customerId || "",
    billTo: initialData?.billTo || "",
    billToEmail: initialData?.billToEmail || "",
    billToPhone: initialData?.billToPhone || "",
    billToAddress: initialData?.billToAddress || "",
    billToCity: initialData?.billToCity || "",
    billToState: initialData?.billToState || "",
    billToPostalCode: initialData?.billToPostalCode || "",
    billToCountry: initialData?.billToCountry || "",
    notes: initialData?.notes || "",
    terms: initialData?.terms || "",
    dueDate: initialData?.dueDate,
  }))

  // Update storeId when selected store changes (only if it's empty)
  useEffect(() => {
    setFormData(prev => {
      // Only update if current storeId is empty and we have a selectedStoreId
      if ((!prev.storeId || prev.storeId === "") && selectedStoreId) {
        return { ...prev, storeId: selectedStoreId }
      }
      return prev
    })
  }, [selectedStoreId])

  // Fetch customers
  useEffect(() => {
    const fetchCustomers = async () => {
      try {
        const response = await fetch(`/api/tenant/customers?tenantId=${tenantId}&limit=1000`)
        if (response.ok) {
          const data = await response.json()
          setCustomers(data.customers || [])
        }
      } catch (error) {
        console.error("Error fetching customers:", error)
      }
    }
    fetchCustomers()
  }, [tenantId])

  // Fetch stores
  useEffect(() => {
    const fetchStores = async () => {
      console.log("Starting store fetch with tenantId:", tenantId)
      setLoadingStores(true)
      try {
        const url = `/api/tenant/stores?tenantId=${tenantId}&limit=1000`
        console.log("Fetching from URL:", url)
        
        const response = await fetch(url)
        console.log("Response status:", response.status, response.statusText)
        
        if (response.ok) {
          const data = await response.json()
          console.log("Full API response:", data)
          
          const fetchedStores = data.stores || []
          console.log("fetchedStores array:", fetchedStores)
          console.log("fetchedStores length:", fetchedStores.length)
          
          setStores(fetchedStores)
          
          // Auto-select store if only one exists and no store is selected
          if (fetchedStores.length === 1) {
            console.log("Auto-selecting single store:", fetchedStores[0])
            setFormData(prev => {
              if (!prev.storeId || prev.storeId === "") {
                return { ...prev, storeId: fetchedStores[0].id }
              }
              return prev
            })
          }
        } else {
          const errorText = await response.text()
          console.error("Failed to fetch stores:", response.status, response.statusText, errorText)
          toast.error("Failed to load stores")
        }
      } catch (error) {
        console.error("Error fetching stores:", error)
        toast.error("Error loading stores")
      } finally {
        setLoadingStores(false)
        console.log("Store fetch completed")
      }
    }
    
    if (tenantId) {
      fetchStores()
    } else {
      console.error("No tenantId provided!")
    }
  }, [tenantId])

  // Fetch products
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        // Fetch products with tax relationships
        const response = await fetch(`/api/tenant/products?tenantId=${tenantId}&limit=1000`)
        if (response.ok) {
          const data = await response.json()
          setProducts(data.products || [])
        }
      } catch (error) {
        console.error("Error fetching products:", error)
      }
    }
    fetchProducts()
  }, [tenantId])

  // Fetch taxes when store is selected
  useEffect(() => {
    const fetchTaxes = async () => {
      if (!formData.storeId || !tenantId) {
        setAvailableTaxes([])
        return
      }

      try {
        const response = await fetch(
          `/api/tenant/taxes?tenantId=${tenantId}&storeId=${formData.storeId}&limit=1000&isActive=true`
        )
        if (response.ok) {
          const data = await response.json()
          setAvailableTaxes(data.taxes || [])
        }
      } catch (error) {
        console.error("Error fetching taxes:", error)
        setAvailableTaxes([])
      }
    }
    fetchTaxes()
  }, [tenantId, formData.storeId])

  // Auto-fill customer billing info when customer is selected
  const handleCustomerChange = (customerId: string) => {
    // If empty string, clear customer data
    if (!customerId || customerId === "") {
      setFormData(prev => ({
        ...prev,
        customerId: "",
      }))
      return
    }

    const customer = customers.find(c => c.id === customerId)
    if (customer) {
      setFormData(prev => ({
        ...prev,
        customerId,
        billTo: `${customer.firstName} ${customer.lastName}`,
        billToEmail: customer.email || "",
        billToPhone: customer.phone || "",
        billToAddress: customer.address || "",
        billToCity: customer.city || "",
        billToState: customer.state || "",
        billToPostalCode: customer.postalCode || "",
        billToCountry: customer.country || "",
      }))
    }
  }

  // Add item
  const addItem = () => {
    const newItem: InvoiceItem = {
      id: `temp-${Date.now()}`,
      productId: "",
      productName: "",
      description: "",
      quantity: 1,
      unitPrice: 0,
      taxRate: 0,
      taxAmount: 0,
      discountAmount: 0,
      total: 0,
      selectedTaxes: [],  // Initialize with empty taxes
    }
    setFormData(prev => ({
      ...prev,
      items: [...prev.items, newItem],
    }))
  }

  // Update item
  const updateItem = (index: number, field: keyof InvoiceItem, value: any) => {
    setFormData(prev => {
      const items = [...prev.items]
      items[index] = { ...items[index], [field]: value }

      // Auto-fill product info when product is selected
      if (field === "productId" && value) {
        const product = products.find(p => p.id === value)
        if (product) {
          items[index].productName = product.name
          items[index].unitPrice = parseFloat(product.price.toString())
          
          // Auto-apply taxes from product
          if (product.productTaxes && product.productTaxes.length > 0) {
            items[index].selectedTaxes = product.productTaxes.map(pt => pt.tax)
          } else {
            items[index].selectedTaxes = []
          }
        }
      }

      // Recalculate totals
      const qty = parseFloat(items[index].quantity.toString()) || 0
      const price = parseFloat(items[index].unitPrice.toString()) || 0
      const discount = parseFloat(items[index].discountAmount.toString()) || 0

      const subtotal = qty * price
      
      // Calculate tax from all selected taxes
      const selectedTaxes = items[index].selectedTaxes || []
      
      // Separate INCLUDE and EXCLUDE taxes
      const excludeTaxes = selectedTaxes.filter(tax => tax.type === 'EXCLUDE')
      const includeTaxes = selectedTaxes.filter(tax => tax.type === 'INCLUDE')
      
      // EXCLUDE taxes: added on top of price
      const excludeTaxRate = excludeTaxes.reduce((sum, tax) => sum + parseFloat(tax.amount.toString()), 0)
      const excludeTaxAmount = (subtotal - discount) * (excludeTaxRate / 100)
      
      // INCLUDE taxes: already in price, calculated for reporting only
      const includeTaxRate = includeTaxes.reduce((sum, tax) => sum + parseFloat(tax.amount.toString()), 0)
      const includeTaxAmount = (subtotal - discount) * (includeTaxRate / 100)
      
      // Total tax for reporting (both types)
      const totalTaxRate = excludeTaxRate + includeTaxRate
      const totalTaxAmount = excludeTaxAmount + includeTaxAmount
      
      items[index].taxRate = totalTaxRate  // Keep for backward compatibility
      items[index].taxAmount = totalTaxAmount  // Total tax (for reporting)
      items[index].total = subtotal + excludeTaxAmount - discount  // Only EXCLUDE taxes increase total

      return { ...prev, items }
    })
  }

  // Remove item
  const removeItem = (index: number) => {
    setFormData(prev => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index),
    }))
  }

  // Add tax to item
  const addTaxToItem = (itemIndex: number, tax: Tax) => {
    setFormData(prev => {
      const items = [...prev.items]
      const currentTaxes = items[itemIndex].selectedTaxes || []
      
      // Check if tax already exists
      if (currentTaxes.find(t => t.id === tax.id)) {
        return prev
      }
      
      items[itemIndex].selectedTaxes = [...currentTaxes, tax]
      
      // Recalculate totals
      const qty = parseFloat(items[itemIndex].quantity.toString()) || 0
      const price = parseFloat(items[itemIndex].unitPrice.toString()) || 0
      const discount = parseFloat(items[itemIndex].discountAmount.toString()) || 0
      const subtotal = qty * price
      
      // Separate INCLUDE and EXCLUDE taxes
      const excludeTaxes = items[itemIndex].selectedTaxes!.filter(t => t.type === 'EXCLUDE')
      const includeTaxes = items[itemIndex].selectedTaxes!.filter(t => t.type === 'INCLUDE')
      
      // EXCLUDE taxes: added on top of price
      const excludeTaxRate = excludeTaxes.reduce((sum, t) => sum + parseFloat(t.amount.toString()), 0)
      const excludeTaxAmount = (subtotal - discount) * (excludeTaxRate / 100)
      
      // INCLUDE taxes: already in price, calculated for reporting only
      const includeTaxRate = includeTaxes.reduce((sum, t) => sum + parseFloat(t.amount.toString()), 0)
      const includeTaxAmount = (subtotal - discount) * (includeTaxRate / 100)
      
      // Total tax for reporting (both types)
      const totalTaxRate = excludeTaxRate + includeTaxRate
      const totalTaxAmount = excludeTaxAmount + includeTaxAmount
      
      items[itemIndex].taxRate = totalTaxRate
      items[itemIndex].taxAmount = totalTaxAmount
      items[itemIndex].total = subtotal + excludeTaxAmount - discount  // Only EXCLUDE taxes increase total
      
      return { ...prev, items }
    })
  }

  // Remove tax from item
  const removeTaxFromItem = (itemIndex: number, taxId: string) => {
    setFormData(prev => {
      const items = [...prev.items]
      items[itemIndex].selectedTaxes = (items[itemIndex].selectedTaxes || []).filter(
        t => t.id !== taxId
      )
      
      // Recalculate totals
      const qty = parseFloat(items[itemIndex].quantity.toString()) || 0
      const price = parseFloat(items[itemIndex].unitPrice.toString()) || 0
      const discount = parseFloat(items[itemIndex].discountAmount.toString()) || 0
      const subtotal = qty * price
      
      // Separate INCLUDE and EXCLUDE taxes
      const excludeTaxes = items[itemIndex].selectedTaxes!.filter(t => t.type === 'EXCLUDE')
      const includeTaxes = items[itemIndex].selectedTaxes!.filter(t => t.type === 'INCLUDE')
      
      // EXCLUDE taxes: added on top of price
      const excludeTaxRate = excludeTaxes.reduce((sum, t) => sum + parseFloat(t.amount.toString()), 0)
      const excludeTaxAmount = (subtotal - discount) * (excludeTaxRate / 100)
      
      // INCLUDE taxes: already in price, calculated for reporting only
      const includeTaxRate = includeTaxes.reduce((sum, t) => sum + parseFloat(t.amount.toString()), 0)
      const includeTaxAmount = (subtotal - discount) * (includeTaxRate / 100)
      
      // Total tax for reporting (both types)
      const totalTaxRate = excludeTaxRate + includeTaxRate
      const totalTaxAmount = excludeTaxAmount + includeTaxAmount
      
      items[itemIndex].taxRate = totalTaxRate
      items[itemIndex].taxAmount = totalTaxAmount
      items[itemIndex].total = subtotal + excludeTaxAmount - discount  // Only EXCLUDE taxes increase total
      
      return { ...prev, items }
    })
  }

  // Calculate totals
  const calculateTotals = () => {
    // Sum item totals (which already have correct EXCLUDE tax calculations)
    const total = formData.items.reduce((sum, item) => {
      return sum + (parseFloat(item.total.toString()) || 0)
    }, 0)

    // Calculate subtotal from items
    const subtotal = formData.items.reduce((sum, item) => {
      const qty = parseFloat(item.quantity.toString()) || 0
      const price = parseFloat(item.unitPrice.toString()) || 0
      return sum + (qty * price)
    }, 0)

    // Total tax for reporting (includes both INCLUDE and EXCLUDE)
    const totalTax = formData.items.reduce((sum, item) => {
      return sum + (parseFloat(item.taxAmount.toString()) || 0)
    }, 0)

    // Calculate EXCLUDE tax only (for display)
    const excludeTaxOnly = formData.items.reduce((sum, item) => {
      const selectedTaxes = item.selectedTaxes || []
      const excludeTaxes = selectedTaxes.filter(tax => tax.type === 'EXCLUDE')
      const qty = parseFloat(item.quantity.toString()) || 0
      const price = parseFloat(item.unitPrice.toString()) || 0
      const discount = parseFloat(item.discountAmount.toString()) || 0
      const itemSubtotal = qty * price
      const taxableAmount = itemSubtotal - discount
      const excludeTaxRate = excludeTaxes.reduce((s, tax) => s + parseFloat(tax.amount.toString()), 0)
      return sum + (taxableAmount * (excludeTaxRate / 100))
    }, 0)

    const totalDiscount = formData.items.reduce((sum, item) => {
      return sum + (parseFloat(item.discountAmount.toString()) || 0)
    }, 0)

    return { subtotal, totalTax, excludeTaxOnly, totalDiscount, total }
  }

  const totals = calculateTotals()

  // Handle submit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (formData.items.length === 0) {
      toast.error("Please add at least one item")
      return
    }

    if (!formData.billTo && !formData.customerId) {
      toast.error("Please select a customer or enter billing information")
      return
    }

    if (!formData.storeId || formData.storeId === "") {
      toast.error("Store is required. Please select a store first.")
      return
    }

    setLoading(true)
    try {
      // Calculate totals and include them in the submission
      const calculatedTotals = calculateTotals()
      
      // Convert empty strings to undefined for optional fields
      const cleanedFormData = {
        ...formData,
        customerId: formData.customerId || undefined,
        orderId: formData.orderId || undefined,
        storeId: formData.storeId || undefined,
        billTo: formData.billTo || undefined,
        billToEmail: formData.billToEmail || undefined,
        billToPhone: formData.billToPhone || undefined,
        billToAddress: formData.billToAddress || undefined,
        billToCity: formData.billToCity || undefined,
        billToState: formData.billToState || undefined,
        billToPostalCode: formData.billToPostalCode || undefined,
        billToCountry: formData.billToCountry || undefined,
        notes: formData.notes || undefined,
        terms: formData.terms || undefined,
      }
      
      const invoiceDataWithTotals: any = {
        ...cleanedFormData,
        invoiceDate: formData.invoiceDate.toISOString(),
        dueDate: formData.dueDate?.toISOString(),
        subtotal: calculatedTotals.subtotal,
        taxAmount: calculatedTotals.totalTax,
        discountAmount: calculatedTotals.totalDiscount,
        total: calculatedTotals.total,
        amountDue: calculatedTotals.total, // Initially, amount due = total
      }
      
      await onSubmit(invoiceDataWithTotals)
    } catch (error) {
      console.error("Error submitting invoice:", error)
      toast.error("Failed to save invoice")
    } finally {
      setLoading(false)
    }
  }

  const filteredProducts = products.filter(p => 
    searchProduct === "" || 
    p.name.toLowerCase().includes(searchProduct.toLowerCase()) ||
    p.sku?.toLowerCase().includes(searchProduct.toLowerCase())
  )

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Debug info - remove in production */}
      <div className="p-4 bg-gray-100 rounded text-xs space-y-1">
        <div>TenantId: {tenantId || "NOT PROVIDED"}</div>
        <div>Loading Stores: {loadingStores ? "Yes" : "No"}</div>
        <div>Stores Count: {stores.length}</div>
        <div>Stores Data: {JSON.stringify(stores)}</div>
        <div>Selected Store ID: {formData.storeId || "NONE"}</div>
        <div>selectedStoreId from hook: {selectedStoreId || "NONE"}</div>
      </div>
      
      {/* Store & Customer */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="store">Store *</Label>
          <Select
            value={formData.storeId || ""}
            onValueChange={(value) => {
              setFormData(prev => ({ ...prev, storeId: value }))
            }}
            disabled={loadingStores}
          >
            <SelectTrigger>
              <SelectValue placeholder={loadingStores ? "Loading stores..." : "Select store"} />
            </SelectTrigger>
            <SelectContent>
              {loadingStores ? (
                <div className="p-2 text-sm text-muted-foreground">Loading stores...</div>
              ) : stores.length === 0 ? (
                <div className="p-2 text-sm text-muted-foreground">No stores available</div>
              ) : (
                stores.map((store) => (
                  <SelectItem key={store.id} value={store.id}>
                    {store.name}
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
          {(!formData.storeId || formData.storeId === "") && !loadingStores && (
            <p className="text-sm text-red-500">Store is required</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="customer">Customer</Label>
          <Select
            value={formData.customerId || ""}
            onValueChange={(value) => {
              handleCustomerChange(value)
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select customer (optional)" />
            </SelectTrigger>
            <SelectContent>
              {customers.length === 0 ? (
                <div className="p-2 text-sm text-muted-foreground">No customers available</div>
              ) : (
                customers.map((customer) => (
                  <SelectItem key={customer.id} value={customer.id}>
                    {customer.firstName} {customer.lastName}
                    {customer.email && ` (${customer.email})`}
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Dates */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Invoice Date</Label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(
                  "w-full justify-start text-left font-normal",
                  !formData.invoiceDate && "text-muted-foreground"
                )}
              >
                <IconCalendar className="mr-2 h-4 w-4" />
                {formData.invoiceDate ? format(formData.invoiceDate, "PPP") : "Pick a date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0">
              <Calendar
                mode="single"
                selected={formData.invoiceDate}
                onSelect={(date: Date | undefined) => date && setFormData(prev => ({ ...prev, invoiceDate: date }))}
                initialFocus
              />
            </PopoverContent>
          </Popover>
        </div>

        <div className="space-y-2">
          <Label>Due Date</Label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(
                  "w-full justify-start text-left font-normal",
                  !formData.dueDate && "text-muted-foreground"
                )}
              >
                <IconCalendar className="mr-2 h-4 w-4" />
                {formData.dueDate ? format(formData.dueDate, "PPP") : "Pick a date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0">
              <Calendar
                mode="single"
                selected={formData.dueDate}
                onSelect={(date: Date | undefined) => setFormData(prev => ({ ...prev, dueDate: date || undefined }))}
                initialFocus
              />
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {/* Billing Information */}
      <div className="space-y-4 border rounded-lg p-4">
        <h3 className="font-semibold">Billing Information</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="billTo">Bill To (Name)</Label>
            <Input
              id="billTo"
              value={formData.billTo || ""}
              onChange={(e) => setFormData(prev => ({ ...prev, billTo: e.target.value }))}
              placeholder="Customer name"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="billToEmail">Email</Label>
            <Input
              id="billToEmail"
              type="email"
              value={formData.billToEmail || ""}
              onChange={(e) => setFormData(prev => ({ ...prev, billToEmail: e.target.value }))}
              placeholder="customer@example.com"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="billToPhone">Phone</Label>
            <Input
              id="billToPhone"
              value={formData.billToPhone || ""}
              onChange={(e) => setFormData(prev => ({ ...prev, billToPhone: e.target.value }))}
              placeholder="Phone number"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="billToAddress">Address</Label>
            <Input
              id="billToAddress"
              value={formData.billToAddress || ""}
              onChange={(e) => setFormData(prev => ({ ...prev, billToAddress: e.target.value }))}
              placeholder="Street address"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="billToCity">City</Label>
            <Input
              id="billToCity"
              value={formData.billToCity || ""}
              onChange={(e) => setFormData(prev => ({ ...prev, billToCity: e.target.value }))}
              placeholder="City"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="billToState">State</Label>
            <Input
              id="billToState"
              value={formData.billToState || ""}
              onChange={(e) => setFormData(prev => ({ ...prev, billToState: e.target.value }))}
              placeholder="State"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="billToPostalCode">Postal Code</Label>
            <Input
              id="billToPostalCode"
              value={formData.billToPostalCode || ""}
              onChange={(e) => setFormData(prev => ({ ...prev, billToPostalCode: e.target.value }))}
              placeholder="Postal code"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="billToCountry">Country</Label>
            <Input
              id="billToCountry"
              value={formData.billToCountry || ""}
              onChange={(e) => setFormData(prev => ({ ...prev, billToCountry: e.target.value }))}
              placeholder="Country"
            />
          </div>
        </div>
      </div>

      {/* Invoice Items */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Invoice Items</h3>
          <Button type="button" onClick={addItem} size="sm">
            <IconPlus className="h-4 w-4 mr-2" />
            Add Item
          </Button>
        </div>

        <div className="rounded-md border overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[250px]">Product</TableHead>
                <TableHead className="w-[200px]">Description</TableHead>
                <TableHead className="w-[100px]">Qty</TableHead>
                <TableHead className="w-[120px]">Unit Price</TableHead>
                <TableHead className="w-[200px]">Taxes</TableHead>
                <TableHead className="w-[120px]">Discount</TableHead>
                <TableHead className="w-[120px]">Total</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {formData.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                    No items added. Click "Add Item" to get started.
                  </TableCell>
                </TableRow>
              ) : (
                formData.items.map((item, index) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <Select
                        value={item.productId || "none"}
                        onValueChange={(value) => value !== "none" && updateItem(index, "productId", value)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select product" />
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
                              />
                            </div>
                          </div>
                          <SelectItem value="none">Select product</SelectItem>
                          {filteredProducts.map((product) => (
                            <SelectItem key={product.id} value={product.id}>
                              {product.name} {product.sku && `(${product.sku})`}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <Input
                        value={item.description || ""}
                        onChange={(e) => updateItem(index, "description", e.target.value)}
                        placeholder="Description"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(e) => updateItem(index, "quantity", parseFloat(e.target.value) || 1)}
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        value={item.unitPrice}
                        onChange={(e) => updateItem(index, "unitPrice", parseFloat(e.target.value) || 0)}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="space-y-2">
                        {/* Selected taxes display */}
                        {item.selectedTaxes && item.selectedTaxes.length > 0 && (
                          <div className="flex flex-wrap gap-1 mb-2">
                            {item.selectedTaxes.map((tax) => (
                              <Badge
                                key={tax.id}
                                variant={tax.type === 'INCLUDE' ? 'default' : 'secondary'}
                                className="cursor-pointer hover:bg-red-100 text-xs"
                                onClick={() => removeTaxFromItem(index, tax.id)}
                                title={tax.type === 'INCLUDE' ? 'Tax included in price' : 'Tax added to price'}
                              >
                                {tax.name} ({tax.amount}% {tax.type === 'INCLUDE' ? '📦' : '➕'})
                                <IconX className="ml-1 h-3 w-3" />
                              </Badge>
                            ))}
                          </div>
                        )}

                        {/* Tax selection dropdown */}
                        <div className="relative">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setTaxDropdownOpen(prev => ({ ...prev, [index]: !prev[index] }))}
                            className="w-full justify-between text-xs"
                          >
                            Add Tax
                            <IconChevronDown className="h-3 w-3" />
                          </Button>
                          
                          {taxDropdownOpen[index] && (
                            <div className="absolute z-10 w-full mt-1 bg-white border rounded-md shadow-lg max-h-48 overflow-y-auto">
                              {availableTaxes
                                .filter(tax => !item.selectedTaxes?.find(st => st.id === tax.id))
                                .map((tax) => (
                                  <div
                                    key={tax.id}
                                    className="px-3 py-2 cursor-pointer hover:bg-gray-100 text-xs"
                                    onClick={() => {
                                      addTaxToItem(index, tax)
                                      setTaxDropdownOpen(prev => ({ ...prev, [index]: false }))
                                    }}
                                  >
                                    <div className="font-medium">{tax.name}</div>
                                    <div className="text-xs text-gray-500">
                                      {tax.amount}% {tax.type}
                                    </div>
                                  </div>
                                ))}
                              {availableTaxes.filter(tax => !item.selectedTaxes?.find(st => st.id === tax.id)).length === 0 && (
                                <div className="px-3 py-2 text-xs text-gray-500">No taxes available</div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        value={item.discountAmount}
                        onChange={(e) => updateItem(index, "discountAmount", parseFloat(e.target.value) || 0)}
                      />
                    </TableCell>
                    <TableCell className="font-medium">
                      ${(Number(item.total) || 0).toFixed(2)}
                    </TableCell>
                    <TableCell>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeItem(index)}
                      >
                        <IconTrash className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Totals */}
        {formData.items.length > 0 && (
          <div className="flex justify-end">
            <div className="w-full md:w-1/3 space-y-2">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal:</span>
                <span className="font-medium">${totals.subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Tax (EXCLUDE ➕):</span>
                <span className="font-medium">${totals.excludeTaxOnly.toFixed(2)}</span>
              </div>
              {totals.totalTax !== totals.excludeTaxOnly && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Tax (INCLUDE 📦):</span>
                  <span className="text-muted-foreground">${(totals.totalTax - totals.excludeTaxOnly).toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">Discount:</span>
                <span className="font-medium text-red-600">-${totals.totalDiscount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-lg font-bold border-t pt-2">
                <span>Total:</span>
                <span>${totals.total.toFixed(2)}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Notes & Terms */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="notes">Notes</Label>
          <Textarea
            id="notes"
            value={formData.notes || ""}
            onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
            placeholder="Additional notes for the customer"
            rows={4}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="terms">Terms & Conditions</Label>
          <Textarea
            id="terms"
            value={formData.terms || ""}
            onChange={(e) => setFormData(prev => ({ ...prev, terms: e.target.value }))}
            placeholder="Payment terms and conditions"
            rows={4}
          />
        </div>
      </div>

      {/* Status */}
      <div className="space-y-2">
        <Label htmlFor="status">Status</Label>
        <Select
          value={formData.status}
          onValueChange={(value) => setFormData(prev => ({ ...prev, status: value }))}
        >
          <SelectTrigger className="w-[200px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="DRAFT">Draft</SelectItem>
            <SelectItem value="SENT">Sent</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Actions */}
      <div className="flex justify-end gap-4">
        <Button type="button" variant="outline" onClick={onCancel} disabled={loading}>
          Cancel
        </Button>
        <Button type="submit" disabled={loading}>
          {loading ? "Saving..." : "Save Invoice"}
        </Button>
      </div>
    </form>
  )
}
