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

export function ProductForm({ product, tenantId, onSuccess }: ProductFormProps) {
  const [loading, setLoading] = useState(false)
  const [loadingCategories, setLoadingCategories] = useState(true)
  const [loadingTaxes, setLoadingTaxes] = useState(true)
  const [categories, setCategories] = useState<Category[]>([])
  const [availableTaxes, setAvailableTaxes] = useState<Tax[]>([])
  const [selectedTaxes, setSelectedTaxes] = useState<Tax[]>([])
  const [taxDropdownOpen, setTaxDropdownOpen] = useState(false)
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
