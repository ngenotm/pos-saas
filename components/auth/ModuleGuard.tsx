'use client'

import { ReactNode } from 'react'
import { usePermissions } from '@/hooks/usePermissions'

interface ModuleGuardProps {
  moduleId: string
  children: ReactNode
  fallback?: ReactNode
  loading?: ReactNode
}

export function ModuleGuard({ 
  moduleId, 
  children, 
  fallback = null,
  loading: loadingComponent = <div className="animate-pulse bg-gray-200 h-8 w-full rounded"></div>
}: ModuleGuardProps) {
  const { canAccessModule, loading } = usePermissions()

  if (loading) {
    return <>{loadingComponent}</>
  }

  if (!canAccessModule(moduleId)) {
    return <>{fallback}</>
  }

  return <>{children}</>
}