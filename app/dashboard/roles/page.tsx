"use client"

import { useState, useEffect } from 'react'
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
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
import { Plus, Edit, Trash2, Users, Shield } from "lucide-react"
import { toast } from "sonner"

interface Role {
  id: string
  name: string
  description?: string
  isActive: boolean
  isDefault: boolean
  _count: {
    roleModules: number
    employees: number
  }
}

interface RoleFormData {
  name: string
  description: string
  isDefault: boolean
}

export default function RolesPage() {
  const [roles, setRoles] = useState<Role[]>([])
  const [loading, setLoading] = useState(true)
  const [tenantId, setTenantId] = useState<string>('')
  
  // Dialog states
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [editingRole, setEditingRole] = useState<Role | null>(null)
  
  // Form states
  const [formData, setFormData] = useState<RoleFormData>({
    name: '',
    description: '',
    isDefault: false
  })
  const [formLoading, setFormLoading] = useState(false)

  // Get current tenant
  useEffect(() => {
    const fetchTenantInfo = async () => {
      try {
        console.log('Fetching tenant info...')
        const response = await fetch('/api/tenant/current')
        console.log('Tenant API response status:', response.status)
        
        if (response.ok) {
          const data = await response.json()
          console.log('Tenant data received:', data)
          setTenantId(data.id || '')
        } else {
          const errorText = await response.text()
          console.error('Tenant API error:', response.status, errorText)
        }
      } catch (error) {
        console.error('Failed to fetch tenant info:', error)
      }
    }
    
    fetchTenantInfo()
  }, [])

  // Fetch roles
  useEffect(() => {
    if (tenantId) {
      fetchRoles()
    }
  }, [tenantId])

  const fetchRoles = async () => {
    try {
      setLoading(true)
      console.log('Fetching roles for tenant:', tenantId)
      
      if (!tenantId) {
        console.log('No tenantId available, skipping roles fetch')
        return
      }
      
      const response = await fetch(`/api/tenant/roles?tenantId=${tenantId}`)
      console.log('Roles API response status:', response.status)
      
      if (response.ok) {
        const data = await response.json()
        console.log('Roles data received:', data)
        setRoles(data.roles || [])
      } else {
        const errorText = await response.text()
        console.error('Roles API error:', response.status, errorText)
        throw new Error(`Failed to fetch roles: ${response.status}`)
      }
    } catch (error) {
      console.error('Error fetching roles:', error)
      toast.error('Failed to load roles')
    } finally {
      setLoading(false)
    }
  }

  const handleCreateRole = async () => {
    try {
      setFormLoading(true)
      const response = await fetch('/api/tenant/roles', {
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
        toast.success('Role created successfully')
        setIsCreateDialogOpen(false)
        setFormData({ name: '', description: '', isDefault: false })
        fetchRoles()
      } else {
        const error = await response.json()
        throw new Error(error.error || 'Failed to create role')
      }
    } catch (error) {
      console.error('Error creating role:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to create role')
    } finally {
      setFormLoading(false)
    }
  }

  const handleEditRole = async () => {
    if (!editingRole) return

    try {
      setFormLoading(true)
      const response = await fetch('/api/tenant/roles', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...formData,
          id: editingRole.id,
          isActive: editingRole.isActive,
          tenantId
        }),
      })

      if (response.ok) {
        toast.success('Role updated successfully')
        setIsEditDialogOpen(false)
        setEditingRole(null)
        setFormData({ name: '', description: '', isDefault: false })
        fetchRoles()
      } else {
        const error = await response.json()
        throw new Error(error.error || 'Failed to update role')
      }
    } catch (error) {
      console.error('Error updating role:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to update role')
    } finally {
      setFormLoading(false)
    }
  }

  const handleDeleteRole = async (role: Role) => {
    if (role._count.employees > 0) {
      toast.error(`Cannot delete role. It is assigned to ${role._count.employees} employee(s).`)
      return
    }

    if (!confirm(`Are you sure you want to delete the role "${role.name}"?`)) {
      return
    }

    try {
      const response = await fetch(`/api/tenant/roles?id=${role.id}&tenantId=${tenantId}`, {
        method: 'DELETE',
      })

      if (response.ok) {
        toast.success('Role deleted successfully')
        fetchRoles()
      } else {
        const error = await response.json()
        throw new Error(error.error || 'Failed to delete role')
      }
    } catch (error) {
      console.error('Error deleting role:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to delete role')
    }
  }

  const handleToggleActive = async (role: Role) => {
    try {
      const response = await fetch('/api/tenant/roles', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id: role.id,
          isActive: !role.isActive,
          tenantId
        }),
      })

      if (response.ok) {
        toast.success(`Role ${!role.isActive ? 'activated' : 'deactivated'} successfully`)
        fetchRoles()
      } else {
        const error = await response.json()
        throw new Error(error.error || 'Failed to update role status')
      }
    } catch (error) {
      console.error('Error updating role status:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to update role status')
    }
  }

  const openCreateDialog = () => {
    setFormData({ name: '', description: '', isDefault: false })
    setIsCreateDialogOpen(true)
  }

  const openEditDialog = (role: Role) => {
    setEditingRole(role)
    setFormData({
      name: role.name,
      description: role.description || '',
      isDefault: role.isDefault
    })
    setIsEditDialogOpen(true)
  }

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
          <h1 className="text-3xl font-bold tracking-tight">Roles Management</h1>
          <p className="text-muted-foreground">
            Manage employee roles and their access levels
          </p>
        </div>
        <Button onClick={openCreateDialog}>
          <Plus className="mr-2 h-4 w-4" />
          Add Role
        </Button>
      </div>

      <div className="grid gap-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Roles</CardTitle>
              <Shield className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{roles.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Roles</CardTitle>
              <Shield className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{roles.filter(r => r.isActive).length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Employees Assigned</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {roles.reduce((sum, role) => sum + role._count.employees, 0)}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Roles Table */}
        <Card>
          <CardHeader>
            <CardTitle>Roles</CardTitle>
            <CardDescription>
              A list of all roles in your system
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Permissions</TableHead>
                  <TableHead>Employees</TableHead>
                  <TableHead>Default</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {roles.map((role) => (
                  <TableRow key={role.id}>
                    <TableCell className="font-medium">{role.name}</TableCell>
                    <TableCell className="max-w-xs truncate">
                      {role.description || 'No description'}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-2">
                        <Switch
                          checked={role.isActive}
                          onCheckedChange={() => handleToggleActive(role)}
                        />
                        <Badge variant={role.isActive ? 'default' : 'secondary'}>
                          {role.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {role._count.roleModules} modules
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {role._count.employees} employees
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {role.isDefault && (
                        <Badge variant="secondary">Default</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end space-x-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditDialog(role)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteRole(role)}
                          disabled={role._count.employees > 0}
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

      {/* Create Role Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Create New Role</DialogTitle>
            <DialogDescription>
              Add a new role to your system. This role can be assigned to employees.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="name">Role Name</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Enter role name"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Enter role description"
              />
            </div>
            <div className="flex items-center space-x-2">
              <Switch
                id="isDefault"
                checked={formData.isDefault}
                onCheckedChange={(checked: boolean) => setFormData({ ...formData, isDefault: checked })}
              />
              <Label htmlFor="isDefault">Set as default role for new employees</Label>
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" onClick={handleCreateRole} disabled={formLoading}>
              {formLoading ? 'Creating...' : 'Create Role'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Role Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Edit Role</DialogTitle>
            <DialogDescription>
              Update the role information.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="edit-name">Role Name</Label>
              <Input
                id="edit-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Enter role name"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-description">Description</Label>
              <Textarea
                id="edit-description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Enter role description"
              />
            </div>
            <div className="flex items-center space-x-2">
              <Switch
                id="edit-isDefault"
                checked={formData.isDefault}
                onCheckedChange={(checked: boolean) => setFormData({ ...formData, isDefault: checked })}
              />
              <Label htmlFor="edit-isDefault">Set as default role for new employees</Label>
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" onClick={handleEditRole} disabled={formLoading}>
              {formLoading ? 'Updating...' : 'Update Role'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}