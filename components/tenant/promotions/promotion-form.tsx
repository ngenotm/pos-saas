"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { toast } from "sonner"
import { IconPlus, IconTrash } from "@tabler/icons-react"

const promotionTypes = [
  { value: "buy_x_quantity_get_special_price", label: "Buy X Quantity Get Special Price" },
  { value: "buy_x_get_y", label: "Buy X Get Y Free" },
  { value: "buy_x_partial_quantity_get_special_price", label: "Buy X Partial Quantity Get Special Price" },
  { value: "buy_x_get_dis_y", label: "Buy X Get Discount On Y" },
  { value: "discount_total", label: "Discount (%) on Total Amount" },
  { value: "quantity_discount", label: "Percent Discount on Quantity" },
  { value: "quantity_price", label: "Fix Discount on Quantity" },
  { value: "fixed_price_on_multi_product", label: "Fixed Price On Combination Products" },
  { value: "free_product_on_multi_product", label: "Free Product On Combination Products" },
  { value: "combination_product_fixed_price", label: "Combination Product Fixed Price" },
  { value: "discount_on_multi_product", label: "Discount On Combination Products" },
  { value: "discount_on_multi_category", label: "Discount On Multiple Categories" },
]

const operators = [
  { value: "greater_than_or_eql", label: "Greater Than Or Equal" },
  { value: "equal", label: "Equal" },
  { value: "greater_than", label: "Greater Than" },
]

interface PromotionCondition {
  id?: string
  productXId?: string
  operator: string
  quantityX: number
  productYId?: string
  quantityY?: number
  isActive: boolean
}

interface QuantityDiscount {
  id?: string
  quantity: number
  discountPercent: number
  isActive: boolean
}

interface QuantityDiscountAmount {
  id?: string
  quantity: number
  discountPrice: number
  isActive: boolean
}

interface PartialQuantityFixedPrice {
  id?: string
  operator: string
  quantity: number
  quantityAmt: number
  fixedPrice: number
  selectedProductIds: string[]
  isActive: boolean
}

interface PromotionFormProps {
  promotion?: any
  tenantId: string | null
  onSuccess: () => void
}

