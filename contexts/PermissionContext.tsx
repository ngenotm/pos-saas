'use client'

import { createContext, useContext, ReactNode } from 'react'
import { usePermissions } from '@/hooks/usePermissions'
import { UserPermissions, PermissionAction } from '@/types/permissions'

interface PermissionContextType {
  permissions: UserPermissions | null
  loading: boolean
  error: string | null
  hasPermission: (moduleId: string, action: PermissionAction) => boolean
  hasAnyPermission: (moduleId: string) => boolean
  canAccessModule: (moduleId: string) => boolean
  hasMultiplePermissions: (moduleId: string, actions: PermissionAction[], requireAll?: boolean) => boolean
  refetch: () => void
}

const PermissionContext = createContext<PermissionContextType | undefined>(undefined)

export function PermissionProvider({ children }: { children: ReactNode }) {
  const permissionData = usePermissions()

  return (
    <PermissionContext.Provider value={permissionData}>
      {children}
    </PermissionContext.Provider>
  )
}

export function usePermissionContext() {
  const context = useContext(PermissionContext)
  if (context === undefined) {
    throw new Error('usePermissionContext must be used within a PermissionProvider')
  }
  return context
}

// Export individual permission hooks for convenience
export function useHasPermission() {
  const { hasPermission } = usePermissionContext()
  return hasPermission
}

export function useCanAccessModule() {
  const { canAccessModule } = usePermissionContext()
  return canAccessModule
}

export function useUserRole() {
  const { permissions } = usePermissionContext()
  return {
    roleId: permissions?.roleId || null,
    roleName: permissions?.roleName || null
  }
}