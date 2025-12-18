import { ComponentType } from 'react'
import { ModuleGuard } from './ModuleGuard'
import { PermissionGuard } from './PermissionGuard'
import { PermissionAction } from '@/types/permissions'

interface WithModulePermissionOptions {
  moduleId: string
  fallback?: React.ReactNode
}

interface WithActionPermissionOptions extends WithModulePermissionOptions {
  action?: PermissionAction | PermissionAction[]
  requireAll?: boolean
}

export function withModulePermission<P extends object>(
  Component: ComponentType<P>,
  options: WithModulePermissionOptions
) {
  const WrappedComponent = (props: P) => {
    return (
      <ModuleGuard 
        moduleId={options.moduleId} 
        fallback={options.fallback || <div className="text-center py-4 text-gray-500">Access Denied</div>}
      >
        <Component {...props} />
      </ModuleGuard>
    )
  }

  WrappedComponent.displayName = `withModulePermission(${Component.displayName || Component.name})`
  
  return WrappedComponent
}

export function withActionPermission<P extends object>(
  Component: ComponentType<P>,
  options: WithActionPermissionOptions
) {
  const WrappedComponent = (props: P) => {
    return (
      <PermissionGuard 
        moduleId={options.moduleId}
        action={options.action}
        requireAll={options.requireAll}
        fallback={options.fallback || <div className="text-center py-4 text-gray-500">Access Denied</div>}
      >
        <Component {...props} />
      </PermissionGuard>
    )
  }

  WrappedComponent.displayName = `withActionPermission(${Component.displayName || Component.name})`
  
  return WrappedComponent
}