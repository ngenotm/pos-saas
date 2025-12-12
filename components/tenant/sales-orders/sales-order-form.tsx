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
}

interface Product {
  id: string
  name: string
  sku?: string
  price: number
  variantCombinations?: VariantCombination[]
}

interface VariantCombination {
  id: string
  sku: string
  price: number
  stock: number
  options: {
    option: {
      value: string
      template: {
        name: string
      }
    }
  }[]
}

interface Tax {
  id: string
  name: string
  rate: number
  taxType: string
}

interface SOItem {
  productId?: string
  variantCombinationId?: string
  description: string
  quantity: number
  unitPrice: number
  selectedTaxes: Tax[]
}

interface SOFormData {
  customerId: string
  storeId: string
  soNumber?: string
  orderDate: Date
  expectedDeliveryDate?: Date
  reference?: string
  status: string
  notes?: string
  items: SOItem[]
}

interface SOFormProps {
  salesOrder?: any
  onSubmit: (data: any) => Promise<void>
  onCancel: () => void
  tenantId: string
}

export function SalesOrderForm({
  salesOrder,
  onSubmit,
  onCancel,
  tenantId,
}: SOFormProps) {
  const [loading, setLoading] = useState(false)
  const [customers, setCustomers] = useState<Customer[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [availableTaxes, setAvailableTaxes] = useState<Tax[]>([])
  const [searchProduct, setSearchProduct] = useState("")
  const [taxDropdownOpen, setTaxDropdownOpen] = useState<{ [key: number]: boolean }>({})
  const selectedStoreId = useSelectedStore()

  const [formData, setFormData] = useState<SOFormData>(() => ({
    customerId: salesOrder?.customerId || "",
    storeId: salesOrder?.storeId || selectedStoreId || "",
    soNumber: salesOrder?.soNumber || "",
    orderDate: salesOrder?.orderDate ? new Date(salesOrder.orderDate) : new Date(),
    expectedDeliveryDate: salesOrder?.expectedDeliveryDate
      ? new Date(salesOrder.expectedDeliveryDate)
      : undefined,
    reference: salesOrder?.reference || "",
    status: salesOrder?.status || "DRAFT",
    notes: salesOrder?.notes || "",
    items:
      salesOrder?.items?.map((item: any) => ({
        productId: item.productId,
        variantCombinationId: item.variantCombinationId || undefined,
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        selectedTaxes:
          item.taxes?.map((t: any) => ({
            id: t.taxId,
            name: t.taxName,
            rate: t.taxRate,
            taxType: t.taxType || "EXCLUDE",
          })) || [],
      })) || [],
  }))

  // Update storeId when selected store changes
  useEffect(() => {
    if (selectedStoreId && !formData.storeId) {
      setFormData((prev) => ({ ...prev, storeId: selectedStoreId }))
    }
  }, [selectedStoreId])

  // Fetch customers
  useEffect(() => {
    const fetchCustomers = async () => {
      try {
        const response = await fetch(
          `/api/tenant/customers?tenantId=${tenantId}&limit=1000&isActive=true`
        )
        const data = await response.json()
        if (response.ok) {
          setCustomers(data.customers || [])
        }
      } catch (error) {
        console.error("Error fetching customers:", error)
      }
    }
    fetchCustomers()
  }, [tenantId])

  // Fetch products
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const response = await fetch(`/api/tenant/products?tenantId=${tenantId}&limit=1000&includeVariants=true`)
        const data = await response.json()
        if (response.ok) {
          setProducts(data.products || [])
        }
      } catch (error) {
        console.error("Error fetching products:", error)
      }
    }
    fetchProducts()
  }, [tenantId])

  // Fetch taxes
  useEffect(() => {
    const fetchTaxes = async () => {
      try {
        const response = await fetch(`/api/tenant/taxes?tenantId=${tenantId}`)
        const data = await response.json()
        if (response.ok) {
          setAvailableTaxes(data.taxes || [])
        }
      } catch (error) {
        console.error("Error fetching taxes:", error)
      }
    }
    fetchTaxes()
  }, [tenantId])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // Validation
    if (!formData.customerId) {
      toast.error("Please select a customer")
      return
    }

    if (!formData.storeId) {
      toast.error("Please select a store")
      return
    }

    if (formData.items.length === 0) {
      toast.error("Please add at least one item")
      return
    }

    // Calculate totals for each item
    const itemsWithTotals = formData.items.map((item) => {
      const quantity = parseFloat(item.quantity.toString()) || 0
      const unitPrice = parseFloat(item.unitPrice.toString()) || 0
      const subtotal = quantity * unitPrice

      // Calculate tax for this item
      let taxAmount = 0
      const taxDetails = item.selectedTaxes.map((tax) => {
        const taxAmt = subtotal * (tax.rate / 100)
        taxAmount += taxAmt
        return {
          taxId: tax.id,
          taxName: tax.name,
          taxRate: tax.rate,
          taxType: tax.taxType,
          taxAmount: taxAmt,
        }
      })

      return {
        productId: item.productId || null,
        variantCombinationId: item.variantCombinationId || null,
        description: item.description,
        quantity,
        unitPrice,
        subtotal,
        taxAmount,
        total: subtotal + taxAmount,
        taxes: taxDetails,
      }
    })

    // Calculate SO totals
    const soSubtotal = itemsWithTotals.reduce((sum, item) => sum + item.subtotal, 0)
    const soTaxAmount = itemsWithTotals.reduce((sum, item) => sum + item.taxAmount, 0)
    const soTotal = soSubtotal + soTaxAmount

    // Prepare submission data
    const submissionData = {
      customerId: formData.customerId,
      storeId: formData.storeId,
      soNumber: formData.soNumber || undefined,
      orderDate: formData.orderDate,
      expectedDeliveryDate: formData.expectedDeliveryDate || null,
      reference: formData.reference || null,
      subtotal: soSubtotal,
      taxAmount: soTaxAmount,
      total: soTotal,
      status: formData.status,
      notes: formData.notes || null,
      items: itemsWithTotals,
    }

    setLoading(true)
    try {
      await onSubmit(submissionData)
    } finally {
      setLoading(false)
    }
  }

  const addItem = () => {
    setFormData((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          productId: "",
          description: "",
          quantity: 1,
          unitPrice: 0,
          selectedTaxes: [],
        },
      ],
    }))
  }

  const removeItem = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index),
    }))
  }

  const updateItem = (index: number, field: string, value: any) => {
    setFormData((prev) => ({
      ...prev,
      items: prev.items.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    }))
  }

  const addTaxToItem = (itemIndex: number, taxId: string) => {
    const tax = availableTaxes.find((t) => t.id === taxId)
    if (!tax) return

    setFormData((prev) => ({
      ...prev,
      items: prev.items.map((item, i) => {
        if (i !== itemIndex) return item

        // Check if tax already exists
        if (item.selectedTaxes.some((t) => t.id === taxId)) return item

        return {
          ...item,
          selectedTaxes: [...item.selectedTaxes, tax],
        }
      }),
    }))

    // Close the dropdown
    setTaxDropdownOpen((prev) => ({ ...prev, [itemIndex]: false }))
  }

  const removeTaxFromItem = (itemIndex: number, taxId: string) => {
    setFormData((prev) => ({
      ...prev,
      items: prev.items.map((item, i) => {
        if (i !== itemIndex) return item

        return {
          ...item,
          selectedTaxes: item.selectedTaxes.filter((t) => t.id !== taxId),
        }
      }),
    }))
  }

  const calculateItemSubtotal = (item: SOItem) => {
    return item.quantity * item.unitPrice
  }

  const calculateItemTax = (item: SOItem) => {
    const subtotal = calculateItemSubtotal(item)
    return item.selectedTaxes.reduce((total, tax) => {
      return total + subtotal * (tax.rate / 100)
    }, 0)
  }

  const calculateItemTotal = (item: SOItem) => {
    return calculateItemSubtotal(item) + calculateItemTax(item)
  }

  const calculateSOSubtotal = () => {
    return formData.items.reduce((total, item) => total + calculateItemSubtotal(item), 0)
  }

  const calculateSOTax = () => {
    return formData.items.reduce((total, item) => total + calculateItemTax(item), 0)
  }

  const calculateSOTotal = () => {
    return calculateSOSubtotal() + calculateSOTax()
  }

  // Format variant display name from options
  const formatVariantName = (variant: VariantCombination) => {
    if (!variant.options || variant.options.length === 0) {
      return variant.sku
    }
    return variant.options
      .map((opt) => `${opt.option.template.name}: ${opt.option.value}`)
      .join(", ")
  }

  // Get selected product for an item
  const getSelectedProduct = (item: SOItem) => {
    if (!item.productId) return null
    return products.find((p) => p.id === item.productId)
  }

  // Get selected variant for an item
  const getSelectedVariant = (item: SOItem) => {
    if (!item.productId || !item.variantCombinationId) return null
    const product = getSelectedProduct(item)
    if (!product?.variantCombinations) return null
    return product.variantCombinations.find((v) => v.id === item.variantCombinationId)
  }

  const filteredProducts = products.filter(
    (p) =>
      p.name.toLowerCase().includes(searchProduct.toLowerCase()) ||
      (p.sku && p.sku.toLowerCase().includes(searchProduct.toLowerCase()))
  )

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Customer & Status */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="customer">Customer *</Label>
          <Select
            value={formData.customerId}
            onValueChange={(value) => setFormData((prev) => ({ ...prev, customerId: value }))}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select customer" />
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

        <div className="space-y-2">
          <Label htmlFor="status">Status</Label>
          <Select
            value={formData.status}
            onValueChange={(value) => setFormData((prev) => ({ ...prev, status: value }))}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="DRAFT">Draft</SelectItem>
              <SelectItem value="CONFIRMED">Confirmed</SelectItem>
              <SelectItem value="PROCESSING">Processing</SelectItem>
              <SelectItem value="PARTIALLY_DELIVERED">Partially Delivered</SelectItem>
              <SelectItem value="DELIVERED">Delivered</SelectItem>
              <SelectItem value="INVOICED">Invoiced</SelectItem>
              <SelectItem value="CANCELLED">Cancelled</SelectItem>
              <SelectItem value="CLOSED">Closed</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Dates & Reference */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-2">
          <Label>Order Date *</Label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(
                  "w-full justify-start text-left font-normal",
                  !formData.orderDate && "text-muted-foreground"
                )}
              >
                <IconCalendar className="mr-2 h-4 w-4" />
                {formData.orderDate ? format(formData.orderDate, "PPP") : "Pick a date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0">
              <Calendar
                mode="single"
                selected={formData.orderDate}
                onSelect={(date: Date | undefined) =>
                  date && setFormData((prev) => ({ ...prev, orderDate: date }))
                }
                initialFocus
              />
            </PopoverContent>
          </Popover>
        </div>

        <div className="space-y-2">
          <Label>Expected Delivery Date</Label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(
                  "w-full justify-start text-left font-normal",
                  !formData.expectedDeliveryDate && "text-muted-foreground"
                )}
              >
                <IconCalendar className="mr-2 h-4 w-4" />
                {formData.expectedDeliveryDate ? format(formData.expectedDeliveryDate, "PPP") : "Pick a date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0">
              <Calendar
                mode="single"
                selected={formData.expectedDeliveryDate}
                onSelect={(date: Date | undefined) =>
                  setFormData((prev) => ({ ...prev, expectedDeliveryDate: date }))
                }
                initialFocus
              />
            </PopoverContent>
          </Popover>
        </div>

        <div className="space-y-2">
          <Label htmlFor="reference">Reference Number</Label>
          <Input
            id="reference"
            value={formData.reference || ""}
            onChange={(e) => setFormData((prev) => ({ ...prev, reference: e.target.value }))}
            placeholder="Customer PO/reference #"
          />
        </div>
      </div>

      {/* SO Items */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Order Items</h3>
          <Button type="button" onClick={addItem} size="sm">
            <IconPlus className="h-4 w-4 mr-2" />
            Add Item
          </Button>
        </div>

        <div className="rounded-md border overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[300px]">Product / Variant</TableHead>
                <TableHead className="w-[200px]">Description</TableHead>
                <TableHead className="w-[100px]">Qty</TableHead>
                <TableHead className="w-[120px]">Unit Price</TableHead>
                <TableHead className="w-[200px]">Taxes</TableHead>
                <TableHead className="w-[120px]">Subtotal</TableHead>
                <TableHead className="w-[120px]">Tax</TableHead>
                <TableHead className="w-[120px]">Total</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {formData.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                    No items added. Click "Add Item" to get started.
                  </TableCell>
                </TableRow>
              ) : (
                formData.items.map((item, index) => (
                  <TableRow key={index}>
                    <TableCell>
                      <div className="space-y-2">
                        {/* Product Selection */}
                        <Select
                          value={item.productId || "none"}
                          onValueChange={(value) => {
                            if (value !== "none") {
                              const product = products.find((p) => p.id === value)
                              updateItem(index, "productId", value)
                              // Reset variant selection when product changes
                              updateItem(index, "variantCombinationId", undefined)
                              if (product) {
                                // If product has no variants, use base price
                                if (!product.variantCombinations || product.variantCombinations.length === 0) {
                                  updateItem(index, "description", product.name)
                                  updateItem(index, "unitPrice", product.price || 0)
                                } else {
                                  // If product has variants, wait for variant selection
                                  updateItem(index, "description", product.name)
                                  updateItem(index, "unitPrice", 0)
                                }
                              }
                            }
                          }}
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
                                {product.variantCombinations && product.variantCombinations.length > 0 && (
                                  <span className="text-xs text-muted-foreground ml-2">
                                    ({product.variantCombinations.length} variants)
                                  </span>
                                )}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>

                        {/* Variant Selection - Show if product has variants */}
                        {item.productId && getSelectedProduct(item)?.variantCombinations && 
                         getSelectedProduct(item)!.variantCombinations!.length > 0 && (
                          <Select
                            value={item.variantCombinationId || "none"}
                            onValueChange={(value) => {
                              if (value !== "none") {
                                updateItem(index, "variantCombinationId", value)
                                const variant = getSelectedProduct(item)?.variantCombinations?.find(
                                  (v) => v.id === value
                                )
                                if (variant) {
                                  const variantName = formatVariantName(variant)
                                  const productName = getSelectedProduct(item)?.name || ""
                                  updateItem(index, "description", `${productName} - ${variantName}`)
                                  updateItem(index, "unitPrice", variant.price || 0)
                                }
                              }
                            }}
                          >
                            <SelectTrigger className="text-sm">
                              <SelectValue placeholder="Select variant" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">Select variant</SelectItem>
                              {getSelectedProduct(item)?.variantCombinations?.map((variant) => (
                                <SelectItem key={variant.id} value={variant.id}>
                                  <div className="flex items-center justify-between gap-2">
                                    <span>{formatVariantName(variant)}</span>
                                    <span className="text-xs text-muted-foreground">
                                      ${variant.price} • Stock: {variant.stock}
                                    </span>
                                  </div>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Input
                        value={item.description}
                        onChange={(e) => updateItem(index, "description", e.target.value)}
                        placeholder="Description"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min="1"
                        step="0.01"
                        value={item.quantity}
                        onChange={(e) =>
                          updateItem(index, "quantity", parseFloat(e.target.value) || 1)
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        value={item.unitPrice}
                        onChange={(e) =>
                          updateItem(index, "unitPrice", parseFloat(e.target.value) || 0)
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <div className="space-y-2">
                        {/* Selected taxes display */}
                        {item.selectedTaxes.length > 0 && (
                          <div className="flex flex-wrap gap-1 mb-2">
                            {item.selectedTaxes.map((tax) => (
                              <Badge
                                key={tax.id}
                                variant={tax.taxType === "INCLUDE" ? "default" : "secondary"}
                                className="cursor-pointer hover:bg-destructive hover:text-destructive-foreground text-xs"
                                onClick={() => removeTaxFromItem(index, tax.id)}
                              >
                                {tax.name} ({tax.rate}%)
                                <IconTrash className="ml-1 h-3 w-3" />
                              </Badge>
                            ))}
                          </div>
                        )}

                        {/* Tax selector */}
                        <Popover
                          open={taxDropdownOpen[index]}
                          onOpenChange={(open) =>
                            setTaxDropdownOpen((prev) => ({ ...prev, [index]: open }))
                          }
                        >
                          <PopoverTrigger asChild>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="w-full justify-between"
                            >
                              <span className="text-xs">
                                {item.selectedTaxes.length === 0 ? "Add tax" : "Add more"}
                              </span>
                              <IconChevronDown className="h-3 w-3" />
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-56 p-2">
                            <div className="space-y-1">
                              {availableTaxes.map((tax) => (
                                <Button
                                  key={tax.id}
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="w-full justify-start text-xs"
                                  onClick={() => addTaxToItem(index, tax.id)}
                                  disabled={item.selectedTaxes.some((t) => t.id === tax.id)}
                                >
                                  {tax.name} ({tax.rate}%)
                                  {tax.taxType === "INCLUDE" && (
                                    <Badge variant="outline" className="ml-2 text-xs">
                                      Inc
                                    </Badge>
                                  )}
                                </Button>
                              ))}
                              {availableTaxes.length === 0 && (
                                <p className="text-xs text-muted-foreground p-2">
                                  No taxes available
                                </p>
                              )}
                            </div>
                          </PopoverContent>
                        </Popover>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      ${calculateItemSubtotal(item).toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right">
                      ${calculateItemTax(item).toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      ${calculateItemTotal(item).toFixed(2)}
                    </TableCell>
                    <TableCell>
                      {formData.items.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeItem(index)}
                        >
                          <IconTrash className="h-4 w-4" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* SO Totals */}
        <div className="flex justify-end">
          <div className="w-80 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="font-medium">${calculateSOSubtotal().toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Tax</span>
              <span className="font-medium">${calculateSOTax().toFixed(2)}</span>
            </div>
            <div className="border-t pt-2 flex justify-between">
              <span className="font-bold">Total</span>
              <span className="font-bold text-lg">${calculateSOTotal().toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Notes */}
      <div className="space-y-2">
        <Label htmlFor="notes">Notes</Label>
        <Textarea
          id="notes"
          value={formData.notes || ""}
          onChange={(e) => setFormData((prev) => ({ ...prev, notes: e.target.value }))}
          placeholder="Additional notes about this sales order..."
          rows={3}
        />
      </div>

      {/* Form Actions */}
      <div className="flex justify-end gap-2 pt-4 border-t">
        <Button type="button" variant="outline" onClick={onCancel} disabled={loading}>
          Cancel
        </Button>
        <Button type="submit" disabled={loading}>
          {loading
            ? "Saving..."
            : salesOrder
            ? "Update Sales Order"
            : "Create Sales Order"}
        </Button>
      </div>
    </form>
  )
}
