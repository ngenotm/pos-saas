"use client"

import { useState, useEffect } from 'react'
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Checkbox } from "@/components/ui/checkbox"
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
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Save, Eye, Edit, Trash, RefreshCw, Shield, Package, RotateCcw } from "lucide-react"
import { toast } from "sonner"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"

interface Role {
  id: string
  name: string
  isActive: boolean
}

interface Module {
  id: string
  name: string
  category: string
  sortOrder: number
  isActive: boolean
}

interface Permission {
  id?: string
  roleId: string
  moduleId: string
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
}

interface PermissionMatrix {
  [roleId: string]: {
    [moduleId: string]: Permission
  }
}

export default function PermissionsPage() {
  const [roles, setRoles] = useState<Role[]>([])
  const [modules, setModules] = useState<Module[]>([])
  const [permissions, setPermissions] = useState<PermissionMatrix>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [tenantId, setTenantId] = useState<string>('')
  
  // Filters
  const [selectedRole, setSelectedRole] = useState<string>('all')
  const [selectedCategory, setSelectedCategory] = useState<string>('all')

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

  // Fetch data
  useEffect(() => {
    if (tenantId) {
      fetchData()
    }
  }, [tenantId])

  const fetchData = async () => {
    try {
      setLoading(true)
      const [rolesRes, modulesRes, permissionsRes] = await Promise.all([
        fetch(`/api/tenant/roles?tenantId=${tenantId}`),
        fetch(`/api/tenant/modules?tenantId=${tenantId}`),
        fetch(`/api/tenant/role-permissions?tenantId=${tenantId}`)
      ])

      if (rolesRes.ok && modulesRes.ok && permissionsRes.ok) {
        const [rolesData, modulesData, permissionsData] = await Promise.all([
          rolesRes.json(),
          modulesRes.json(),
          permissionsRes.json()
        ])

        setRoles(rolesData.roles.filter((r: Role) => r.isActive))
        setModules(modulesData.modules.filter((m: Module) => m.isActive))
        
        // Build permission matrix
        const matrix: PermissionMatrix = {}
        rolesData.roles.forEach((role: Role) => {
          matrix[role.id] = {}
        })

        permissionsData.permissions.forEach((perm: Permission) => {
          if (matrix[perm.roleId]) {
            matrix[perm.roleId][perm.moduleId] = perm
          }
        })

        setPermissions(matrix)
      } else {
        throw new Error('Failed to fetch data')
      }
    } catch (error) {
      console.error('Error fetching data:', error)
      toast.error('Failed to load permissions data')
    } finally {
      setLoading(false)
    }
  }

  const updatePermission = (roleId: string, moduleId: string, field: keyof Omit<Permission, 'id' | 'roleId' | 'moduleId'>, value: boolean) => {
    setPermissions(prev => ({
      ...prev,
      [roleId]: {
        ...prev[roleId],
        [moduleId]: {
          ...prev[roleId]?.[moduleId],
          roleId,
          moduleId,
          canView: prev[roleId]?.[moduleId]?.canView || false,
          canCreate: prev[roleId]?.[moduleId]?.canCreate || false,
          canUpdate: prev[roleId]?.[moduleId]?.canUpdate || false,
          canDelete: prev[roleId]?.[moduleId]?.canDelete || false,
          [field]: value
        }
      }
    }))
  }

  const toggleRoleAccess = (roleId: string, moduleId: string, hasAnyAccess: boolean) => {
    if (hasAnyAccess) {
      // Remove all permissions
      setPermissions(prev => ({
        ...prev,
        [roleId]: {
          ...prev[roleId],
          [moduleId]: {
            roleId,
            moduleId,
            canView: false,
            canCreate: false,
            canUpdate: false,
            canDelete: false
          }
        }
      }))
    } else {
      // Grant view permission by default
      setPermissions(prev => ({
        ...prev,
        [roleId]: {
          ...prev[roleId],
          [moduleId]: {
            roleId,
            moduleId,
            canView: true,
            canCreate: false,
            canUpdate: false,
            canDelete: false
          }
        }
      }))
    }
  }

  const bulkUpdateRole = (roleId: string, field: keyof Omit<Permission, 'id' | 'roleId' | 'moduleId'>, value: boolean) => {
    const filteredModules = getFilteredModules()
    
    setPermissions(prev => ({
      ...prev,
      [roleId]: {
        ...prev[roleId],
        ...filteredModules.reduce((acc, module) => ({
          ...acc,
          [module.id]: {
            ...prev[roleId]?.[module.id],
            roleId,
            moduleId: module.id,
            canView: prev[roleId]?.[module.id]?.canView || false,
            canCreate: prev[roleId]?.[module.id]?.canCreate || false,
            canUpdate: prev[roleId]?.[module.id]?.canUpdate || false,
            canDelete: prev[roleId]?.[module.id]?.canDelete || false,
            [field]: value
          }
        }), {})
      }
    }))
  }

  const resetRolePermissions = async (roleId: string) => {
    try {
      setSaving(true)
      
      const roleName = roles.find(r => r.id === roleId)?.name || 'Unknown Role'
      
      // Delete all existing permissions for this role
      const response = await fetch('/api/tenant/role-permissions/reset', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          roleId,
          tenantId
        }),
      })

      if (response.ok) {
        toast.success(`All permissions reset for ${roleName}`)
        
        // Update local state - set all permissions to false
        setPermissions(prev => ({
          ...prev,
          [roleId]: modules.reduce((acc, module) => ({
            ...acc,
            [module.id]: {
              roleId,
              moduleId: module.id,
              canView: false,
              canCreate: false,
              canUpdate: false,
              canDelete: false
            }
          }), {})
        }))
        
        // Refresh data from server
        fetchData()
      } else {
        const error = await response.json()
        throw new Error(error.error || 'Failed to reset permissions')
      }
    } catch (error) {
      console.error('Error resetting permissions:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to reset permissions')
    } finally {
      setSaving(false)
    }
  }

  const savePermissions = async () => {
    try {
      setSaving(true)
      
      // Convert permissions matrix to array
      const permissionsArray: Omit<Permission, 'id'>[] = []
      
      Object.entries(permissions).forEach(([roleId, rolePermissions]) => {
        Object.entries(rolePermissions).forEach(([moduleId, permission]) => {
          // Only save permissions that have at least one true value
          if (permission.canView || permission.canCreate || permission.canUpdate || permission.canDelete) {
            permissionsArray.push({
              roleId,
              moduleId,
              canView: permission.canView,
              canCreate: permission.canCreate,
              canUpdate: permission.canUpdate,
              canDelete: permission.canDelete
            })
          }
        })
      })

      const response = await fetch('/api/tenant/role-permissions', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          permissions: permissionsArray,
          tenantId
        }),
      })

      if (response.ok) {
        toast.success('Permissions saved successfully')
        fetchData() // Refresh data to get updated IDs
      } else {
        const error = await response.json()
        throw new Error(error.error || 'Failed to save permissions')
      }
    } catch (error) {
      console.error('Error saving permissions:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to save permissions')
    } finally {
      setSaving(false)
    }
  }

  const getFilteredRoles = () => {
    return selectedRole === 'all' ? roles : roles.filter(r => r.id === selectedRole)
  }

  const getFilteredModules = () => {
    return selectedCategory === 'all' 
      ? modules.sort((a, b) => a.sortOrder - b.sortOrder)
      : modules.filter(m => m.category === selectedCategory).sort((a, b) => a.sortOrder - b.sortOrder)
  }

  const getModuleCategories = () => {
    const categories = [...new Set(modules.map(m => m.category))].sort()
    return categories
  }

  const hasAnyPermission = (roleId: string, moduleId: string) => {
    const perm = permissions[roleId]?.[moduleId]
    return perm?.canView || perm?.canCreate || perm?.canUpdate || perm?.canDelete
  }

  const getRolePermissionStats = (roleId: string) => {
    const rolePerms = permissions[roleId] || {}
    const filteredModules = getFilteredModules()
    
    const totalModules = filteredModules.length
    const assignedModules = filteredModules.filter(m => hasAnyPermission(roleId, m.id)).length
    
    return { assigned: assignedModules, total: totalModules }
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
          <h1 className="text-3xl font-bold tracking-tight">Role Permissions</h1>
          <p className="text-muted-foreground">
            Manage role-based access control for system modules
          </p>
        </div>
        <Button onClick={savePermissions} disabled={saving}>
          <Save className="mr-2 h-4 w-4" />
          {saving ? 'Saving...' : 'Save Changes'}
        </Button>
      </div>

      <div className="grid gap-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Roles</CardTitle>
              <Shield className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{roles.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Modules</CardTitle>
              <Package className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{modules.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Permissions</CardTitle>
              <Eye className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {Object.values(permissions).reduce((sum, rolePerms) => 
                  sum + Object.values(rolePerms).filter(p => 
                    p.canView || p.canCreate || p.canUpdate || p.canDelete
                  ).length, 0
                )}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Categories</CardTitle>
              <Package className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{getModuleCategories().length}</div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card>
          <CardHeader>
            <CardTitle>Filter Permissions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-4 items-center flex-wrap">
              <div className="flex items-center gap-2">
                <Label htmlFor="role-filter">Role:</Label>
                <Select value={selectedRole} onValueChange={setSelectedRole}>
                  <SelectTrigger className="w-48">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Roles ({roles.length})</SelectItem>
                    {roles.map(role => {
                      const stats = getRolePermissionStats(role.id)
                      return (
                        <SelectItem key={role.id} value={role.id}>
                          {role.name} ({stats.assigned}/{stats.total})
                        </SelectItem>
                      )
                    })}
                  </SelectContent>
                </Select>
              </div>
              
              {/* Reset Permissions Button - Only show when a specific role is selected */}
              {selectedRole !== 'all' && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button 
                      variant="destructive" 
                      size="sm"
                      disabled={saving}
                    >
                      <RotateCcw className="mr-2 h-4 w-4" />
                      Reset Permissions
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Reset All Permissions?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This will delete all permissions for <strong>{roles.find(r => r.id === selectedRole)?.name}</strong> and set them to "No Access" (all false).
                        <br /><br />
                        This action cannot be undone. You will need to manually reconfigure permissions after reset.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => resetRolePermissions(selectedRole)}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        Yes, Reset Permissions
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
              <div className="flex items-center gap-2">
                <Label htmlFor="category-filter">Category:</Label>
                <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                  <SelectTrigger className="w-48">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    {getModuleCategories().map(category => (
                      <SelectItem key={category} value={category}>
                        {category}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button 
                variant="outline" 
                onClick={fetchData}
                size="sm"
              >
                <RefreshCw className="mr-2 h-4 w-4" />
                Refresh
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Permission Matrix */}
        <Card>
          <CardHeader>
            <CardTitle>Permission Matrix</CardTitle>
            <CardDescription>
              Manage permissions for {selectedRole === 'all' ? 'all roles' : roles.find(r => r.id === selectedRole)?.name} 
              {selectedCategory !== 'all' && ` in ${selectedCategory} category`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-48">Module</TableHead>
                    <TableHead>Category</TableHead>
                    {getFilteredRoles().map(role => (
                      <TableHead key={role.id} className="text-center min-w-32">
                        <div className="space-y-1">
                          <div className="font-medium">{role.name}</div>
                          <div className="flex justify-center space-x-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => bulkUpdateRole(role.id, 'canView', true)}
                              className="h-6 px-2 text-xs"
                            >
                              All View
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => bulkUpdateRole(role.id, 'canView', false)}
                              className="h-6 px-2 text-xs"
                            >
                              None
                            </Button>
                          </div>
                        </div>
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {getFilteredModules().map((module) => (
                    <TableRow key={module.id}>
                      <TableCell className="font-medium">{module.name}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{module.category}</Badge>
                      </TableCell>
                      {getFilteredRoles().map(role => {
                        const perm = permissions[role.id]?.[module.id] || {
                          roleId: role.id,
                          moduleId: module.id,
                          canView: false,
                          canCreate: false,
                          canUpdate: false,
                          canDelete: false
                        }
                        const hasAccess = hasAnyPermission(role.id, module.id)

                        return (
                          <TableCell key={`${role.id}-${module.id}`} className="text-center">
                            <div className="space-y-2">
                              {/* Access Toggle */}
                              <div className="flex items-center justify-center space-x-2">
                                <Switch
                                  checked={hasAccess}
                                  onCheckedChange={() => toggleRoleAccess(role.id, module.id, hasAccess)}
                                />
                                <span className="text-xs text-muted-foreground">
                                  {hasAccess ? 'Access' : 'No Access'}
                                </span>
                              </div>
                              
                              {/* Individual Permissions */}
                              {hasAccess && (
                                <div className="grid grid-cols-2 gap-1 text-xs">
                                  <div className="flex items-center space-x-1">
                                    <Checkbox
                                      checked={perm.canView}
                                      onCheckedChange={(checked: boolean) => 
                                        updatePermission(role.id, module.id, 'canView', checked)
                                      }
                                    />
                                    <Eye className="h-3 w-3" />
                                  </div>
                                  <div className="flex items-center space-x-1">
                                    <Checkbox
                                      checked={perm.canCreate}
                                      onCheckedChange={(checked: boolean) => 
                                        updatePermission(role.id, module.id, 'canCreate', checked)
                                      }
                                    />
                                    <span className="text-xs">+</span>
                                  </div>
                                  <div className="flex items-center space-x-1">
                                    <Checkbox
                                      checked={perm.canUpdate}
                                      onCheckedChange={(checked: boolean) => 
                                        updatePermission(role.id, module.id, 'canUpdate', checked)
                                      }
                                    />
                                    <Edit className="h-3 w-3" />
                                  </div>
                                  <div className="flex items-center space-x-1">
                                    <Checkbox
                                      checked={perm.canDelete}
                                      onCheckedChange={(checked: boolean) => 
                                        updatePermission(role.id, module.id, 'canDelete', checked)
                                      }
                                    />
                                    <Trash className="h-3 w-3" />
                                  </div>
                                </div>
                              )}
                            </div>
                          </TableCell>
                        )
                      })}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}