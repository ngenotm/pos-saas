"use client"

import { useState, useEffect } from 'react'
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Plus, Edit, Trash2, Package, Layers } from "lucide-react"
import { toast } from "sonner"

interface Module {
  id: string
  name: string
  description?: string
  category: string
  sortOrder: number
  isActive: boolean
  _count: {
    roleModules: number
  }
}

interface ModuleFormData {
  name: string
  description: string
  category: string
  sortOrder: number
}

const MODULE_CATEGORIES = [
  'Sales',
  'Inventory',
  'Reports',
  'Administration',
  'Settings',
  'Customer Management',
  'Employee Management',
  'Financial',
  'System'
] as const

export default function ModulesPage() {
  const [modules, setModules] = useState<Module[]>([])
  const [loading, setLoading] = useState(true)
  const [tenantId, setTenantId] = useState<string>('')
  
  // Dialog states
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [editingModule, setEditingModule] = useState<Module | null>(null)
  
  // Form states
  const [formData, setFormData] = useState<ModuleFormData>({
    name: '',
    description: '',
    category: 'Administration',
    sortOrder: 0
  })
  const [formLoading, setFormLoading] = useState(false)

  // Filters
  const [categoryFilter, setCategoryFilter] = useState<string>('all')

  // Get current tenant
  useEffect(() => {
    const fetchTenantInfo = async () => {
      try {
        const response = await fetch('/api/tenant/current')
        if (response.ok) {
          const data = await response.json()
          setTenantId(data.id)
        }
      } catch (error) {
        console.error('Failed to fetch tenant info:', error)
      }
    }
    
    fetchTenantInfo()
  }, [])

  // Fetch modules
  useEffect(() => {
    if (tenantId) {
      fetchModules()
    }
  }, [tenantId])

  const fetchModules = async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/tenant/modules?tenantId=${tenantId}`)
      if (response.ok) {
        const data = await response.json()
        setModules(data.modules)
      } else {
        throw new Error('Failed to fetch modules')
      }
    } catch (error) {
      console.error('Error fetching modules:', error)
      toast.error('Failed to load modules')
    } finally {
      setLoading(false)
    }
  }

  const handleCreateModule = async () => {
    try {
      setFormLoading(true)
      const response = await fetch('/api/tenant/modules', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...formData,
          tenantId
        }),
      })

      if (response.ok) {
        toast.success('Module created successfully')
        setIsCreateDialogOpen(false)
        setFormData({ name: '', description: '', category: 'Administration', sortOrder: 0 })
        fetchModules()
      } else {
        const error = await response.json()
        throw new Error(error.error || 'Failed to create module')
      }
    } catch (error) {
      console.error('Error creating module:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to create module')
    } finally {
      setFormLoading(false)
    }
  }

  const handleEditModule = async () => {
    if (!editingModule) return

    try {
      setFormLoading(true)
      const response = await fetch('/api/tenant/modules', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...formData,
          id: editingModule.id,
          isActive: editingModule.isActive,
          tenantId
        }),
      })

      if (response.ok) {
        toast.success('Module updated successfully')
        setIsEditDialogOpen(false)
        setEditingModule(null)
        setFormData({ name: '', description: '', category: 'Administration', sortOrder: 0 })
        fetchModules()
      } else {
        const error = await response.json()
        throw new Error(error.error || 'Failed to update module')
      }
    } catch (error) {
      console.error('Error updating module:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to update module')
    } finally {
      setFormLoading(false)
    }
  }

  const handleDeleteModule = async (module: Module) => {
    if (module._count.roleModules > 0) {
      toast.error(`Cannot delete module. It is assigned to ${module._count.roleModules} role(s).`)
      return
    }

    if (!confirm(`Are you sure you want to delete the module "${module.name}"?`)) {
      return
    }

    try {
      const response = await fetch(`/api/tenant/modules?id=${module.id}&tenantId=${tenantId}`, {
        method: 'DELETE',
      })

      if (response.ok) {
        toast.success('Module deleted successfully')
        fetchModules()
      } else {
        const error = await response.json()
        throw new Error(error.error || 'Failed to delete module')
      }
    } catch (error) {
      console.error('Error deleting module:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to delete module')
    }
  }

  const handleToggleActive = async (module: Module) => {
    try {
      const response = await fetch('/api/tenant/modules', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id: module.id,
          isActive: !module.isActive,
          tenantId
        }),
      })

      if (response.ok) {
        toast.success(`Module ${!module.isActive ? 'activated' : 'deactivated'} successfully`)
        fetchModules()
      } else {
        const error = await response.json()
        throw new Error(error.error || 'Failed to update module status')
      }
    } catch (error) {
      console.error('Error updating module status:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to update module status')
    }
  }

  const openCreateDialog = () => {
    // Get the next sort order
    const maxSortOrder = Math.max(...modules.map(m => m.sortOrder), 0)
    setFormData({ name: '', description: '', category: 'Administration', sortOrder: maxSortOrder + 1 })
    setIsCreateDialogOpen(true)
  }

  const openEditDialog = (module: Module) => {
    setEditingModule(module)
    setFormData({
      name: module.name,
      description: module.description || '',
      category: module.category,
      sortOrder: module.sortOrder
    })
    setIsEditDialogOpen(true)
  }

  const filteredModules = modules.filter(module => 
    categoryFilter === 'all' || module.category === categoryFilter
  )

  const modulesByCategory = MODULE_CATEGORIES.reduce((acc, category) => {
    acc[category] = modules.filter(m => m.category === category).length
    return acc
  }, {} as Record<string, number>)

  if (loading) {
    return (
      <div className="container mx-auto p-6">
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Modules Management</h1>
          <p className="text-muted-foreground">
            Manage system modules and their organization
          </p>
        </div>
        <Button onClick={openCreateDialog}>
          <Plus className="mr-2 h-4 w-4" />
          Add Module
        </Button>
      </div>

      <div className="grid gap-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Modules</CardTitle>
              <Package className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{modules.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Modules</CardTitle>
              <Package className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{modules.filter(m => m.isActive).length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Categories</CardTitle>
              <Layers className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{Object.keys(modulesByCategory).filter(cat => modulesByCategory[cat] > 0).length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Role Assignments</CardTitle>
              <Package className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {modules.reduce((sum, module) => sum + module._count.roleModules, 0)}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filter */}
        <Card>
          <CardHeader>
            <CardTitle>Filter Modules</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-4 items-center">
              <Label htmlFor="category-filter">Category:</Label>
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories ({modules.length})</SelectItem>
                  {MODULE_CATEGORIES.map(category => (
                    <SelectItem key={category} value={category}>
                      {category} ({modulesByCategory[category] || 0})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Modules Table */}
        <Card>
          <CardHeader>
            <CardTitle>Modules</CardTitle>
            <CardDescription>
              A list of all modules in your system {categoryFilter !== 'all' && `in the ${categoryFilter} category`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Sort Order</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Role Assignments</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredModules.sort((a, b) => a.sortOrder - b.sortOrder).map((module) => (
                  <TableRow key={module.id}>
                    <TableCell className="font-medium">{module.name}</TableCell>
                    <TableCell className="max-w-xs truncate">
                      {module.description || 'No description'}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{module.category}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{module.sortOrder}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-2">
                        <Switch
                          checked={module.isActive}
                          onCheckedChange={() => handleToggleActive(module)}
                        />
                        <Badge variant={module.isActive ? 'default' : 'secondary'}>
                          {module.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {module._count.roleModules} roles
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end space-x-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditDialog(module)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteModule(module)}
                          disabled={module._count.roleModules > 0}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Create Module Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Create New Module</DialogTitle>
            <DialogDescription>
              Add a new module to your system. This module can be assigned to roles.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="name">Module Name</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Enter module name"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Enter module description"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="category">Category</Label>
              <Select value={formData.category} onValueChange={(value) => setFormData({ ...formData, category: value })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MODULE_CATEGORIES.map(category => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="sortOrder">Sort Order</Label>
              <Input
                id="sortOrder"
                type="number"
                min="0"
                value={formData.sortOrder}
                onChange={(e) => setFormData({ ...formData, sortOrder: parseInt(e.target.value) || 0 })}
                placeholder="Enter sort order"
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" onClick={handleCreateModule} disabled={formLoading}>
              {formLoading ? 'Creating...' : 'Create Module'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Module Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Edit Module</DialogTitle>
            <DialogDescription>
              Update the module information.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="edit-name">Module Name</Label>
              <Input
                id="edit-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Enter module name"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-description">Description</Label>
              <Textarea
                id="edit-description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Enter module description"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-category">Category</Label>
              <Select value={formData.category} onValueChange={(value) => setFormData({ ...formData, category: value })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MODULE_CATEGORIES.map(category => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-sortOrder">Sort Order</Label>
              <Input
                id="edit-sortOrder"
                type="number"
                min="0"
                value={formData.sortOrder}
                onChange={(e) => setFormData({ ...formData, sortOrder: parseInt(e.target.value) || 0 })}
                placeholder="Enter sort order"
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" onClick={handleEditModule} disabled={formLoading}>
              {formLoading ? 'Updating...' : 'Update Module'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}