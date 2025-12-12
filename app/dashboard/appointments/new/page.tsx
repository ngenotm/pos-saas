"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { IconArrowLeft } from "@tabler/icons-react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"
import { AppointmentForm } from "@/components/tenant/appointments/appointment-form"

export default function NewAppointmentPage() {
  const router = useRouter()
  const [tenantId, setTenantId] = useState<string | null>(null)

  useEffect(() => {
    const fetchTenant = async () => {
      try {
        const response = await fetch("/api/tenant/current")
        if (response.ok) {
          const tenant = await response.json()
          setTenantId(tenant.id)
        } else {
          toast.error("Failed to load tenant information")
          router.push("/dashboard/appointments")
        }
      } catch (error) {
        console.error("Error loading tenant:", error)
        toast.error("Error loading tenant information")
        router.push("/dashboard/appointments")
      }
    }
    fetchTenant()
  }, [router])

  const handleSubmit = async (data: any) => {
    if (!tenantId) return
    try {
      const response = await fetch("/api/tenant/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })
      const result = await response.json()
      if (response.ok) {
        toast.success("Appointment created successfully!")
        router.push(`/dashboard/appointments/${result.id}`)
      } else {
        toast.error(result.error || "Failed to create appointment")
      }
    } catch (error) {
      console.error("Error creating appointment:", error)
      toast.error("Failed to create appointment")
    }
  }

  const handleCancel = () => {
    router.push("/dashboard/appointments")
  }

  if (!tenantId) {
    return (
      <ModuleGuard moduleId="appointments">
        <PermissionGuard moduleId="appointments" action="create">
          <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
            {/* Header Skeleton */}
            <div className="flex items-center gap-4">
              <div className="h-9 w-24 bg-muted rounded animate-pulse" />
              <div>
                <div className="h-9 w-56 bg-muted rounded animate-pulse mb-2" />
                <div className="h-4 w-72 bg-muted rounded animate-pulse" />
              </div>
            </div>

            {/* Form Card Skeleton */}
            <Card>
              <CardHeader>
                <div className="h-6 w-48 bg-muted rounded animate-pulse" />
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Customer & Date Section */}
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="space-y-2">
                    <div className="h-4 w-24 bg-muted rounded animate-pulse" />
                    <div className="h-10 w-full bg-muted rounded animate-pulse" />
                  </div>
                  <div className="space-y-2">
                    <div className="h-4 w-32 bg-muted rounded animate-pulse" />
                    <div className="h-10 w-full bg-muted rounded animate-pulse" />
                  </div>
                </div>

                {/* Time Section */}
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="space-y-2">
                    <div className="h-4 w-28 bg-muted rounded animate-pulse" />
                    <div className="h-10 w-full bg-muted rounded animate-pulse" />
                  </div>
                  <div className="space-y-2">
                    <div className="h-4 w-24 bg-muted rounded animate-pulse" />
                    <div className="h-10 w-full bg-muted rounded animate-pulse" />
                  </div>
                </div>

                {/* Service Section */}
                <div className="space-y-2">
                  <div className="h-4 w-20 bg-muted rounded animate-pulse" />
                  <div className="h-10 w-full bg-muted rounded animate-pulse" />
                </div>

                {/* Staff/Resource Section */}
                <div className="space-y-2">
                  <div className="h-4 w-32 bg-muted rounded animate-pulse" />
                  <div className="h-10 w-full bg-muted rounded animate-pulse" />
                </div>

                {/* Service Items Section */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="h-6 w-32 bg-muted rounded animate-pulse" />
                    <div className="h-10 w-32 bg-muted rounded animate-pulse" />
                  </div>
                  
                  {/* Items List */}
                  <div className="space-y-3 border rounded-lg p-4">
                    {[1, 2].map((i) => (
                      <div key={i} className="flex gap-4 items-center">
                        <div className="flex-1 h-10 bg-muted rounded animate-pulse" />
                        <div className="w-24 h-10 bg-muted rounded animate-pulse" />
                        <div className="w-24 h-10 bg-muted rounded animate-pulse" />
                        <div className="w-10 h-10 bg-muted rounded animate-pulse" />
                      </div>
                    ))}
                  </div>

                  {/* Total */}
                  <div className="flex justify-end">
                    <div className="space-y-2 w-64">
                      <div className="flex justify-between">
                        <div className="h-4 w-20 bg-muted rounded animate-pulse" />
                        <div className="h-4 w-24 bg-muted rounded animate-pulse" />
                      </div>
                      <div className="flex justify-between">
                        <div className="h-5 w-16 bg-muted rounded animate-pulse" />
                        <div className="h-5 w-28 bg-muted rounded animate-pulse" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Notes Section */}
                <div className="space-y-2">
                  <div className="h-4 w-16 bg-muted rounded animate-pulse" />
                  <div className="h-24 w-full bg-muted rounded animate-pulse" />
                </div>

                {/* Status Section */}
                <div className="space-y-2">
                  <div className="h-4 w-20 bg-muted rounded animate-pulse" />
                  <div className="h-10 w-full bg-muted rounded animate-pulse" />
                </div>

                {/* Action Buttons */}
                <div className="flex justify-end gap-4">
                  <div className="h-10 w-24 bg-muted rounded animate-pulse" />
                  <div className="h-10 w-40 bg-muted rounded animate-pulse" />
                </div>
              </CardContent>
            </Card>

            {/* Loading indicator */}
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              <span className="ml-2 text-muted-foreground">Loading appointment form...</span>
            </div>
          </div>
        </PermissionGuard>
      </ModuleGuard>
    )
  }

  return (
    <ModuleGuard moduleId="appointments">
      <PermissionGuard moduleId="appointments" action="create">
        <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/dashboard/appointments">
                <IconArrowLeft className="mr-2 h-4 w-4" />
                Back
              </Link>
            </Button>
            <div>
              <h1 className="text-3xl font-bold tracking-tight">New Appointment</h1>
              <p className="text-muted-foreground">Create a new appointment booking</p>
            </div>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Appointment Details</CardTitle>
            </CardHeader>
            <CardContent>
              <AppointmentForm onSubmit={handleSubmit} onCancel={handleCancel} tenantId={tenantId} />
            </CardContent>
          </Card>
        </div>
      </PermissionGuard>
    </ModuleGuard>
  )
}