export function PromotionForm({ promotion, tenantId, onSuccess }: PromotionFormProps) {
  const [loading, setLoading] = useState(false)
  const [products, setProducts] = useState<any[]>([])
  const [conditions, setConditions] = useState<PromotionCondition[]>(
    promotion?.conditions || [
      {
        operator: "greater_than_or_eql",
        quantityX: 1,
        quantityY: 1,
        isActive: true,
      },
    ]
  )
  
  const [quantityDiscounts, setQuantityDiscounts] = useState<QuantityDiscount[]>(
    promotion?.quantityDiscounts || [
      {
        quantity: 10,
        discountPercent: 5,
        isActive: true,
      },
    ]
  )
  
  const [quantityDiscountAmounts, setQuantityDiscountAmounts] = useState<QuantityDiscountAmount[]>(
    promotion?.quantityDiscountAmounts || [
      {
        quantity: 5,
        discountPrice: 10,
        isActive: true,
      },
    ]
  )
  
  const [partialQuantityFixedPrices, setPartialQuantityFixedPrices] = useState<PartialQuantityFixedPrice[]>(
    promotion?.partialQuantityFixedPrices || [
      {
        operator: "greater_than_or_eql",
        quantity: 2,
        quantityAmt: 0,
        fixedPrice: 25,
        selectedProductIds: [],
        isActive: true,
      },
    ]
  )
  const [formData, setFormData] = useState({
    name: promotion?.name || "",
    description: promotion?.description || "",
    promotionType: promotion?.promotionType || "buy_x_get_y",
    discountValue: promotion?.discountValue || 0,
    discountType: promotion?.discountType || "percentage",
    minQuantity: promotion?.minQuantity || "",
    maxQuantity: promotion?.maxQuantity || "",
    minAmount: promotion?.minAmount || "",
    maxAmount: promotion?.maxAmount || "",
    startDate: promotion?.startDate ? new Date(promotion.startDate).toISOString().split('T')[0] : "",
    endDate: promotion?.endDate ? new Date(promotion.endDate).toISOString().split('T')[0] : "",
    isActive: promotion?.isActive ?? true,
    maxUses: promotion?.maxUses || "",
    usageCount: promotion?.usageCount || 0,
  })

  // Fetch products for the conditions dropdown
  const fetchProducts = async () => {
    if (!tenantId) return
    try {
      const response = await fetch(`/api/tenant/products?tenantId=${tenantId}&limit=1000`)
      if (response.ok) {
        const data = await response.json()
        setProducts(data.products || [])
      }
    } catch (error) {
      console.error("Error fetching products:", error)
    }
  }

  useEffect(() => {
    setFormData({
      name: promotion?.name || "",
      description: promotion?.description || "",
      promotionType: promotion?.promotionType || "buy_x_get_y",
      discountValue: promotion?.discountValue || 0,
      discountType: promotion?.discountType || "percentage",
      minQuantity: promotion?.minQuantity || "",
      maxQuantity: promotion?.maxQuantity || "",
      minAmount: promotion?.minAmount || "",
      maxAmount: promotion?.maxAmount || "",
      startDate: promotion?.startDate ? new Date(promotion.startDate).toISOString().split('T')[0] : "",
      endDate: promotion?.endDate ? new Date(promotion.endDate).toISOString().split('T')[0] : "",
      isActive: promotion?.isActive ?? true,
      maxUses: promotion?.maxUses || "",
      usageCount: promotion?.usageCount || 0,
    })

    setConditions(
      promotion?.conditions || [
        {
          operator: "greater_than_or_eql",
          quantityX: 1,
          quantityY: 1,
          isActive: true,
        },
      ]
    )

    setQuantityDiscounts(
      promotion?.quantityDiscounts || [
        {
          quantity: 10,
          discountPercent: 5,
          isActive: true,
        },
      ]
    )

    setQuantityDiscountAmounts(
      promotion?.quantityDiscountAmounts || [
        {
          quantity: 5,
          discountPrice: 10,
          isActive: true,
        },
      ]
    )

    setPartialQuantityFixedPrices(
      promotion?.partialQuantityFixedPrices || [
        {
          operator: "greater_than_or_eql",
          quantity: 2,
          quantityAmt: 0,
          fixedPrice: 25,
          selectedProductIds: [],
          isActive: true,
        },
      ]
    )

    fetchProducts()
  }, [promotion, tenantId])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!tenantId) {
      toast.error("Tenant information not available")
      return
    }

    // Validation
    if (!formData.name.trim()) {
      toast.error("Promotion name is required")
      return
    }
    if (!formData.startDate || !formData.endDate) {
      toast.error("Start date and end date are required")
      return
    }
    if (new Date(formData.startDate) >= new Date(formData.endDate)) {
      toast.error("End date must be after start date")
      return
    }

    setLoading(true)
    try {
      const url = promotion ? `/api/tenant/promotions/${promotion.id}` : "/api/tenant/promotions"
      const method = promotion ? "PUT" : "POST"
      
      const payload = {
        ...formData,
        tenantId,
        discountValue: parseFloat(formData.discountValue.toString()),
        minQuantity: formData.minQuantity ? parseInt(formData.minQuantity.toString()) : null,
        maxQuantity: formData.maxQuantity ? parseInt(formData.maxQuantity.toString()) : null,
        minAmount: formData.minAmount ? parseFloat(formData.minAmount.toString()) : null,
        maxAmount: formData.maxAmount ? parseFloat(formData.maxAmount.toString()) : null,
        maxUses: formData.maxUses ? parseInt(formData.maxUses.toString()) : null,
        startDate: new Date(formData.startDate).toISOString(),
        endDate: new Date(formData.endDate).toISOString(),
        conditions: formData.promotionType === "buy_x_get_y" ? conditions : undefined,
        quantityDiscounts: formData.promotionType === "quantity_discount" ? quantityDiscounts : undefined,
        quantityDiscountAmounts: formData.promotionType === "quantity_price" ? quantityDiscountAmounts : undefined,
        partialQuantityFixedPrices: formData.promotionType === "buy_x_partial_quantity_get_special_price" ? partialQuantityFixedPrices : undefined,
      }

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      
      const data = await response.json()
      if (response.ok) {
        toast.success(promotion ? "Promotion updated" : "Promotion created")
        onSuccess()
      } else {
        toast.error("Failed to save promotion", { description: data.error })
      }
    } catch (error) {
      console.error("Error saving promotion:", error)
      toast.error("Error saving promotion")
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  // Condition management functions
  const addCondition = () => {
    setConditions(prev => [
      ...prev,
      {
        operator: "greater_than_or_eql",
        quantityX: 1,
        quantityY: 1,
        isActive: true,
      },
    ])
  }

  const removeCondition = (index: number) => {
    if (conditions.length > 1) {
      setConditions(prev => prev.filter((_, i) => i !== index))
    }
  }

  const updateCondition = (index: number, field: keyof PromotionCondition, value: any) => {
    setConditions(prev =>
      prev.map((condition, i) =>
        i === index ? { ...condition, [field]: value } : condition
      )
    )
  }

  // Quantity discount management functions
  const addQuantityDiscount = () => {
    setQuantityDiscounts(prev => [
      ...prev,
      {
        quantity: 10,
        discountPercent: 5,
        isActive: true,
      },
    ])
  }

  const removeQuantityDiscount = (index: number) => {
    if (quantityDiscounts.length > 1) {
      setQuantityDiscounts(prev => prev.filter((_, i) => i !== index))
    }
  }

  const updateQuantityDiscount = (index: number, field: keyof QuantityDiscount, value: any) => {
    setQuantityDiscounts(prev =>
      prev.map((discount, i) =>
        i === index ? { ...discount, [field]: value } : discount
      )
    )
  }

  // Quantity discount amount management functions
  const addQuantityDiscountAmount = () => {
    setQuantityDiscountAmounts(prev => [
      ...prev,
      {
        quantity: 5,
        discountPrice: 10,
        isActive: true,
      },
    ])
  }

  const removeQuantityDiscountAmount = (index: number) => {
    if (quantityDiscountAmounts.length > 1) {
      setQuantityDiscountAmounts(prev => prev.filter((_, i) => i !== index))
    }
  }

  const updateQuantityDiscountAmount = (index: number, field: keyof QuantityDiscountAmount, value: any) => {
    setQuantityDiscountAmounts(prev =>
      prev.map((discount, i) =>
        i === index ? { ...discount, [field]: value } : discount
      )
    )
  }

  // Partial quantity fixed price management functions
  const addPartialQuantityFixedPrice = () => {
    setPartialQuantityFixedPrices(prev => [
      ...prev,
      {
        operator: "greater_than_or_eql",
        quantity: 2,
        quantityAmt: 0,
        fixedPrice: 25,
        selectedProductIds: [],
        isActive: true,
      },
    ])
  }

  const removePartialQuantityFixedPrice = (index: number) => {
    if (partialQuantityFixedPrices.length > 1) {
      setPartialQuantityFixedPrices(prev => prev.filter((_, i) => i !== index))
    }
  }

  const updatePartialQuantityFixedPrice = (index: number, field: keyof PartialQuantityFixedPrice, value: any) => {
    setPartialQuantityFixedPrices(prev =>
      prev.map((price, i) =>
        i === index ? { ...price, [field]: value } : price
      )
    )
  }

  const toggleProductSelection = (priceIndex: number, productId: string) => {
    setPartialQuantityFixedPrices(prev =>
      prev.map((price, i) => {
        if (i === priceIndex) {
          const selectedProductIds = price.selectedProductIds.includes(productId)
            ? price.selectedProductIds.filter(id => id !== productId)
            : [...price.selectedProductIds, productId]
          return { ...price, selectedProductIds }
        }
        return price
      })
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column - Main Form Fields */}
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name">Promotion Name *</Label>
              <Input 
                id="name" 
                value={formData.name} 
                onChange={e => handleChange("name", e.target.value)} 
                required 
                disabled={loading} 
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="promotionType">Promotion Type *</Label>
              <Select 
                value={formData.promotionType} 
                onValueChange={value => handleChange("promotionType", value)}
                disabled={loading}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select promotion type" />
                </SelectTrigger>
                <SelectContent>
                  {promotionTypes.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea 
              id="description" 
              value={formData.description} 
              onChange={e => handleChange("description", e.target.value)} 
              disabled={loading}
              rows={3}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="discountValue">Discount Value *</Label>
              <Input 
                id="discountValue" 
                type="number" 
                step="0.01"
                value={formData.discountValue} 
                onChange={e => handleChange("discountValue", e.target.value)} 
                required 
                disabled={loading} 
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="discountType">Discount Type</Label>
              <Select 
                value={formData.discountType} 
                onValueChange={value => handleChange("discountType", value)}
                disabled={loading}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select discount type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="percentage">Percentage (%)</SelectItem>
                  <SelectItem value="fixed">Fixed Amount</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="minQuantity">Minimum Quantity</Label>
              <Input 
                id="minQuantity" 
                type="number"
                value={formData.minQuantity} 
                onChange={e => handleChange("minQuantity", e.target.value)} 
                disabled={loading} 
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="maxQuantity">Maximum Quantity</Label>
              <Input 
                id="maxQuantity" 
                type="number"
                value={formData.maxQuantity} 
                onChange={e => handleChange("maxQuantity", e.target.value)} 
                disabled={loading} 
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="minAmount">Minimum Amount</Label>
              <Input 
                id="minAmount" 
                type="number" 
                step="0.01"
                value={formData.minAmount} 
                onChange={e => handleChange("minAmount", e.target.value)} 
                disabled={loading} 
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="maxAmount">Maximum Amount</Label>
              <Input 
                id="maxAmount" 
                type="number" 
                step="0.01"
                value={formData.maxAmount} 
                onChange={e => handleChange("maxAmount", e.target.value)} 
                disabled={loading} 
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="startDate">Start Date *</Label>
              <Input 
                id="startDate" 
                type="date"
                value={formData.startDate} 
                onChange={e => handleChange("startDate", e.target.value)} 
                required 
                disabled={loading} 
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="endDate">End Date *</Label>
              <Input 
                id="endDate" 
                type="date"
                value={formData.endDate} 
                onChange={e => handleChange("endDate", e.target.value)} 
                required 
                disabled={loading} 
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="maxUses">Maximum Uses</Label>
            <Input 
              id="maxUses" 
              type="number"
              value={formData.maxUses} 
              onChange={e => handleChange("maxUses", e.target.value)} 
              disabled={loading}
              placeholder="Leave empty for unlimited uses"
            />
          </div>

          <div className="flex items-center gap-2">
            <input 
              type="checkbox" 
              id="isActive" 
              checked={formData.isActive} 
              onChange={e => handleChange("isActive", e.target.checked)} 
              disabled={loading} 
            />
            <Label htmlFor="isActive">Active</Label>
          </div>
        </div>

        {/* Right Column - Conditions/Quantity Discounts Section */}
        <div className="space-y-4">
          {formData.promotionType === "buy_x_get_y" ? (
            <div className="space-y-4 p-4 border border-gray-200 rounded-lg bg-gray-50 h-fit">
              <div className="flex items-center justify-between">
                <Label className="text-base font-semibold">Promotion Conditions</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={addCondition}
                  disabled={loading}
                >
                  <IconPlus className="w-4 h-4 mr-1" />
                  Add Condition
                </Button>
              </div>

              <div className="space-y-3">
                {conditions.map((condition, index) => (
                  <div key={index} className="p-3 border border-gray-300 rounded-md bg-white">
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-medium text-sm">Condition {index + 1}</span>
                      {conditions.length > 1 && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => removeCondition(index)}
                          disabled={loading}
                          className="text-red-600 hover:text-red-700"
                        >
                          <IconTrash className="w-4 h-4" />
                        </Button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-3">
                      {/* Product X */}
                      <div className="space-y-1">
                        <Label className="text-xs">Product X (Required)</Label>
                        <Select
                          value={condition.productXId || ""}
                          onValueChange={(value) => updateCondition(index, "productXId", value)}
                          disabled={loading}
                        >
                          <SelectTrigger className="h-9">
                            <SelectValue placeholder="Select product" />
                          </SelectTrigger>
                          <SelectContent>
                            {products.map((product) => (
                              <SelectItem key={product.id} value={product.id}>
                                {product.name} ({product.sku})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Operator and Quantity X */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs">Operator</Label>
                          <Select
                            value={condition.operator}
                            onValueChange={(value) => updateCondition(index, "operator", value)}
                            disabled={loading}
                          >
                            <SelectTrigger className="h-9">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {operators.map((op) => (
                                <SelectItem key={op.value} value={op.value}>
                                  {op.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-1">
                          <Label className="text-xs">Quantity X</Label>
                          <Input
                            type="number"
                            min="1"
                            step="0.01"
                            value={condition.quantityX}
                            onChange={(e) => updateCondition(index, "quantityX", parseFloat(e.target.value) || 0)}
                            disabled={loading}
                            className="h-9"
                          />
                        </div>
                      </div>

                      {/* Product Y */}
                      <div className="space-y-1">
                        <Label className="text-xs">Product Y (Free)</Label>
                        <Select
                          value={condition.productYId || ""}
                          onValueChange={(value) => updateCondition(index, "productYId", value)}
                          disabled={loading}
                        >
                          <SelectTrigger className="h-9">
                            <SelectValue placeholder="Select product" />
                          </SelectTrigger>
                          <SelectContent>
                            {products.map((product) => (
                              <SelectItem key={product.id} value={product.id}>
                                {product.name} ({product.sku})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Quantity Y and Active status */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs">Quantity Y (Free)</Label>
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={condition.quantityY || 0}
                            onChange={(e) => updateCondition(index, "quantityY", parseFloat(e.target.value) || 0)}
                            disabled={loading}
                            className="h-9"
                          />
                        </div>

                        <div className="flex items-center space-x-2 pt-5">
                          <input
                            type="checkbox"
                            id={`condition-active-${index}`}
                            checked={condition.isActive}
                            onChange={(e) => updateCondition(index, "isActive", e.target.checked)}
                            disabled={loading}
                          />
                          <Label htmlFor={`condition-active-${index}`} className="text-xs">
                            Active
                          </Label>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : formData.promotionType === "quantity_discount" ? (
            <div className="space-y-4 p-4 border border-gray-200 rounded-lg bg-blue-50 h-fit">
              <div className="flex items-center justify-between">
                <Label className="text-base font-semibold">Quantity Discount Tiers</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={addQuantityDiscount}
                  disabled={loading}
                >
                  <IconPlus className="w-4 h-4 mr-1" />
                  Add Tier
                </Button>
              </div>

              <div className="space-y-3">
                {quantityDiscounts.map((discount, index) => (
                  <div key={index} className="p-3 border border-blue-300 rounded-md bg-white">
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-medium text-sm">Tier {index + 1}</span>
                      {quantityDiscounts.length > 1 && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => removeQuantityDiscount(index)}
                          disabled={loading}
                          className="text-red-600 hover:text-red-700"
                        >
                          <IconTrash className="w-4 h-4" />
                        </Button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-3">
                      {/* Quantity and Discount Percent */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs">Minimum Quantity</Label>
                          <Input
                            type="number"
                            min="1"
                            value={discount.quantity}
                            onChange={(e) => updateQuantityDiscount(index, "quantity", parseInt(e.target.value) || 0)}
                            disabled={loading}
                            className="h-9"
                            placeholder="e.g., 10"
                          />
                        </div>

                        <div className="space-y-1">
                          <Label className="text-xs">Discount Percent (%)</Label>
                          <Input
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            value={discount.discountPercent}
                            onChange={(e) => updateQuantityDiscount(index, "discountPercent", parseFloat(e.target.value) || 0)}
                            disabled={loading}
                            className="h-9"
                            placeholder="e.g., 5.50"
                          />
                        </div>
                      </div>

                      {/* Active status */}
                      <div className="flex items-center space-x-2 pt-2">
                        <input
                          type="checkbox"
                          id={`discount-active-${index}`}
                          checked={discount.isActive}
                          onChange={(e) => updateQuantityDiscount(index, "isActive", e.target.checked)}
                          disabled={loading}
                        />
                        <Label htmlFor={`discount-active-${index}`} className="text-xs">
                          Active
                        </Label>
                      </div>
                    </div>

                    {/* Preview */}
                    <div className="mt-2 p-2 bg-blue-50 rounded text-xs text-blue-700">
                      <strong>Preview:</strong> Buy {discount.quantity}+ items → Get {discount.discountPercent}% discount
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : formData.promotionType === "quantity_price" ? (
            <div className="space-y-4 p-4 border border-gray-200 rounded-lg bg-green-50 h-fit">
              <div className="flex items-center justify-between">
                <Label className="text-base font-semibold">Fixed Discount Amount Tiers</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={addQuantityDiscountAmount}
                  disabled={loading}
                >
                  <IconPlus className="w-4 h-4 mr-1" />
                  Add Tier
                </Button>
              </div>

              <div className="space-y-3">
                {quantityDiscountAmounts.map((discount, index) => (
                  <div key={index} className="p-3 border border-green-300 rounded-md bg-white">
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-medium text-sm">Tier {index + 1}</span>
                      {quantityDiscountAmounts.length > 1 && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => removeQuantityDiscountAmount(index)}
                          disabled={loading}
                          className="text-red-600 hover:text-red-700"
                        >
                          <IconTrash className="w-4 h-4" />
                        </Button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-3">
                      {/* Quantity and Discount Amount */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs">Minimum Quantity</Label>
                          <Input
                            type="number"
                            min="1"
                            value={discount.quantity}
                            onChange={(e) => updateQuantityDiscountAmount(index, "quantity", parseInt(e.target.value) || 0)}
                            disabled={loading}
                            className="h-9"
                            placeholder="e.g., 5"
                          />
                        </div>

                        <div className="space-y-1">
                          <Label className="text-xs">Fixed Discount Amount</Label>
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={discount.discountPrice}
                            onChange={(e) => updateQuantityDiscountAmount(index, "discountPrice", parseFloat(e.target.value) || 0)}
                            disabled={loading}
                            className="h-9"
                            placeholder="e.g., 10.00"
                          />
                        </div>
                      </div>

                      {/* Active status */}
                      <div className="flex items-center space-x-2 pt-2">
                        <input
                          type="checkbox"
                          id={`discount-amount-active-${index}`}
                          checked={discount.isActive}
                          onChange={(e) => updateQuantityDiscountAmount(index, "isActive", e.target.checked)}
                          disabled={loading}
                        />
                        <Label htmlFor={`discount-amount-active-${index}`} className="text-xs">
                          Active
                        </Label>
                      </div>
                    </div>

                    {/* Preview */}
                    <div className="mt-2 p-2 bg-green-50 rounded text-xs text-green-700">
                      <strong>Preview:</strong> Buy {discount.quantity}+ items → Get ${discount.discountPrice} off
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : formData.promotionType === "buy_x_partial_quantity_get_special_price" ? (
            <div className="space-y-4 p-4 border border-gray-200 rounded-lg bg-purple-50 h-fit">
              <div className="flex items-center justify-between">
                <Label className="text-base font-semibold">Partial Quantity Fixed Price</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={addPartialQuantityFixedPrice}
                  disabled={loading}
                >
                  <IconPlus className="w-4 h-4 mr-1" />
                  Add Rule
                </Button>
              </div>

              <div className="space-y-3">
                {partialQuantityFixedPrices.map((price, index) => (
                  <div key={index} className="p-3 border border-purple-300 rounded-md bg-white">
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-medium text-sm">Rule {index + 1}</span>
                      {partialQuantityFixedPrices.length > 1 && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => removePartialQuantityFixedPrice(index)}
                          disabled={loading}
                          className="text-red-600 hover:text-red-700"
                        >
                          <IconTrash className="w-4 h-4" />
                        </Button>
                      )}
                    </div>

                    <div className="space-y-3">
                      {/* Operator and Quantity */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs">Operator</Label>
                          <Select
                            value={price.operator}
                            onValueChange={(value) => updatePartialQuantityFixedPrice(index, "operator", value)}
                            disabled={loading}
                          >
                            <SelectTrigger className="h-9">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {operators.map((op) => (
                                <SelectItem key={op.value} value={op.value}>
                                  {op.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-1">
                          <Label className="text-xs">Minimum Quantity</Label>
                          <Input
                            type="number"
                            min="1"
                            value={price.quantity}
                            onChange={(e) => updatePartialQuantityFixedPrice(index, "quantity", parseInt(e.target.value) || 0)}
                            disabled={loading}
                            className="h-9"
                            placeholder="e.g., 2"
                          />
                        </div>
                      </div>

                      {/* Max Quantity and Fixed Price */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs">Max Quantity (0 = unlimited)</Label>
                          <Input
                            type="number"
                            min="0"
                            value={price.quantityAmt}
                            onChange={(e) => updatePartialQuantityFixedPrice(index, "quantityAmt", parseInt(e.target.value) || 0)}
                            disabled={loading}
                            className="h-9"
                            placeholder="e.g., 10 or 0"
                          />
                        </div>

                        <div className="space-y-1">
                          <Label className="text-xs">Fixed Price</Label>
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={price.fixedPrice}
                            onChange={(e) => updatePartialQuantityFixedPrice(index, "fixedPrice", parseFloat(e.target.value) || 0)}
                            disabled={loading}
                            className="h-9"
                            placeholder="e.g., 25.00"
                          />
                        </div>
                      </div>

                      {/* Product Selection */}
                      <div className="space-y-1">
                        <Label className="text-xs">Select Products ({price.selectedProductIds.length} selected)</Label>
                        
                        {/* Selected Products Display */}
                        {price.selectedProductIds.length > 0 && (
                          <div className="flex flex-wrap gap-1 p-2 bg-purple-50 border rounded">
                            {price.selectedProductIds.map((productId) => {
                              const product = products.find(p => p.id === productId)
                              return product ? (
                                <span
                                  key={productId}
                                  className="inline-flex items-center gap-1 px-2 py-1 bg-purple-100 text-purple-700 rounded-full text-xs"
                                >
                                  {product.name}
                                  <button
                                    type="button"
                                    onClick={() => toggleProductSelection(index, productId)}
                                    disabled={loading}
                                    className="hover:bg-purple-200 rounded-full p-0.5"
                                  >
                                    <IconTrash className="w-3 h-3" />
                                  </button>
                                </span>
                              ) : null
                            })}
                          </div>
                        )}
                        
                        {/* Product Selection Dropdown with Quick Actions */}
                        <div className="flex gap-2">
                          <div className="flex-1">
                            <Select
                              value=""
                              onValueChange={(value) => value && toggleProductSelection(index, value)}
                              disabled={loading}
                            >
                              <SelectTrigger className="h-9">
                                <SelectValue placeholder="Search and select products..." />
                              </SelectTrigger>
                              <SelectContent>
                                <div className="max-h-60 overflow-y-auto">
                                  {products
                                    .filter(product => !price.selectedProductIds.includes(product.id))
                                    .map((product) => (
                                    <SelectItem key={product.id} value={product.id}>
                                      <div className="flex flex-col">
                                        <span className="font-medium">{product.name}</span>
                                        <span className="text-xs text-gray-500">SKU: {product.sku}</span>
                                      </div>
                                    </SelectItem>
                                  ))}
                                  {products.filter(product => !price.selectedProductIds.includes(product.id)).length === 0 && (
                                    <div className="p-2 text-xs text-gray-500 text-center">
                                      {price.selectedProductIds.length > 0 ? "All available products selected" : "No products available"}
                                    </div>
                                  )}
                                </div>
                              </SelectContent>
                            </Select>
                          </div>
                          
                          {/* Inline Quick Actions */}
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              const allProductIds = products.map(p => p.id)
                              updatePartialQuantityFixedPrice(index, "selectedProductIds", allProductIds)
                            }}
                            disabled={loading || products.length === 0}
                            className="h-9 text-xs px-3 whitespace-nowrap"
                          >
                            Select All
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => updatePartialQuantityFixedPrice(index, "selectedProductIds", [])}
                            disabled={loading || price.selectedProductIds.length === 0}
                            className="h-9 text-xs px-3 whitespace-nowrap"
                          >
                            Clear All
                          </Button>
                        </div>
                      </div>

                      {/* Active status */}
                      <div className="flex items-center space-x-2 pt-2">
                        <input
                          type="checkbox"
                          id={`partial-price-active-${index}`}
                          checked={price.isActive}
                          onChange={(e) => updatePartialQuantityFixedPrice(index, "isActive", e.target.checked)}
                          disabled={loading}
                        />
                        <Label htmlFor={`partial-price-active-${index}`} className="text-xs">
                          Active
                        </Label>
                      </div>
                    </div>

                    {/* Preview */}
                    <div className="mt-2 p-2 bg-purple-50 rounded text-xs text-purple-700">
                      <strong>Preview:</strong> Buy {price.quantity}+ {price.quantityAmt > 0 ? `(max ${price.quantityAmt})` : ''} 
                      of selected products → Fixed price ${price.fixedPrice} each
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="p-4 border border-gray-200 rounded-lg bg-gray-100 text-center text-gray-500">
              <p>
                {formData.promotionType === "buy_x_get_y" 
                  ? 'Select "Buy X Get Y Free" promotion type to configure conditions'
                  : formData.promotionType === "quantity_discount"
                  ? 'Select "Percent Discount on Quantity" promotion type to configure quantity tiers'
                  : formData.promotionType === "quantity_price"
                  ? 'Select "Fix Discount on Quantity" promotion type to configure fixed discount tiers'
                  : formData.promotionType === "buy_x_partial_quantity_get_special_price"
                  ? 'Select "Buy X Partial Quantity Get Special Price" promotion type to configure partial quantity rules'
                  : 'Select a promotion type that requires additional configuration'
                }
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Submit Button - Full Width */}
      <div className="flex justify-end pt-4 border-t">
        <Button type="submit" disabled={loading} className="px-8">
          {loading ? (promotion ? "Updating..." : "Creating...") : (promotion ? "Update" : "Create")}
        </Button>
      </div>
    </form>
  )
}