"use client"

import { useEffect, useState } from 'react'
import { usePermissions } from '@/hooks/usePermissions'
import { useSession } from 'next-auth/react'

export function PermissionChecker() {
  const { data: session, status: sessionStatus } = useSession()
  const { permissions, loading, error, hasPermission, hasMultiplePermissions } = usePermissions()
  const [apiTest, setApiTest] = useState<any>(null)
  const [apiError, setApiError] = useState<string | null>(null)

  // Test direct API call
  useEffect(() => {
    const testPermissionAPI = async () => {
      try {
        const response = await fetch('/api/auth/permissions')
        if (response.ok) {
          const data = await response.json()
          setApiTest(data)
        } else {
          const error = await response.json()
          setApiError(`API Error: ${response.status} - ${error.error || response.statusText}`)
        }
      } catch (err: any) {
        setApiError(`Network Error: ${err.message}`)
      }
    }

    if (sessionStatus === 'authenticated') {
      testPermissionAPI()
    }
  }, [sessionStatus])

  const modules = [
    'dashboard',
    'employee-management',
    'role-management',
    'product-management',
    'inventory-management',
    'customer-management',
    'order-management',
    'store-management',
    'promotion-management',
    'reports-analytics',
    'settings',
    'api-tokens'
  ]

  const actions = ['view', 'create', 'update', 'delete'] as const

  return (
    <div className="space-y-4 p-4 border rounded-lg bg-slate-50">
      <h3 className="font-bold text-lg">🔒 Permission System Checker</h3>
      
      {/* Session Status */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-3 border rounded bg-white">
          <h4 className="font-semibold mb-2">Session Status</h4>
          <div className="text-sm space-y-1">
            <p><strong>Status:</strong> <span className={sessionStatus === 'authenticated' ? 'text-green-600' : 'text-red-600'}>{sessionStatus}</span></p>
            {session?.user && (
              <>
                <p><strong>User ID:</strong> {session.user.id}</p>
                <p><strong>Email:</strong> {session.user.email}</p>
                <p><strong>Tenant ID:</strong> {session.user.tenantId || 'Not set'}</p>
              </>
            )}
          </div>
        </div>

        {/* Permissions Hook Status */}
        <div className="p-3 border rounded bg-white">
          <h4 className="font-semibold mb-2">Permissions Hook</h4>
          <div className="text-sm space-y-1">
            <p><strong>Loading:</strong> <span className={loading ? 'text-yellow-600' : 'text-green-600'}>{loading ? 'Yes' : 'No'}</span></p>
            <p><strong>Error:</strong> <span className={error ? 'text-red-600' : 'text-green-600'}>{error || 'None'}</span></p>
            <p><strong>Role:</strong> {permissions?.roleName || 'No role'}</p>
            <p><strong>Role ID:</strong> {permissions?.roleId || 'No role ID'}</p>
          </div>
        </div>
      </div>

      {/* API Test Results */}
      <div className="p-3 border rounded bg-white">
        <h4 className="font-semibold mb-2">Direct API Test</h4>
        {apiError ? (
          <div className="text-red-600 text-sm">{apiError}</div>
        ) : apiTest ? (
          <div className="text-sm">
            <p className="text-green-600">✅ API Working</p>
            <pre className="mt-2 text-xs bg-gray-100 p-2 rounded overflow-auto">
              {JSON.stringify(apiTest, null, 2)}
            </pre>
          </div>
        ) : (
          <p className="text-yellow-600">Testing API...</p>
        )}
      </div>

      {/* Permissions Matrix */}
      {permissions && (
        <div className="p-3 border rounded bg-white">
          <h4 className="font-semibold mb-2">Permission Matrix</h4>
          <div className="overflow-auto">
            <table className="w-full text-xs border-collapse border border-gray-300">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-gray-300 p-1 text-left">Module</th>
                  <th className="border border-gray-300 p-1">View</th>
                  <th className="border border-gray-300 p-1">Create</th>
                  <th className="border border-gray-300 p-1">Update</th>
                  <th className="border border-gray-300 p-1">Delete</th>
                </tr>
              </thead>
              <tbody>
                {modules.map(module => (
                  <tr key={module}>
                    <td className="border border-gray-300 p-1 font-medium">{module}</td>
                    {actions.map(action => (
                      <td key={action} className="border border-gray-300 p-1 text-center">
                        <span className={
                          hasPermission(module, action) 
                            ? 'text-green-600 font-bold' 
                            : 'text-red-600'
                        }>
                          {hasPermission(module, action) ? '✅' : '❌'}
                        </span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Permission Test Functions */}
      <div className="p-3 border rounded bg-white">
        <h4 className="font-semibold mb-2">Permission Function Tests</h4>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <p><strong>Can view dashboard:</strong> <span className={hasPermission('dashboard', 'view') ? 'text-green-600' : 'text-red-600'}>{hasPermission('dashboard', 'view') ? '✅' : '❌'}</span></p>
          <p><strong>Can create employees:</strong> <span className={hasPermission('employee-management', 'create') ? 'text-green-600' : 'text-red-600'}>{hasPermission('employee-management', 'create') ? '✅' : '❌'}</span></p>
          <p><strong>Can update employees:</strong> <span className={hasPermission('employee-management', 'update') ? 'text-green-600' : 'text-red-600'}>{hasPermission('employee-management', 'update') ? '✅' : '❌'}</span></p>
          <p><strong>Can delete employees:</strong> <span className={hasPermission('employee-management', 'delete') ? 'text-green-600' : 'text-red-600'}>{hasPermission('employee-management', 'delete') ? '✅' : '❌'}</span></p>
          <p><strong>Has any employee perm:</strong> <span className={hasMultiplePermissions('employee-management', ['view', 'create', 'update']) ? 'text-green-600' : 'text-red-600'}>{hasMultiplePermissions('employee-management', ['view', 'create', 'update']) ? '✅' : '❌'}</span></p>
          <p><strong>Can manage roles:</strong> <span className={hasPermission('role-management', 'view') ? 'text-green-600' : 'text-red-600'}>{hasPermission('role-management', 'view') ? '✅' : '❌'}</span></p>
        </div>
      </div>
    </div>
  )
}