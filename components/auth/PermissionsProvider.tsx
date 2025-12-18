'use client'

import { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import { UserPermissions } from '@/types/permissions'

interface PermissionsContextValue {
  permissions: UserPermissions | null
  loading: boolean
  error: string | null
  refetch: () => Promise<void>
}

const PermissionsContext = createContext<PermissionsContextValue | undefined>(undefined)

export function PermissionsProvider({ children }: { children: ReactNode }) {
  const [permissions, setPermissions] = useState<UserPermissions | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchUserPermissions = async () => {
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
            'products': {
              canView: true,
              canCreate: true,
              canUpdate: true,
              canDelete: true
            },
            'inventory': {
              canView: true,
              canCreate: true,
              canUpdate: true,
              canDelete: true
            },
            'orders': {
              canView: true,
              canCreate: true,
              canUpdate: true,
              canDelete: true
            },
            'customers': {
              canView: true,
              canCreate: true,
              canUpdate: true,
              canDelete: true
            },
            'employees': {
              canView: true,
              canCreate: true,
              canUpdate: true,
              canDelete: false
            },
            'suppliers': {
              canView: true,
              canCreate: true,
              canUpdate: true,
              canDelete: true
            },
            'bills': {
              canView: true,
              canCreate: true,
              canUpdate: true,
              canDelete: true
            },
            'purchase-orders': {
              canView: true,
              canCreate: true,
              canUpdate: true,
              canDelete: true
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
          },
          'products': {
            canView: true,
            canCreate: true,
            canUpdate: true,
            canDelete: true
          },
          'inventory': {
            canView: true,
            canCreate: true,
            canUpdate: true,
            canDelete: true
          },
          'orders': {
            canView: true,
            canCreate: true,
            canUpdate: true,
            canDelete: true
          },
          'customers': {
            canView: true,
            canCreate: true,
            canUpdate: true,
            canDelete: true
          },
          'suppliers': {
            canView: true,
            canCreate: true,
            canUpdate: true,
            canDelete: true
          },
          'bills': {
            canView: true,
            canCreate: true,
            canUpdate: true,
            canDelete: true
          },
          'purchase-orders': {
            canView: true,
            canCreate: true,
            canUpdate: true,
            canDelete: true
          }
        }
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchUserPermissions()
  }, [])

  return (
    <PermissionsContext.Provider value={{ permissions, loading, error, refetch: fetchUserPermissions }}>
      {children}
    </PermissionsContext.Provider>
  )
}

export function usePermissionsContext() {
  const context = useContext(PermissionsContext)
  if (context === undefined) {
    throw new Error('usePermissionsContext must be used within a PermissionsProvider')
  }
  return context
}
