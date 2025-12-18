"use client"

import { createContext, useContext, useEffect, useState, ReactNode } from "react"

interface TenantInfo {
  id: string
  name: string
  slug: string
  domain?: string
  isActive: boolean
  plan: string
  features: Record<string, any>
}

interface TenantContextType {
  tenant: TenantInfo | null
  isLoading: boolean
  error: string | null
  refreshTenant: () => Promise<void>
}

const TenantContext = createContext<TenantContextType | undefined>(undefined)

export function useTenant() {
  const context = useContext(TenantContext)
  if (context === undefined) {
    throw new Error('useTenant must be used within a TenantProvider')
  }
  return context
}

interface TenantProviderProps {
  children: ReactNode
  tenantId?: string
}

export function TenantProvider({ children, tenantId }: TenantProviderProps) {
  const [tenant, setTenant] = useState<TenantInfo | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchTenant = async () => {
    if (!tenantId) {
      setIsLoading(false)
      return
    }

    try {
      setIsLoading(true)
      setError(null)
      const response = await fetch(`/api/tenant/current?tenantId=${tenantId}`)
      
      if (!response.ok) {
        throw new Error('Failed to fetch tenant information')
      }

      const data = await response.json()
      setTenant(data.tenant)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error occurred')
    } finally {
      setIsLoading(false)
    }
  }

  const refreshTenant = async () => {
    await fetchTenant()
  }

  useEffect(() => {
    fetchTenant()
  }, [tenantId])

  return (
    <TenantContext.Provider value={{ tenant, isLoading, error, refreshTenant }}>
      {children}
    </TenantContext.Provider>
  )
}