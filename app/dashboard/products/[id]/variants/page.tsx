"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { toast } from "sonner"
import {
  IconPlus,
  IconTrash,
  IconArrowLeft,
  IconWand,
  IconEdit,
  IconCheck,
  IconX,
} from "@tabler/icons-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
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

interface Product {
  id: string
  name: string
  sku: string
  price: number
  cost: number | null
}

interface VariantTemplate {
  id: string
  name: string
  description: string | null
  options: VariantOption[]
}

interface VariantOption {
  id: string
  value: string
  displayOrder: number
  isActive: boolean
}

interface VariantDimension {
  id: string
  displayOrder: number
  isRequired: boolean
  template: {
    id: string
    name: string
    description: string | null
    options: VariantOption[]
  }
}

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
      templateId: string
      template: {
        id: string
        name: string
      }
    }
  }[]
}

export default function ProductVariantCombinationsPage() {
  const params = useParams()
  const router = useRouter()
  const productId = params.id as string

  const [tenantId, setTenantId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [product, setProduct] = useState<Product | null>(null)
  const [dimensions, setDimensions] = useState<VariantDimension[]>([])
  const [combinations, setCombinations] = useState<VariantCombination[]>([])
  const [templates, setTemplates] = useState<VariantTemplate[]>([])
  
  // Dialog states
  const [isAddDimensionOpen, setIsAddDimensionOpen] = useState(false)
  const [isDeleteDimensionOpen, setIsDeleteDimensionOpen] = useState(false)
  const [selectedTemplate, setSelectedTemplate] = useState<string>("")
  const [deletingDimension, setDeletingDimension] = useState<VariantDimension | null>(null)
  
  // Edit combination states
  const [editingCombination, setEditingCombination] = useState<string | null>(null)
  const [editForm, setEditForm] = useState<{
    sku: string
    barcode: string
    price: string
    cost: string
    stock: string
  }>({ sku: "", barcode: "", price: "", cost: "", stock: "" })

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

  // Fetch product, dimensions, and combinations
  useEffect(() => {
    if (tenantId && productId) {
      fetchProduct()
      fetchDimensions()
      fetchCombinations()
      fetchTemplates()
    }
  }, [tenantId, productId])

  const fetchProduct = async () => {
    try {
      const response = await fetch(`/api/tenant/products/${productId}?tenantId=${tenantId}`)
      if (response.ok) {
        const data = await response.json()
        setProduct(data)
      }
    } catch (error) {
      console.error("Error loading product:", error)
    }
  }

  const fetchDimensions = async () => {
    try {
      const response = await fetch(
        `/api/tenant/products/${productId}/variant-dimensions?tenantId=${tenantId}`
      )
      if (response.ok) {
        const data = await response.json()
        setDimensions(data.dimensions || [])
      }
    } catch (error) {
      console.error("Error loading dimensions:", error)
    }
  }

  const fetchCombinations = async () => {
    try {
      const response = await fetch(
        `/api/tenant/products/${productId}/variant-combinations?tenantId=${tenantId}`
      )
      if (response.ok) {
        const data = await response.json()
        setCombinations(data.combinations || [])
      }
    } catch (error) {
      console.error("Error loading combinations:", error)
    }
  }

  const fetchTemplates = async () => {
    try {
      const response = await fetch(
        `/api/tenant/variant-templates?tenantId=${tenantId}&limit=100`
      )
      if (response.ok) {
        const data = await response.json()
        setTemplates(data.templates || [])
      }
    } catch (error) {
      console.error("Error loading templates:", error)
    }
  }

  const handleAddDimension = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedTemplate) {
      toast.error("Please select a template")
      return
    }

    setLoading(true)
    try {
      const response = await fetch(
        `/api/tenant/products/${productId}/variant-dimensions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tenantId,
            templateId: selectedTemplate,
            displayOrder: dimensions.length,
            isRequired: true,
          }),
        }
      )

      if (response.ok) {
        toast.success("Dimension added successfully")
        setIsAddDimensionOpen(false)
        setSelectedTemplate("")
        fetchDimensions()
      } else {
        const error = await response.json()
        toast.error(error.error || "Failed to add dimension")
      }
    } catch (error) {
      toast.error("Failed to add dimension")
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteDimension = async () => {
    if (!deletingDimension) return

    setLoading(true)
    try {
      const response = await fetch(
        `/api/tenant/products/${productId}/variant-dimensions/${deletingDimension.id}?tenantId=${tenantId}`,
        { method: "DELETE" }
      )

      if (response.ok) {
        toast.success("Dimension removed successfully")
        setIsDeleteDimensionOpen(false)
        setDeletingDimension(null)
        fetchDimensions()
        fetchCombinations()
      } else {
        const error = await response.json()
        toast.error(error.error || "Failed to remove dimension")
      }
    } catch (error) {
      toast.error("Failed to remove dimension")
    } finally {
      setLoading(false)
    }
  }

  const handleGenerateCombinations = async () => {
    if (dimensions.length === 0) {
      toast.error("Please add variant dimensions first")
      return
    }

    setLoading(true)
    try {
      const response = await fetch(
        `/api/tenant/products/${productId}/variant-combinations`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tenantId,
            autoGenerate: true,
          }),
        }
      )

      if (response.ok) {
        const data = await response.json()
        toast.success(data.message || "Combinations generated successfully")
        fetchCombinations()
      } else {
        const error = await response.json()
        toast.error(error.error || "Failed to generate combinations")
      }
    } catch (error) {
      toast.error("Failed to generate combinations")
    } finally {
      setLoading(false)
    }
  }

  const startEditCombination = (combination: VariantCombination) => {
    setEditingCombination(combination.id)
    setEditForm({
      sku: combination.sku,
      barcode: combination.barcode || "",
      price: Number(combination.price).toString(),
      cost: combination.cost ? Number(combination.cost).toString() : "",
      stock: combination.stock.toString(),
    })
  }

  const cancelEdit = () => {
    setEditingCombination(null)
    setEditForm({ sku: "", barcode: "", price: "", cost: "", stock: "" })
  }

  const saveCombination = async (combinationId: string) => {
    setLoading(true)
    try {
      const response = await fetch(
        `/api/tenant/products/${productId}/variant-combinations/${combinationId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tenantId,
            sku: editForm.sku,
            barcode: editForm.barcode || null,
            price: parseFloat(editForm.price),
            cost: editForm.cost ? parseFloat(editForm.cost) : null,
            stock: parseInt(editForm.stock) || 0,
          }),
        }
      )

      if (response.ok) {
        toast.success("Combination updated successfully")
        setEditingCombination(null)
        fetchCombinations()
      } else {
        const error = await response.json()
        toast.error(error.error || "Failed to update combination")
      }
    } catch (error) {
      toast.error("Failed to update combination")
    } finally {
      setLoading(false)
    }
  }

  const deleteCombination = async (combinationId: string) => {
    if (!confirm("Are you sure you want to delete this combination?")) return

    setLoading(true)
    try {
      const response = await fetch(
        `/api/tenant/products/${productId}/variant-combinations/${combinationId}?tenantId=${tenantId}`,
        { method: "DELETE" }
      )

      if (response.ok) {
        toast.success("Combination deleted successfully")
        fetchCombinations()
      } else {
        const error = await response.json()
        toast.error(error.error || "Failed to delete combination")
      }
    } catch (error) {
      toast.error("Failed to delete combination")
    } finally {
      setLoading(false)
    }
  }

  const getCombinationLabel = (combination: VariantCombination) => {
    return combination.options
      .map(opt => opt.option.value)
      .join(" + ")
  }

  const availableTemplates = templates.filter(
    t => !dimensions.some(d => d.template.id === t.id)
  )

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => router.push("/dashboard/products")}
            >
              <IconArrowLeft className="h-4 w-4" />
            </Button>
            <h2 className="text-3xl font-bold tracking-tight">
              Product Variants
            </h2>
          </div>
          {product && (
            <p className="text-muted-foreground">
              {product.name} ({product.sku})
            </p>
          )}
        </div>
      </div>

      <Tabs defaultValue="dimensions" className="space-y-4">
        <TabsList>
          <TabsTrigger value="dimensions">
            Dimensions
            {dimensions.length > 0 && (
              <Badge variant="secondary" className="ml-2">
                {dimensions.length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="combinations">
            Combinations
            {combinations.length > 0 && (
              <Badge variant="secondary" className="ml-2">
                {combinations.length}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* DIMENSIONS TAB */}
        <TabsContent value="dimensions" className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-medium">Variant Dimensions</h3>
              <p className="text-sm text-muted-foreground">
                Select which variant types this product has (Size, Color, etc.)
              </p>
            </div>
            <Button 
              onClick={() => setIsAddDimensionOpen(true)}
              disabled={!tenantId || !productId || availableTemplates.length === 0}
            >
              <IconPlus className="mr-2 h-4 w-4" />
              Add Dimension
            </Button>
          </div>

          {dimensions.length === 0 ? (
            <div className="border-2 border-dashed rounded-lg p-12 text-center">
              <p className="text-muted-foreground mb-4">
                No variant dimensions configured
              </p>
              <p className="text-sm text-muted-foreground mb-4">
                Add dimensions like Size, Color, or Material to create variant combinations
              </p>
              <Button 
                onClick={() => setIsAddDimensionOpen(true)} 
                variant="outline"
                disabled={availableTemplates.length === 0}
              >
                <IconPlus className="mr-2 h-4 w-4" />
                Add Your First Dimension
              </Button>
            </div>
          ) : (
            <div className="grid gap-4">
              {dimensions.map((dimension) => (
                <div key={dimension.id} className="border rounded-lg p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-semibold">{dimension.template.name}</h4>
                        {dimension.isRequired && (
                          <Badge variant="secondary" className="text-xs">Required</Badge>
                        )}
                      </div>
                      {dimension.template.description && (
                        <p className="text-sm text-muted-foreground mt-1">
                          {dimension.template.description}
                        </p>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        setDeletingDimension(dimension)
                        setIsDeleteDimensionOpen(true)
                      }}
                    >
                      <IconTrash className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {dimension.template.options.map((option) => (
                      <Badge key={option.id} variant="outline">
                        {option.value}
                      </Badge>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {dimensions.length > 0 && combinations.length === 0 && (
            <div className="border border-dashed rounded-lg p-8 text-center bg-muted/50">
              <IconWand className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-medium mb-2">Ready to Generate Combinations</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Click the button below to automatically create all possible combinations
                from your selected dimensions
              </p>
              <Button onClick={handleGenerateCombinations} disabled={loading}>
                <IconWand className="mr-2 h-4 w-4" />
                {loading ? "Generating..." : "Generate All Combinations"}
              </Button>
            </div>
          )}
        </TabsContent>

        {/* COMBINATIONS TAB */}
        <TabsContent value="combinations" className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-medium">Variant Combinations</h3>
              <p className="text-sm text-muted-foreground">
                Manage individual SKUs with their own prices, stock, and barcodes
              </p>
            </div>
            {dimensions.length > 0 && (
              <Button onClick={handleGenerateCombinations} disabled={loading}>
                <IconWand className="mr-2 h-4 w-4" />
                {combinations.length > 0 ? "Regenerate" : "Generate"} Combinations
              </Button>
            )}
          </div>

          {dimensions.length === 0 ? (
            <div className="border-2 border-dashed rounded-lg p-12 text-center">
              <p className="text-muted-foreground mb-4">
                Please add variant dimensions first
              </p>
              <Button 
                onClick={() => {
                  const dimensionsTab = document.querySelector('[value="dimensions"]') as HTMLElement
                  if (dimensionsTab) dimensionsTab.click()
                }} 
                variant="outline"
              >
                Go to Dimensions
              </Button>
            </div>
          ) : combinations.length === 0 ? (
            <div className="border-2 border-dashed rounded-lg p-12 text-center">
              <IconWand className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground mb-4">
                No combinations generated yet
              </p>
              <Button onClick={handleGenerateCombinations} disabled={loading}>
                <IconWand className="mr-2 h-4 w-4" />
                Generate All Combinations
              </Button>
            </div>
          ) : (
            <div className="border rounded-lg">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Combination</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead>Barcode</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead className="text-right">Cost</TableHead>
                    <TableHead className="text-right">Stock</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {combinations.map((combination) => (
                    <TableRow key={combination.id}>
                      {editingCombination === combination.id ? (
                        <>
                          <TableCell>
                            <span className="font-medium text-sm">
                              {getCombinationLabel(combination)}
                            </span>
                          </TableCell>
                          <TableCell>
                            <Input
                              value={editForm.sku}
                              onChange={(e) => setEditForm({ ...editForm, sku: e.target.value })}
                              className="h-8"
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              value={editForm.barcode}
                              onChange={(e) => setEditForm({ ...editForm, barcode: e.target.value })}
                              placeholder="Optional"
                              className="h-8"
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              step="0.01"
                              value={editForm.price}
                              onChange={(e) => setEditForm({ ...editForm, price: e.target.value })}
                              className="h-8 text-right"
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              step="0.01"
                              value={editForm.cost}
                              onChange={(e) => setEditForm({ ...editForm, cost: e.target.value })}
                              placeholder="Optional"
                              className="h-8 text-right"
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              value={editForm.stock}
                              onChange={(e) => setEditForm({ ...editForm, stock: e.target.value })}
                              className="h-8 text-right"
                            />
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => saveCombination(combination.id)}
                                disabled={loading}
                              >
                                <IconCheck className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={cancelEdit}
                              >
                                <IconX className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </>
                      ) : (
                        <>
                          <TableCell>
                            <div className="flex flex-col gap-1">
                              <span className="font-medium text-sm">
                                {getCombinationLabel(combination)}
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {combination.options.map((opt) => (
                                  <Badge key={opt.option.id} variant="outline" className="text-xs">
                                    {opt.option.template.name}: {opt.option.value}
                                  </Badge>
                                ))}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="font-mono text-sm">{combination.sku}</TableCell>
                          <TableCell className="font-mono text-sm text-muted-foreground">
                            {combination.barcode || "-"}
                          </TableCell>
                          <TableCell className="text-right font-medium">
                            ${Number(combination.price).toFixed(2)}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {combination.cost ? `$${Number(combination.cost).toFixed(2)}` : "-"}
                          </TableCell>
                          <TableCell className="text-right">
                            <Badge variant={combination.stock > 0 ? "default" : "secondary"}>
                              {combination.stock}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => startEditCombination(combination)}
                              >
                                <IconEdit className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => deleteCombination(combination.id)}
                              >
                                <IconTrash className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Add Dimension Dialog */}
      <Dialog open={isAddDimensionOpen} onOpenChange={setIsAddDimensionOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Variant Dimension</DialogTitle>
            <DialogDescription>
              Select a variant template to add to this product
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddDimension} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="template">
                Variant Template <span className="text-red-500">*</span>
              </Label>
              <Select value={selectedTemplate} onValueChange={setSelectedTemplate}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a template" />
                </SelectTrigger>
                <SelectContent>
                  {availableTemplates.map((template) => (
                    <SelectItem key={template.id} value={template.id}>
                      {template.name}
                      {template.description && (
                        <span className="text-muted-foreground ml-2">
                          - {template.description}
                        </span>
                      )}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {availableTemplates.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  All available templates are already added
                </p>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAddDimensionOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={loading || !selectedTemplate}>
                {loading ? "Adding..." : "Add Dimension"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Dimension Dialog */}
      <Dialog open={isDeleteDimensionOpen} onOpenChange={setIsDeleteDimensionOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove Dimension</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove "{deletingDimension?.template.name}"? 
              This will also delete all variant combinations using this dimension.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsDeleteDimensionOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteDimension}
              disabled={loading}
            >
              {loading ? "Removing..." : "Remove"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
