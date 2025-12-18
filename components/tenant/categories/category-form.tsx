"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"

interface CategoryFormProps {
  category?: any
  tenantId: string | null
  onSuccess: () => void
}

export function CategoryForm({ category, tenantId, onSuccess }: CategoryFormProps) {
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    name: category?.name || "",
    description: category?.description || "",
    image: category?.image || "",
    parentId: category?.parentId || "",
    isActive: category?.isActive ?? true,
    sortOrder: category?.sortOrder || 0,
  })

  useEffect(() => {
    setFormData({
      name: category?.name || "",
      description: category?.description || "",
      image: category?.image || "",
      parentId: category?.parentId || "",
      isActive: category?.isActive ?? true,
      sortOrder: category?.sortOrder || 0,
    })
  }, [category])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!tenantId) {
      toast.error("Tenant information not available")
      return
    }
    setLoading(true)
    try {
      const url = category ? `/api/tenant/categories/${category.id}` : "/api/tenant/categories"
      const method = category ? "PUT" : "POST"
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...formData, tenantId }),
      })
      const data = await response.json()
      if (response.ok) {
        toast.success(category ? "Category updated" : "Category created")
        onSuccess()
      } else {
        toast.error("Failed to save category", { description: data.error })
      }
    } catch (error) {
      toast.error("Error saving category")
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="name">Name *</Label>
        <Input id="name" value={formData.name} onChange={e => handleChange("name", e.target.value)} required disabled={loading} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <Input id="description" value={formData.description} onChange={e => handleChange("description", e.target.value)} disabled={loading} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="image">Image URL</Label>
        <Input id="image" value={formData.image} onChange={e => handleChange("image", e.target.value)} disabled={loading} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="sortOrder">Sort Order</Label>
        <Input id="sortOrder" type="number" value={formData.sortOrder} onChange={e => handleChange("sortOrder", e.target.value)} disabled={loading} />
      </div>
      <div className="flex items-center gap-2">
        <input type="checkbox" id="isActive" checked={formData.isActive} onChange={e => handleChange("isActive", e.target.checked)} disabled={loading} />
        <Label htmlFor="isActive">Active</Label>
      </div>
      <Button type="submit" disabled={loading}>{category ? "Update" : "Create"}</Button>
    </form>
  )
}
