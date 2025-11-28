"use client"

import { useSession } from "next-auth/react"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"

export default function DebugPage() {
  const { data: session, status } = useSession()
  const [tenantData, setTenantData] = useState<any>(null)
  const [tenantError, setTenantError] = useState<string>("")
  const [loading, setLoading] = useState(false)

  const fetchTenant = async () => {
    setLoading(true)
    setTenantError("")
    try {
      const response = await fetch("/api/tenant/current")
      const data = await response.json()
      
      if (response.ok) {
        setTenantData(data)
      } else {
        setTenantError(`Error ${response.status}: ${data.error || 'Unknown error'}`)
      }
    } catch (error: any) {
      setTenantError(`Exception: ${error.message}`)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (session?.user?.id) {
      fetchTenant()
    }
  }, [session])

  return (
    <div className="container mx-auto py-6 space-y-6">
      <h1 className="text-3xl font-bold">Debug Info</h1>
      
      <div className="space-y-4">
        {/* Session Status */}
        <div className="rounded-lg border p-4">
          <h2 className="font-semibold mb-2">Session Status</h2>
          <div className="space-y-1 text-sm">
            <p><strong>Status:</strong> {status}</p>
            {status === "loading" && <p className="text-yellow-600">Loading session...</p>}
            {status === "unauthenticated" && (
              <div className="space-y-2">
                <p className="text-red-600">Not logged in!</p>
                <Button onClick={() => window.location.href = '/login'}>
                  Go to Login
                </Button>
              </div>
            )}
            {status === "authenticated" && (
              <div className="space-y-1">
                <p className="text-green-600">✓ Authenticated</p>
                <p><strong>User ID:</strong> {session.user.id}</p>
                <p><strong>Email:</strong> {session.user.email}</p>
                <p><strong>Name:</strong> {session.user.name}</p>
                <p><strong>Role:</strong> {session.user.role}</p>
              </div>
            )}
          </div>
        </div>

        {/* Tenant Data */}
        {status === "authenticated" && (
          <div className="rounded-lg border p-4">
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-semibold">Tenant Data</h2>
              <Button size="sm" onClick={fetchTenant} disabled={loading}>
                {loading ? "Loading..." : "Refresh"}
              </Button>
            </div>
            
            {tenantError && (
              <div className="bg-red-50 border border-red-200 rounded p-3 mb-2">
                <p className="text-red-600 text-sm">{tenantError}</p>
              </div>
            )}
            
            {tenantData && (
              <div className="space-y-1 text-sm">
                <p className="text-green-600">✓ Tenant found</p>
                <p><strong>ID:</strong> {tenantData.id}</p>
                <p><strong>Name:</strong> {tenantData.name}</p>
                <p><strong>Slug:</strong> {tenantData.slug}</p>
                <p><strong>Role:</strong> {tenantData.role}</p>
                <p><strong>Status:</strong> {tenantData.status}</p>
                {tenantData.subscription && (
                  <p><strong>Plan:</strong> {tenantData.subscription.plan}</p>
                )}
              </div>
            )}
          </div>
        )}

        {/* API Test */}
        {status === "authenticated" && (
          <div className="rounded-lg border p-4">
            <h2 className="font-semibold mb-2">Quick Actions</h2>
            <div className="flex gap-2">
              <Button onClick={() => window.location.href = '/dashboard/customers'}>
                Go to Customers Page
              </Button>
              <Button variant="outline" onClick={() => window.location.href = '/dashboard'}>
                Go to Dashboard
              </Button>
            </div>
          </div>
        )}

        {/* Raw Session Data */}
        {status === "authenticated" && (
          <div className="rounded-lg border p-4">
            <h2 className="font-semibold mb-2">Raw Session Data</h2>
            <pre className="bg-gray-100 p-3 rounded text-xs overflow-auto">
              {JSON.stringify(session, null, 2)}
            </pre>
          </div>
        )}

        {/* Raw Tenant Data */}
        {tenantData && (
          <div className="rounded-lg border p-4">
            <h2 className="font-semibold mb-2">Raw Tenant Data</h2>
            <pre className="bg-gray-100 p-3 rounded text-xs overflow-auto">
              {JSON.stringify(tenantData, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  )
}
