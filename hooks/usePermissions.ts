'use client'

import { useState, useEffect, useCallback } from 'react'
import { UserPermissions, PermissionAction } from '@/types/permissions'

export function usePermissions() {
  const [permissions, setPermissions] = useState<UserPermissions | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchUserPermissions = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      
      const response = await fetch('/api/auth/permissions')
      if (!response.ok) {
        // If permissions API fails, provide fallback permissions instead of throwing
        console.warn(`Failed to fetch permissions: ${response.statusText}. Using fallback permissions.`)
        
        // Provide fallback permissions for essential functionality
        const fallbackPermissions = {
          roleId: 'fallback',
          roleName: 'Limited Access',
          permissions: {
            'dashboard': {
              canView: true,
              canCreate: false,
              canUpdate: false,
              canDelete: false
            },
            'employee-management': {
              canView: true,
              canCreate: false,
              canUpdate: false,
              canDelete: false
            }
          }
        }
        
        setPermissions(fallbackPermissions)
        return
      }
      
      const data = await response.json()
      
      // Validate the response structure
      if (data.success && data.permissions) {
        setPermissions(data.permissions)
      } else {
        throw new Error('Invalid permissions response format')
      }
    } catch (error) {
      console.error('Error fetching permissions:', error)
      setError(error instanceof Error ? error.message : 'Failed to fetch permissions')
      
      // Set minimal fallback permissions to prevent UI breaking
      setPermissions({
        roleId: 'error-fallback',
        roleName: 'Error - Limited Access',
        permissions: {
          'dashboard': {
            canView: true,
            canCreate: false,
            canUpdate: false,
            canDelete: false
          }
        }
      })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchUserPermissions()
  }, [fetchUserPermissions])

  const hasPermission = useCallback((moduleId: string, action: PermissionAction): boolean => {
    if (!permissions) return false
    
    const modulePermissions = permissions.permissions[moduleId]
    if (!modulePermissions) return false

    switch (action) {
      case 'view':
        return modulePermissions.canView
      case 'create':
        return modulePermissions.canCreate
      case 'update':
        return modulePermissions.canUpdate
      case 'delete':
        return modulePermissions.canDelete
      default:
        return false
    }
  }, [permissions])

  const hasAnyPermission = useCallback((moduleId: string): boolean => {
    if (!permissions) return false
    
    const modulePermissions = permissions.permissions[moduleId]
    if (!modulePermissions) return false

    return modulePermissions.canView || 
           modulePermissions.canCreate || 
           modulePermissions.canUpdate || 
           modulePermissions.canDelete
  }, [permissions])

  const canAccessModule = useCallback((moduleId: string): boolean => {
    return hasPermission(moduleId, 'view')
  }, [hasPermission])

  const hasMultiplePermissions = useCallback((
    moduleId: string, 
    actions: PermissionAction[], 
    requireAll: boolean = false
  ): boolean => {
    if (!permissions) return false
    
    if (requireAll) {
      return actions.every(action => hasPermission(moduleId, action))
    } else {
      return actions.some(action => hasPermission(moduleId, action))
    }
  }, [permissions, hasPermission])

  return {
    permissions,
    loading,
    error,
    hasPermission,
    hasAnyPermission,
    canAccessModule,
    hasMultiplePermissions,
    refetch: fetchUserPermissions
  }
}