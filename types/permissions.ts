export interface ModulePermission {
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
}

export interface UserPermissions {
  roleId: string
  roleName: string
  permissions: {
    [moduleId: string]: ModulePermission
  }
}

export interface PermissionCheck {
  moduleId: string
  action: 'view' | 'create' | 'update' | 'delete'
}

export type PermissionAction = 'view' | 'create' | 'update' | 'delete'

export interface Employee {
  id: string
  userId: string
  firstName: string
  lastName: string
  email: string
  phone?: string
  roleId?: string
  role?: {
    id: string
    name: string
    roleModules?: Array<{
      module: {
        id: string
        name: string
      }
      canRead: boolean
      canWrite: boolean
      canDelete: boolean
      canAdmin: boolean
    }>
  }
  hourlyRate?: number
  isActive: boolean
  hiredAt?: Date
  createdAt: Date
  updatedAt: Date
}