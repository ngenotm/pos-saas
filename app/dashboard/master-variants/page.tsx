"use client"

import { useEffect, useState } from "react"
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
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "sonner"
import {
  IconPlus,
  IconEdit,
  IconTrash,
  IconSearch,
  IconChevronLeft,
  IconChevronRight,
} from "@tabler/icons-react"

interface VariantOption {
  id?: string
  value: string
  displayOrder: number
  isActive: boolean
}

interface VariantTemplate {
  id: string
  name: string
  description: string | null
  displayOrder: number
  isActive: boolean
  options: VariantOption[]
}

interface TemplateFormData {
  name: string
  description: string
  displayOrder: number
  isActive: boolean
  options: VariantOption[]
}

interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

export default function MasterVariantsPage() {
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [templates, setTemplates] = useState<VariantTemplate[]>([])
  const [search, setSearch] = useState("")
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  })
  
  // Dialog states
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<VariantTemplate | null>(null)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [deletingTemplate, setDeletingTemplate] = useState<VariantTemplate | null>(null)
  
  // Form state
  const [templateForm, setTemplateForm] = useState<TemplateFormData>({
    name: "",
    description: "",
    displayOrder: 0,
    isActive: true,
    options: [],
  })

  // Fetch tenant
  useEffect(() => {
    const fetchTenant = async () => {
      try {
        const response = await fetch("/api/tenant/current")
        if (response.ok) {
          const tenant = await response.json()
          setTenantId(tenant.id)
        } else {
          const error = await response.json()
          if (response.status === 404) {
            toast.error("No Store Found", {
              description: "Please create a store first."
            })
            setTimeout(() => {
              window.location.href = "/signup"
            }, 2000)
          } else if (response.status === 401) {
            toast.error("Not authenticated", {
              description: "Please log in to continue"
            })
            setTimeout(() => {
              window.location.href = "/login"
            }, 1500)
          }
        }
      } catch (error) {
        console.error("Error loading tenant:", error)
        toast.error("Error loading tenant information")
      }
    }
    fetchTenant()
  }, [])

  const fetchTemplates = async (page = 1, searchQuery = search) => {
    if (!tenantId) return
    
    setLoading(true)
    try {
      const params = new URLSearchParams({
        tenantId: tenantId,
        page: page.toString(),
        limit: pagination.limit.toString(),
        search: searchQuery,
      })
      
      const response = await fetch(`/api/tenant/variant-templates?${params}`)
      if (response.ok) {
        const data = await response.json()
        setTemplates(data.templates || [])
        setPagination(data.pagination || {
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 0,
        })
      } else {
        const error = await response.json()
        toast.error("Failed to load variant templates", {
          description: error.error || "Unknown error",
        })
      }
    } catch (error) {
      console.error("Error loading templates:", error)
      toast.error("Error loading variant templates")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (tenantId) {
      fetchTemplates()
    }
  }, [tenantId])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    fetchTemplates(1, search)
  }

  const openCreateDialog = () => {
    setEditingTemplate(null)
    setTemplateForm({
      name: "",
      description: "",
      displayOrder: templates.length,
      isActive: true,
      options: [],
    })
    setIsDialogOpen(true)
  }

  const openEditDialog = (template: VariantTemplate) => {
    setEditingTemplate(template)
    setTemplateForm({
      name: template.name,
      description: template.description || "",
      displayOrder: template.displayOrder,
      isActive: template.isActive,
      options: template.options.map(opt => ({
        id: opt.id,
        value: opt.value,
        displayOrder: opt.displayOrder,
        isActive: opt.isActive,
      })),
    })
    setIsDialogOpen(true)
  }

  const addOption = () => {
    setTemplateForm({
      ...templateForm,
      options: [
        ...templateForm.options,
        {
          value: "",
          displayOrder: templateForm.options.length,
          isActive: true,
        },
      ],
    })
  }

  const updateOption = (index: number, field: string, value: any) => {
    const updatedOptions = [...templateForm.options]
    updatedOptions[index] = {
      ...updatedOptions[index],
      [field]: value,
    }
    setTemplateForm({ ...templateForm, options: updatedOptions })
  }

  const removeOption = (index: number) => {
    const updatedOptions = templateForm.options.filter((_, i) => i !== index)
    setTemplateForm({ ...templateForm, options: updatedOptions })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!templateForm.name.trim()) {
      toast.error("Template name is required")
      return
    }

    if (templateForm.options.length === 0) {
      toast.error("Please add at least one option")
      return
    }

    // Check for empty option values
    const emptyOptions = templateForm.options.filter(opt => !opt.value.trim())
    if (emptyOptions.length > 0) {
      toast.error("All options must have a value")
      return
    }

    setLoading(true)

    try {
      const url = editingTemplate
        ? `/api/tenant/variant-templates/${editingTemplate.id}`
        : `/api/tenant/variant-templates`

      const method = editingTemplate ? "PUT" : "POST"

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          ...templateForm,
        }),
      })

      const result = await response.json()

      if (response.ok) {
        toast.success(
          editingTemplate
            ? "Template updated successfully"
            : "Template created successfully"
        )
        setIsDialogOpen(false)
        fetchTemplates(pagination.page)
      } else {
        toast.error(result.error || "Failed to save template")
      }
    } catch (error) {
      console.error("Error saving template:", error)
      toast.error("Failed to save template")
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    if (!deletingTemplate) return

    setLoading(true)

    try {
      const response = await fetch(
        `/api/tenant/variant-templates/${deletingTemplate.id}?tenantId=${tenantId}`,
        { method: "DELETE" }
      )

      const result = await response.json()

      if (response.ok) {
        toast.success("Template deleted successfully")
        setIsDeleteDialogOpen(false)
        setDeletingTemplate(null)
        fetchTemplates(pagination.page)
      } else {
        toast.error(result.error || "Failed to delete template", {
          description: result.message,
        })
      }
    } catch (error) {
      console.error("Error deleting template:", error)
      toast.error("Failed to delete template")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      {!tenantId ? (
        <div className="flex items-center justify-center h-[60vh]">
          <div className="text-center space-y-4">
            <div className="text-lg font-medium">Loading information...</div>
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-3xl font-bold tracking-tight">Master Variants</h2>
              <p className="text-muted-foreground">
                Create reusable variant templates (Size, Color, etc.) to use across products
              </p>
            </div>
            <Button onClick={openCreateDialog} disabled={!tenantId}>
              <IconPlus className="mr-2 h-4 w-4" />
              Create Template
            </Button>
          </div>

          <div className="flex items-center gap-4">
            <form onSubmit={handleSearch} className="flex-1 flex gap-2">
              <div className="relative flex-1">
                <IconSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search by template name..."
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
                  <TableHead>Template Name</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-center">Options</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8">
                      Loading...
                    </TableCell>
                  </TableRow>
                ) : templates.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8">
                      <div className="flex flex-col items-center gap-2">
                        <p className="text-muted-foreground">
                          {search ? "No templates found matching your search" : "No variant templates created yet"}
                        </p>
                        {!search && (
                          <Button
                            variant="outline"
                            onClick={openCreateDialog}
                          >
                            <IconPlus className="mr-2 h-4 w-4" />
                            Create Your First Template
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  templates.map((template) => (
                    <TableRow key={template.id}>
                      <TableCell className="font-medium">
                        {template.name}
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm max-w-md truncate">
                        {template.description || "-"}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant="secondary" className="font-normal">
                          {template.options.length} option{template.options.length > 1 ? 's' : ''}
                        </Badge>
                        <div className="mt-1 text-xs text-muted-foreground">
                          {template.options.slice(0, 3).map(opt => opt.value).join(", ")}
                          {template.options.length > 3 && "..."}
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant={template.isActive ? "default" : "secondary"}>
                          {template.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={!tenantId}
                            onClick={() => openEditDialog(template)}
                          >
                            <IconEdit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={!tenantId}
                            onClick={() => {
                              setDeletingTemplate(template)
                              setIsDeleteDialogOpen(true)
                            }}
                          >
                            <IconTrash className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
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
                {pagination.total} templates
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fetchTemplates(pagination.page - 1)}
                  disabled={pagination.page === 1}
                >
                  <IconChevronLeft className="h-4 w-4 mr-1" />
                  Previous
                </Button>
                <div className="flex items-center gap-1">
                  {Array.from({ length: pagination.totalPages }, (_, i) => i + 1)
                    .filter(
                      (page) =>
                        page === 1 ||
                        page === pagination.totalPages ||
                        Math.abs(page - pagination.page) <= 1
                    )
                    .map((page, index, array) => (
                      <div key={page} className="flex items-center">
                        {index > 0 && array[index - 1] !== page - 1 && (
                          <span className="px-2">...</span>
                        )}
                        <Button
                          variant={page === pagination.page ? "default" : "outline"}
                          size="sm"
                          onClick={() => fetchTemplates(page)}
                        >
                          {page}
                        </Button>
                      </div>
                    ))}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fetchTemplates(pagination.page + 1)}
                  disabled={pagination.page === pagination.totalPages}
                >
                  Next
                  <IconChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Create/Edit Template Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingTemplate ? "Edit Variant Template" : "Create Variant Template"}
            </DialogTitle>
            <DialogDescription>
              {editingTemplate
                ? "Update the variant template and its options"
                : "Create a reusable variant template with options (e.g., Size: Small, Medium, Large)"
              }
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Template Settings */}
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="templateName">
                    Template Name <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="templateName"
                    placeholder="e.g., Size, Color, Material"
                    value={templateForm.name}
                    onChange={(e) =>
                      setTemplateForm({ ...templateForm, name: e.target.value })
                    }
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="displayOrder">Display Order</Label>
                  <Input
                    id="displayOrder"
                    type="number"
                    min="0"
                    value={templateForm.displayOrder}
                    onChange={(e) =>
                      setTemplateForm({
                        ...templateForm,
                        displayOrder: parseInt(e.target.value) || 0,
                      })
                    }
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description (Optional)</Label>
                <Textarea
                  id="description"
                  placeholder="e.g., Standard clothing sizes"
                  value={templateForm.description}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                    setTemplateForm({ ...templateForm, description: e.target.value })
                  }
                  rows={2}
                />
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox
                  id="isActive"
                  checked={templateForm.isActive}
                  onCheckedChange={(checked) =>
                    setTemplateForm({
                      ...templateForm,
                      isActive: checked as boolean,
                    })
                  }
                />
                <Label htmlFor="isActive" className="cursor-pointer">
                  Active (available for use)
                </Label>
              </div>
            </div>

            <Separator />

            {/* Options */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label className="text-base">Options</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addOption}
                >
                  <IconPlus className="h-4 w-4 mr-2" />
                  Add Option
                </Button>
              </div>

              {templateForm.options.length === 0 ? (
                <div className="border-2 border-dashed rounded-lg p-8 text-center">
                  <p className="text-sm text-muted-foreground">
                    No options added yet. Click "Add Option" to create options for this template.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {templateForm.options.map((option, index) => (
                    <div
                      key={index}
                      className="border rounded-lg p-4 space-y-3"
                    >
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-2">
                          <Label>
                            Option Value <span className="text-red-500">*</span>
                          </Label>
                          <Input
                            placeholder="e.g., Small, Blue, Cotton"
                            value={option.value}
                            onChange={(e) =>
                              updateOption(index, "value", e.target.value)
                            }
                            required
                          />
                        </div>

                        <div className="space-y-2">
                          <Label>Display Order</Label>
                          <Input
                            type="number"
                            min="0"
                            value={option.displayOrder}
                            onChange={(e) =>
                              updateOption(
                                index,
                                "displayOrder",
                                parseInt(e.target.value) || 0
                              )
                            }
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <Checkbox
                            checked={option.isActive}
                            onCheckedChange={(checked) =>
                              updateOption(index, "isActive", checked as boolean)
                            }
                          />
                          <Label className="text-xs cursor-pointer">Active</Label>
                        </div>

                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeOption(index)}
                        >
                          <IconTrash className="h-4 w-4 mr-2" />
                          Remove
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                {loading
                  ? "Saving..."
                  : editingTemplate
                  ? "Update Template"
                  : "Create Template"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Variant Template</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete the template "{deletingTemplate?.name}"?
              This action cannot be undone.
              {deletingTemplate && deletingTemplate.options.length > 0 && (
                <span className="block mt-2 text-sm">
                  This will also delete {deletingTemplate.options.length} option(s).
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={loading}
            >
              {loading ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
