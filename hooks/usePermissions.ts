'use client'

import { useCallback } from 'react'
import { PermissionAction } from '@/types/permissions'
import { usePermissionsContext } from '@/components/auth/PermissionsProvider'

export function usePermissions() {
  const { permissions, loading, error, refetch } = usePermissionsContext()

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
    refetch
  }
}