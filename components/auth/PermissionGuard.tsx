'use client'

import { ReactNode } from 'react'
import { usePermissions } from '@/hooks/usePermissions'
import { PermissionAction } from '@/types/permissions'

interface PermissionGuardProps {
  moduleId: string
  action?: PermissionAction | PermissionAction[]
  children: ReactNode
  fallback?: ReactNode
  requireAll?: boolean
  loading?: ReactNode
}

export function PermissionGuard({ 
  moduleId, 
  action = 'view', 
  children, 
  fallback = null,
  requireAll = false,
  loading: loadingComponent = <div className="animate-pulse bg-gray-200 h-8 w-24 rounded"></div>
}: PermissionGuardProps) {
  const { hasPermission, hasMultiplePermissions, loading, permissions } = usePermissions()

  if (loading) {
    return <>{loadingComponent}</>
  }

  let hasAccess = false

  if (Array.isArray(action)) {
    hasAccess = hasMultiplePermissions(moduleId, action, requireAll)
  } else {
    hasAccess = hasPermission(moduleId, action)
  }

  if (!hasAccess) {
    return <>{fallback}</>
  }

  return <>{children}</>
}