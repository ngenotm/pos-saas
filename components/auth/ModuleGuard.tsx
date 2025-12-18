'use client'

import { ReactNode } from 'react'
import { usePermissions } from '@/hooks/usePermissions'
import { AlertCircle } from 'lucide-react'

interface ModuleGuardProps {
  moduleId: string
  children: ReactNode
  fallback?: ReactNode
  loading?: ReactNode
}

export function ModuleGuard({ 
  moduleId, 
  children, 
  fallback,
  loading: loadingComponent = <div className="animate-pulse bg-gray-200 h-8 w-full rounded"></div>
}: ModuleGuardProps) {
  const { canAccessModule, loading, permissions, error } = usePermissions()

  if (loading) {
    return <>{loadingComponent}</>
  }

  const hasAccess = canAccessModule(moduleId)

  if (!hasAccess) {
    // If fallback is explicitly provided, use it
    if (fallback !== undefined) {
      return <>{fallback}</>
    }
    
    // Otherwise show a proper access denied message
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] p-8">
        <AlertCircle className="h-12 w-12 text-muted-foreground mb-4" />
        <h2 className="text-2xl font-semibold mb-2">Access Denied</h2>
        <p className="text-muted-foreground text-center max-w-md">
          You don't have permission to access this module. Please contact your administrator.
        </p>
      </div>
    )
  }

  return <>{children}</>
}