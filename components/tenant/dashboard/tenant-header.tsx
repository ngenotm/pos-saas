"use client"

import { useTenant } from "../tenant-provider"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { IconBuilding, IconAlertTriangle } from "@tabler/icons-react"

export function TenantHeader() {
  const { tenant, isLoading, error } = useTenant()

  if (isLoading) {
    return (
      <div className="flex items-center gap-3 p-4 border-b">
        <Skeleton className="h-8 w-8 rounded" />
        <div className="space-y-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-24" />
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center gap-3 p-4 border-b bg-destructive/10">
        <IconAlertTriangle className="h-5 w-5 text-destructive" />
        <div>
          <p className="font-medium text-destructive">Error loading tenant</p>
          <p className="text-sm text-muted-foreground">{error}</p>
        </div>
      </div>
    )
  }

  if (!tenant) return null

  return (
    <div className="flex items-center justify-between p-4 border-b bg-muted/30">
      <div className="flex items-center gap-3">
        <div className="flex items-center justify-center h-8 w-8 bg-primary text-primary-foreground rounded">
          <IconBuilding className="h-4 w-4" />
        </div>
        <div>
          <h2 className="font-semibold">{tenant.name}</h2>
          <p className="text-sm text-muted-foreground">
            {tenant.domain || `${tenant.slug}.pos-saas.com`}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Badge variant={tenant.isActive ? "default" : "secondary"}>
          {tenant.isActive ? "Active" : "Inactive"}
        </Badge>
        <Badge variant="outline">
          {tenant.plan}
        </Badge>
      </div>
    </div>
  )
}