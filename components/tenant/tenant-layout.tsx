"use client"

import { ReactNode } from "react"
import { TenantProvider } from "./tenant-provider"
import { TenantHeader } from "./dashboard/tenant-header"
import { OrderSubscriptionWarning } from "./orders/order-subscription-warning"

interface TenantLayoutProps {
  children: ReactNode
  tenantId?: string
  showSubscriptionWarning?: boolean
  showTenantHeader?: boolean
}

export function TenantLayout({ 
  children, 
  tenantId, 
  showSubscriptionWarning = false,
  showTenantHeader = true
}: TenantLayoutProps) {
  return (
    <TenantProvider tenantId={tenantId}>
      <div className="min-h-screen bg-background">
        {showTenantHeader && <TenantHeader />}
        
        {showSubscriptionWarning && tenantId && (
          <div className="container mx-auto px-4 py-4">
            <OrderSubscriptionWarning tenantId={tenantId} />
          </div>
        )}
        
        <main className={showTenantHeader ? "pt-0" : "pt-4"}>
          {children}
        </main>
      </div>
    </TenantProvider>
  )
}