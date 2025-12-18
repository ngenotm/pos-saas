"use client"

import { useEffect, useState } from 'react'

export function SessionDebugger() {
  const [sessionData, setSessionData] = useState<any>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const testSession = async () => {
      try {
        setLoading(true)
        setError(null)
        
        // Test 1: Direct fetch to session endpoint
        console.log('🔍 Testing direct fetch to /api/auth/session...')
        const response = await fetch('/api/auth/session')
        console.log('📊 Response status:', response.status)
        console.log('📊 Response headers:', Object.fromEntries(response.headers))
        
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`)
        }
        
        const data = await response.json()
        console.log('✅ Session data received:', data)
        setSessionData(data)
        
      } catch (err: any) {
        console.error('❌ Session fetch failed:', err)
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    testSession()
  }, [])

  if (loading) {
    return (
      <div className="p-4 border rounded-lg bg-blue-50">
        <h3 className="font-bold text-blue-800">🔍 Session Diagnostics</h3>
        <p>Testing session endpoint...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-4 border rounded-lg bg-red-50">
        <h3 className="font-bold text-red-800">❌ Session Error Detected</h3>
        <p className="text-red-600">Error: {error}</p>
        <div className="mt-2 text-sm text-red-500">
          <p>This indicates a client-side networking issue.</p>
          <p>Try: Hard refresh (Ctrl+F5), clear cache, or use incognito mode.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-4 border rounded-lg bg-green-50">
      <h3 className="font-bold text-green-800">✅ Session Working</h3>
      <p className="text-green-600">Session endpoint is accessible from client</p>
      <pre className="mt-2 text-xs bg-green-100 p-2 rounded">
        {JSON.stringify(sessionData, null, 2)}
      </pre>
    </div>
  )
}