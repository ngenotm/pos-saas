"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { IconX, IconPlus, IconChevronDown } from "@tabler/icons-react"

interface ProductFormProps {
  product?: any
  tenantId: string | null
  onSuccess: () => void
}

interface Category {
  id: string
  name: string
  isActive: boolean
}

interface Tax {
  id: string
  name: string
  amount: number
  type: 'INCLUDE' | 'EXCLUDE'
  isActive: boolean
}

interface ComboItem {
  id?: string
  componentProductId: string
  componentProduct?: any
  groupName: string
  quantity: number
  priceAdjustment: number
  priceAdjustmentType: 'FIXED' | 'PERCENTAGE'
  sortOrder: number
  required: boolean
}

export function ProductForm({ product, tenantId, onSuccess }: ProductFormProps) {
  const [loading, setLoading] = useState(false)
  const [loadingCategories, setLoadingCategories] = useState(true)
  const [loadingTaxes, setLoadingTaxes] = useState(true)
  const [loadingProducts, setLoadingProducts] = useState(false)
  const [categories, setCategories] = useState<Category[]>([])
  const [availableTaxes, setAvailableTaxes] = useState<Tax[]>([])
  const [selectedTaxes, setSelectedTaxes] = useState<Tax[]>([])
  const [taxDropdownOpen, setTaxDropdownOpen] = useState(false)
  const [availableProducts, setAvailableProducts] = useState<any[]>([])
  const [comboItems, setComboItems] = useState<ComboItem[]>([])
  const [showAddComboItem, setShowAddComboItem] = useState(false)
  const [formData, setFormData] = useState({
    sku: product?.sku || "",
    barcode: product?.barcode || "",
    name: product?.name || "",
    description: product?.description || "",
    categoryId: product?.categoryId || "",
    price: product?.price || "",
    cost: product?.cost || "",
    compareAtPrice: product?.compareAtPrice || "",
    stock: product?.stock || 0,
    lowStockThreshold: product?.lowStockThreshold || 10,
    brand: product?.brand || "",
    weight: product?.weight || "",
    weightUnit: product?.weightUnit || "kg",
    taxable: product?.taxable ?? true,
    trackInventory: product?.trackInventory ?? true,
    isActive: product?.isActive ?? true,
    productType: product?.productType || "SIMPLE",
    allowComboCustomization: product?.allowComboCustomization ?? false,
    comboTrackInventory: product?.comboTrackInventory ?? true,
  })

  // Reset form when product changes (create vs edit mode)
  useEffect(() => {
    setFormData({
      sku: product?.sku || "",
      barcode: product?.barcode || "",
      name: product?.name || "",
      description: product?.description || "",
      categoryId: product?.categoryId || "",
      price: product?.price || "",
      cost: product?.cost || "",
      compareAtPrice: product?.compareAtPrice || "",
      stock: product?.stock || 0,
      lowStockThreshold: product?.lowStockThreshold || 10,
      brand: product?.brand || "",
      weight: product?.weight || "",
      weightUnit: product?.weightUnit || "kg",
      taxable: product?.taxable ?? true,
      trackInventory: product?.trackInventory ?? true,
      isActive: product?.isActive ?? true,
      productType: product?.productType || "SIMPLE",
      allowComboCustomization: product?.allowComboCustomization ?? false,
      comboTrackInventory: product?.comboTrackInventory ?? true,
    })

    // Set selected taxes from product relationships
    if (product?.productTaxes) {
      const productTaxes = product.productTaxes.map((pt: any) => pt.tax)
      setSelectedTaxes(productTaxes)
    } else {
      setSelectedTaxes([])
    }
  }, [product])

  // Fetch categories
  useEffect(() => {
    const fetchCategories = async () => {
      if (!tenantId) {
        console.log("Skipping category fetch - no tenantId yet")
        setLoadingCategories(false)
        return
      }
      
      try {
        setLoadingCategories(true)
        console.log("Fetching categories for tenant:", tenantId)
        const response = await fetch(`/api/tenant/categories?limit=1000&isActive=true&tenantId=${tenantId}`)
        console.log("Categories API response status:", response.status)
        
        if (response.ok) {
          const data = await response.json()
          console.log("Categories loaded:", data.categories?.length || 0)
          setCategories(data.categories || [])
        } else {
          const error = await response.json().catch(() => ({ error: 'Unknown error' }))
          console.error("Error fetching categories:", error)
          // Don't show toast error for categories - it's optional
          // Just log it and continue with empty categories
          console.warn("Categories not available, continuing without categories")
          setCategories([])
        }
      } catch (error) {
        console.error("Error fetching categories:", error)
        // Don't show toast error - categories are optional
        console.warn("Failed to fetch categories, continuing without categories")
        setCategories([])
      } finally {
        setLoadingCategories(false)
      }
    }

    fetchCategories()
  }, [tenantId])

  // Fetch taxes
  useEffect(() => {
    const fetchTaxes = async () => {
      if (!tenantId || !formData.categoryId) {
        setLoadingTaxes(false)
        return
      }

      // Get store ID from first available store (you might need to modify this logic)
      try {
        setLoadingTaxes(true)
        const storeResponse = await fetch(`/api/tenant/stores?tenantId=${tenantId}&limit=1`)
        
        if (storeResponse.ok) {
          const storeData = await storeResponse.json()
          const storeId = storeData.stores?.[0]?.id
          
          if (storeId) {
            const taxResponse = await fetch(`/api/tenant/taxes?tenantId=${tenantId}&storeId=${storeId}&limit=1000&isActive=true`)
            
            if (taxResponse.ok) {
              const taxData = await taxResponse.json()
              setAvailableTaxes(taxData.taxes || [])
            }
          }
        }
      } catch (error) {
        console.error("Error fetching taxes:", error)
        setAvailableTaxes([])
      } finally {
        setLoadingTaxes(false)
      }
    }

    fetchTaxes()
  }, [tenantId, formData.categoryId])

  // Fetch available products for combo items
  useEffect(() => {
    const fetchProducts = async () => {
      if (!tenantId || formData.productType !== "COMBO") {
        return
      }

      try {
        setLoadingProducts(true)
        const response = await fetch(`/api/tenant/products?tenantId=${tenantId}&limit=1000`)
        
        if (response.ok) {
          const data = await response.json()
          // Filter out the current product if editing
          const filtered = product 
            ? data.products.filter((p: any) => p.id !== product.id)
            : data.products
          setAvailableProducts(filtered || [])
        }
      } catch (error) {
        console.error("Error fetching products:", error)
        setAvailableProducts([])
      } finally {
        setLoadingProducts(false)
      }
    }

    fetchProducts()
  }, [tenantId, formData.productType, product])

  // Load existing combo items when editing
  useEffect(() => {
    if (product?.comboItems) {
      const items = product.comboItems.map((item: any, index: number) => ({
        id: item.id,
        componentProductId: item.componentProductId,
        componentProduct: item.componentProduct,
        groupName: item.groupName || "",
        quantity: item.quantity || 1,
        priceAdjustment: item.priceAdjustment || 0,
        priceAdjustmentType: item.priceAdjustmentType || "FIXED",
        sortOrder: item.sortOrder ?? index,
        required: item.required ?? true,
      }))
      setComboItems(items)
    } else {
      setComboItems([])
    }
  }, [product])

  // Tax management functions
  const addTax = (tax: Tax) => {
    if (!selectedTaxes.find(t => t.id === tax.id)) {
      setSelectedTaxes([...selectedTaxes, tax])
    }
    setTaxDropdownOpen(false)
  }

  const removeTax = (taxId: string) => {
    setSelectedTaxes(selectedTaxes.filter(t => t.id !== taxId))
  }

  // Combo items management functions
  const addComboItem = (productId: string) => {
    const selectedProduct = availableProducts.find(p => p.id === productId)
    if (!selectedProduct) return

    const newItem: ComboItem = {
      componentProductId: productId,
      componentProduct: selectedProduct,
      groupName: "",
      quantity: 1,
      priceAdjustment: 0,
      priceAdjustmentType: "FIXED",
      sortOrder: comboItems.length,
      required: true,
    }
    setComboItems([...comboItems, newItem])
    setShowAddComboItem(false)
  }

  const updateComboItem = (index: number, updates: Partial<ComboItem>) => {
    const updated = [...comboItems]
    updated[index] = { ...updated[index], ...updates }
    setComboItems(updated)
  }

  const removeComboItem = (index: number) => {
    setComboItems(comboItems.filter((_, i) => i !== index))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!tenantId) {
      toast.error("Tenant information not available")
      return
    }
    
    setLoading(true)

    try {
      const url = product
        ? `/api/tenant/products/${product.id}`
        : "/api/tenant/products"
      
      const method = product ? "PUT" : "POST"

      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...formData,
          tenantId: tenantId,
          taxIds: selectedTaxes.map(tax => tax.id), // Send selected tax IDs
          comboItems: formData.productType === "COMBO" ? comboItems.map((item, index) => ({
            id: item.id, // Include ID if editing existing item
            componentProductId: item.componentProductId,
            groupName: item.groupName || null,
            quantity: item.quantity,
            priceAdjustment: item.priceAdjustment,
            priceAdjustmentType: item.priceAdjustmentType,
            sortOrder: index,
            required: item.required,
          })) : undefined,
        }),
      })

      const data = await response.json()

      if (response.ok) {
        toast.success(
          product ? "Product updated successfully" : "Product created successfully"
        )
        onSuccess()
      } else {
        toast.error("Failed to save product", {
          description: data.error,
        })
      }
    } catch (error) {
      toast.error("Error saving product")
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="sku">SKU *</Label>
          <Input
            id="sku"
            value={formData.sku}
            onChange={(e) => handleChange("sku", e.target.value)}
            required
            disabled={loading}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="barcode">Barcode</Label>
          <Input
            id="barcode"
            value={formData.barcode}
            onChange={(e) => handleChange("barcode", e.target.value)}
            disabled={loading}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="name">Product Name *</Label>
        <Input
          id="name"
          value={formData.name}
          onChange={(e) => handleChange("name", e.target.value)}
          required
          disabled={loading}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="productType">Product Type *</Label>
        <Select
          value={formData.productType}
          onValueChange={(value) => handleChange("productType", value)}
          disabled={loading}
        >
          <SelectTrigger id="productType">
            <SelectValue placeholder="Select product type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="SIMPLE">Simple Product</SelectItem>
            <SelectItem value="COMBO">Combo/Bundle Product</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-sm text-muted-foreground">
          {formData.productType === "SIMPLE" 
            ? "A regular standalone product" 
            : "A bundle of multiple products (e.g., meal combos)"}
        </p>
      </div>

      {formData.productType === "COMBO" && (
        <div className="space-y-4 p-4 border rounded-lg bg-muted/30">
          <div className="flex items-center space-x-2">
            <Checkbox
              id="allowComboCustomization"
              checked={formData.allowComboCustomization}
              onCheckedChange={(checked) => handleChange("allowComboCustomization", checked === true)}
              disabled={loading}
            />
            <Label htmlFor="allowComboCustomization" className="cursor-pointer font-normal">
              Allow customers to customize combo items
            </Label>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox
              id="comboTrackInventory"
              checked={formData.comboTrackInventory}
              onCheckedChange={(checked) => handleChange("comboTrackInventory", checked === true)}
              disabled={loading}
            />
            <Label htmlFor="comboTrackInventory" className="cursor-pointer font-normal">
              Track inventory at component level
            </Label>
          </div>

          <div className="space-y-3 pt-2 border-t">
            <div className="flex items-center justify-between">
              <Label className="text-base">Combo Components</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowAddComboItem(!showAddComboItem)}
                disabled={loading || loadingProducts}
              >
                <IconPlus className="w-4 h-4 mr-1" />
                Add Component
              </Button>
            </div>

            {showAddComboItem && (
              <div className="p-3 bg-muted rounded-md">
                <Label htmlFor="addProduct">Select Product to Add</Label>
                <Select onValueChange={addComboItem} disabled={loading || loadingProducts}>
                  <SelectTrigger id="addProduct" className="mt-2">
                    <SelectValue placeholder={loadingProducts ? "Loading products..." : "Choose a product"} />
                  </SelectTrigger>
                  <SelectContent>
                    {availableProducts.length === 0 ? (
                      <SelectItem value="none" disabled>No products available</SelectItem>
                    ) : (
                      availableProducts.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name} - {p.sku}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
            )}

            {comboItems.length === 0 ? (
              <div className="p-4 text-center text-sm text-muted-foreground border-2 border-dashed rounded-md">
                No components added yet. Click "Add Component" to start building your combo.
              </div>
            ) : (
              <div className="space-y-2">
                {comboItems.map((item, index) => (
                  <div key={index} className="p-3 bg-muted/50 rounded-md space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="font-medium">{item.componentProduct?.name || "Product"}</div>
                        <div className="text-sm text-muted-foreground">{item.componentProduct?.sku}</div>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeComboItem(index)}
                        disabled={loading}
                      >
                        <IconX className="w-4 h-4" />
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label htmlFor={`group-${index}`} className="text-xs">Group Name</Label>
                        <Input
                          id={`group-${index}`}
                          value={item.groupName}
                          onChange={(e) => updateComboItem(index, { groupName: e.target.value })}
                          placeholder="e.g., Main Item, Side"
                          disabled={loading}
                          className="h-8 text-sm"
                        />
                      </div>
                      <div>
                        <Label htmlFor={`qty-${index}`} className="text-xs">Quantity</Label>
                        <Input
                          id={`qty-${index}`}
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={item.quantity}
                          onChange={(e) => updateComboItem(index, { quantity: parseFloat(e.target.value) || 1 })}
                          disabled={loading}
                          className="h-8 text-sm"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label htmlFor={`adj-type-${index}`} className="text-xs">Price Adjustment Type</Label>
                        <Select
                          value={item.priceAdjustmentType}
                          onValueChange={(value: 'FIXED' | 'PERCENTAGE') => 
                            updateComboItem(index, { priceAdjustmentType: value })
                          }
                          disabled={loading}
                        >
                          <SelectTrigger id={`adj-type-${index}`} className="h-8 text-sm">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="FIXED">Fixed Amount</SelectItem>
                            <SelectItem value="PERCENTAGE">Percentage</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor={`adj-${index}`} className="text-xs">
                          Adjustment ({item.priceAdjustmentType === 'PERCENTAGE' ? '%' : '$'})
                        </Label>
                        <Input
                          id={`adj-${index}`}
                          type="number"
                          step="0.01"
                          value={item.priceAdjustment}
                          onChange={(e) => updateComboItem(index, { priceAdjustment: parseFloat(e.target.value) || 0 })}
                          placeholder="0.00"
                          disabled={loading}
                          className="h-8 text-sm"
                        />
                      </div>
                    </div>

                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id={`required-${index}`}
                        checked={item.required}
                        onCheckedChange={(checked) => updateComboItem(index, { required: checked === true })}
                        disabled={loading}
                      />
                      <Label htmlFor={`required-${index}`} className="text-xs cursor-pointer font-normal">
                        Required component
                      </Label>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="category">Category</Label>
        <Select
          value={formData.categoryId || "none"}
          onValueChange={(value) => handleChange("categoryId", value === "none" ? "" : value)}
          disabled={loading || loadingCategories}
        >
          <SelectTrigger id="category">
            <SelectValue placeholder={loadingCategories ? "Loading categories..." : "Select a category"} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">None</SelectItem>
            {loadingCategories ? (
              <SelectItem value="loading" disabled>
                Loading categories...
              </SelectItem>
            ) : categories.length === 0 ? (
              <SelectItem value="empty" disabled>
                No categories available - Create one first
              </SelectItem>
            ) : (
              categories.map((category) => (
                <SelectItem key={category.id} value={category.id}>
                  {category.name}
                </SelectItem>
              ))
            )}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <textarea
          id="description"
          value={formData.description}
          onChange={(e) => handleChange("description", e.target.value)}
          disabled={loading}
          className="flex min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        />
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="space-y-2">
          <Label htmlFor="price">Price *</Label>
          <Input
            id="price"
            type="number"
            step="0.01"
            value={formData.price}
            onChange={(e) => handleChange("price", e.target.value)}
            required
            disabled={loading}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="cost">Cost</Label>
          <Input
            id="cost"
            type="number"
            step="0.01"
            value={formData.cost}
            onChange={(e) => handleChange("cost", e.target.value)}
            disabled={loading}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="compareAtPrice">Compare At Price</Label>
          <Input
            id="compareAtPrice"
            type="number"
            step="0.01"
            value={formData.compareAtPrice}
            onChange={(e) => handleChange("compareAtPrice", e.target.value)}
            disabled={loading}
          />
        </div>
      </div>

      {formData.productType === "SIMPLE" && (
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="stock">Stock Quantity</Label>
            <Input
              id="stock"
              type="number"
              value={formData.stock}
              onChange={(e) => handleChange("stock", parseInt(e.target.value))}
              disabled={loading}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="lowStockThreshold">Low Stock Alert</Label>
            <Input
              id="lowStockThreshold"
              type="number"
              value={formData.lowStockThreshold}
              onChange={(e) => handleChange("lowStockThreshold", parseInt(e.target.value))}
              disabled={loading}
            />
          </div>
        </div>
      )}

      {formData.productType === "COMBO" && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-md">
          <p className="text-sm text-amber-800">
            <strong>Combo Inventory:</strong> {formData.comboTrackInventory 
              ? "Inventory will be tracked at the component product level" 
              : "Inventory tracking disabled for this combo"}
          </p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="brand">Brand</Label>
          <Input
            id="brand"
            value={formData.brand}
            onChange={(e) => handleChange("brand", e.target.value)}
            disabled={loading}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="weight">Weight</Label>
          <div className="flex gap-2">
            <Input
              id="weight"
              type="number"
              step="0.01"
              value={formData.weight}
              onChange={(e) => handleChange("weight", e.target.value)}
              disabled={loading}
              className="flex-1"
            />
            <select
              value={formData.weightUnit}
              onChange={(e) => handleChange("weightUnit", e.target.value)}
              disabled={loading}
              className="flex h-10 w-20 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="kg">kg</option>
              <option value="g">g</option>
              <option value="lb">lb</option>
              <option value="oz">oz</option>
            </select>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex items-center space-x-2">
          <Checkbox
            id="taxable"
            checked={formData.taxable}
            onCheckedChange={(checked) => handleChange("taxable", checked)}
            disabled={loading}
          />
          <Label htmlFor="taxable" className="cursor-pointer">
            Taxable product
          </Label>
        </div>

        {formData.taxable && (
          <div className="space-y-2 pl-6">
            <Label htmlFor="taxes">Product Taxes</Label>
            
            {/* Selected taxes display */}
            {selectedTaxes.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-2">
                {selectedTaxes.map((tax) => (
                  <Badge
                    key={tax.id}
                    variant="secondary"
                    className="cursor-pointer hover:bg-red-100"
                    onClick={() => removeTax(tax.id)}
                  >
                    {tax.name} ({tax.amount}% {tax.type})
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
                onClick={() => setTaxDropdownOpen(!taxDropdownOpen)}
                disabled={loading || loadingTaxes}
                className="w-full justify-between"
              >
                {loadingTaxes ? "Loading taxes..." : "Select taxes"}
                <IconChevronDown className="h-4 w-4" />
              </Button>
              
              {taxDropdownOpen && (
                <div className="absolute z-10 w-full mt-1 bg-white border rounded-md shadow-lg max-h-60 overflow-y-auto">
                  {availableTaxes
                    .filter(tax => !selectedTaxes.find(st => st.id === tax.id))
                    .map((tax) => (
                      <div
                        key={tax.id}
                        className="px-3 py-2 cursor-pointer hover:bg-gray-100"
                        onClick={() => addTax(tax)}
                      >
                        <div className="font-medium">{tax.name}</div>
                        <div className="text-sm text-gray-500">
                          {tax.amount}% {tax.type}
                        </div>
                      </div>
                    ))}
                  
                  {availableTaxes.filter(tax => !selectedTaxes.find(st => st.id === tax.id)).length === 0 && (
                    <div className="px-3 py-2 text-gray-500">No taxes available</div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {formData.productType === "SIMPLE" && (
          <div className="flex items-center space-x-2">
            <Checkbox
              id="trackInventory"
              checked={formData.trackInventory}
              onCheckedChange={(checked) => handleChange("trackInventory", checked)}
              disabled={loading}
            />
            <Label htmlFor="trackInventory" className="cursor-pointer">
              Track inventory
            </Label>
          </div>
        )}

        <div className="flex items-center space-x-2">
          <Checkbox
            id="isActive"
            checked={formData.isActive}
            onCheckedChange={(checked) => handleChange("isActive", checked)}
            disabled={loading}
          />
          <Label htmlFor="isActive" className="cursor-pointer">
            Active product
          </Label>
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-4">
        <Button type="submit" disabled={loading}>
          {loading ? "Saving..." : product ? "Update Product" : "Create Product"}
        </Button>
      </div>
    </form>
  )
}
