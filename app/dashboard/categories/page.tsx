"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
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
  DialogTrigger,
} from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { 
  IconPlus, 
  IconSearch, 
  IconEdit, 
  IconTrash,
  IconChevronLeft,
  IconChevronRight,
} from "@tabler/icons-react"
import { CategoryForm } from "@/components/tenant/categories/category-form"
import { Category } from "@prisma/client-tenant"

interface Product {
  id: string
  sku: string
  name: string
  price: number
  cost?: number
  stock: number
  isActive: boolean
  category?: {
    id: string
    name: string
  }
}

interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

export default function CategoryPage() {
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  })
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [editingCategory, setEditingCategory] = useState<Category | null>(null)

  // Fetch current tenant (authentication already verified by layout)
  useEffect(() => {
    const fetchTenant = async () => {
      try {
        console.log("Fetching tenant information...")
        const response = await fetch("/api/tenant/current")
        console.log("Tenant API response status:", response.status)
        
        if (response.ok) {
          const tenant = await response.json()
          console.log("Tenant loaded:", tenant)
          setTenantId(tenant.id)
        } else {
          const error = await response.json()
          console.error("Failed to load tenant:", error)
          
          if (response.status === 404) {
            // No tenant found - show friendly message
            toast.error("No Store Found", {
              description: "Please create a store first to manage products."
            })
            // Redirect to tenant signup after 2 seconds
            setTimeout(() => {
              window.location.href = "/signup"
            }, 2000)
          } else if (response.status === 401) {
            // Not authenticated
            toast.error("Not authenticated", {
              description: "Please log in to continue"
            })
            setTimeout(() => {
              window.location.href = "/login"
            }, 1500)
          } else {
            toast.error("Failed to load tenant information", {
              description: error.error || "Please try refreshing the page"
            })
          }
        }
      } catch (error) {
        console.error("Error loading tenant:", error)
        toast.error("Error loading tenant information", {
          description: "Please check your connection and try again"
        })
      }
    }

    // Fetch tenant on component mount (layout already verified authentication)
    fetchTenant()
  }, [])

  const fetchCategories = async (page = 1, searchQuery = search) => {
    if (!tenantId) return
    
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: pagination.limit.toString(),
        search: searchQuery,
        tenantId: tenantId,
      })

      const response = await fetch(`/api/tenant/categories?${params}`)
      const data = await response.json()

      if (response.ok) {
        console.log("Categories fetched:", data)
        setCategories(data.categories || [])
        setPagination(data.pagination || {
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 0,
        })
      } else {
        console.error("Failed to load categories:", data)
        toast.error("Failed to load categories", {
          description: data.error || "Unknown error",
        })
      }
    } catch (error) {
      console.error("Error loading categories:", error)
      toast.error("Error loading categories")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (tenantId) {
      fetchCategories()
    }
  }, [tenantId])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    fetchCategories(1, search)
  }

  const handleDelete = async (id: string) => {
    if (!tenantId) return

    if (!confirm("Are you sure you want to delete this category?")) {
      return
    }

    try {
      const response = await fetch(
        `/api/tenant/categories/${id}?tenantId=${tenantId}`,
        {
          method: "DELETE",
        }
      )

      if (response.ok) {
        toast.success("Category deleted successfully")
        fetchCategories(pagination.page)
      } else {
        const data = await response.json()
        toast.error("Failed to delete category", {
          description: data.error,
        })
      }
    } catch (error) {
      toast.error("Error deleting category")
    }
  }

  const handleCategorySaved = () => {
    setIsCreateDialogOpen(false)
    setEditingCategory(null)
    fetchCategories(pagination.page)
  }

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      {!tenantId ? (
        <div className="flex items-center justify-center h-[60vh]">
          <div className="text-center space-y-4">
            <div className="text-lg font-medium">Loading information...</div>
            {/* <p className="text-sm text-muted-foreground">
              Please wait while we set up your workspace
            </p>
            <p className="text-xs text-muted-foreground">
              Check the browser console (F12) for more details
            </p> */}
          </div>
        </div>
      ) : (
        <>
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Categories</h2>
          <p className="text-muted-foreground">
            Manage your category
          </p>
        </div>
        <Dialog 
          open={isCreateDialogOpen} 
          onOpenChange={(open) => {
            setIsCreateDialogOpen(open)
            if (!open) {
              // Reset editing category when dialog closes
              setEditingCategory(null)
            }
          }}
        >
          <DialogTrigger asChild>
            <Button disabled={!tenantId}>
              <IconPlus className="mr-2 h-4 w-4" />
              Add Category 
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingCategory ? "Edit Category" : "Create New Category"}
              </DialogTitle>
              <DialogDescription>
                {editingCategory
                  ? "Update category information"
                  : "Add a new category to your catalog"
                }
              </DialogDescription>
            </DialogHeader>
            {tenantId ? (
              <CategoryForm 
                category={editingCategory}
                tenantId={tenantId} 
                onSuccess={handleCategorySaved} 
              />
            ) : (
              <div className="py-8 text-center text-muted-foreground">
                Loading tenant information...
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex items-center gap-4">
        <form onSubmit={handleSearch} className="flex-1 flex gap-2">
          <div className="relative flex-1">
            <IconSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by name, SKU, or barcode..."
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
              <TableHead>Name</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8">
                  Loading...
                </TableCell>
              </TableRow>
            ) : categories.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8">
                  <div className="flex flex-col items-center gap-2">
                    <p className="text-muted-foreground">No categories found</p>
                    <Button
                      variant="outline"
                      onClick={() => setIsCreateDialogOpen(true)}
                    >
                      <IconPlus className="mr-2 h-4 w-4" />
                      Add Your First Category
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              categories.map((category) => (
                <TableRow key={category.id}>
                    <TableCell>{category.name}</TableCell>
                    <TableCell>{category.description || "-"}</TableCell>
                    <TableCell>{category.isActive ? "Active" : "Inactive"}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={!tenantId}
                          onClick={() => {
                            setEditingCategory(category)
                            setIsCreateDialogOpen(true)
                          }}
                        >
                          <IconEdit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={!tenantId}
                          onClick={() => handleDelete(category.id)}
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
            {pagination.total} products
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchCategories(pagination.page - 1)}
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
                      onClick={() => fetchCategories(page)}
                    >
                      {page}
                    </Button>
                  </div>
                ))}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchCategories(pagination.page + 1)}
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
    </div>
  )
}
