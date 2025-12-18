'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import { Key, Plus, Trash2, AlertCircle, Copy, CheckCircle2, Clock, Shield } from 'lucide-react'
import { TokenGenerateDialog } from '@/components/token-generate-dialog'
import { TokenDisplayDialog } from '@/components/token-display-dialog'

interface ApiToken {
  id: string
  name: string
  scope: string
  expiresAt: string | null
  lastUsedAt: string | null
  createdAt: string
  createdBy: {
    name: string | null
    email: string
  }
  isExpired: boolean
}

interface GeneratedToken {
  id: string
  name: string
  token: string
  scope: string
  expiresAt: string | null
  createdAt: string
}

export default function ApiTokensPage() {
  const router = useRouter()
  const [tokens, setTokens] = useState<ApiToken[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showGenerateDialog, setShowGenerateDialog] = useState(false)
  const [generatedToken, setGeneratedToken] = useState<GeneratedToken | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  useEffect(() => {
    fetchTokens()
  }, [])

  const fetchTokens = async () => {
    try {
      setLoading(true)
      setError(null)
      const response = await fetch('/api/tenant/tokens')
      
      if (!response.ok) {
        throw new Error('Failed to fetch tokens')
      }
      
      const data = await response.json()
      setTokens(data.tokens)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load tokens')
    } finally {
      setLoading(false)
    }
  }

  const handleTokenGenerated = (token: GeneratedToken) => {
    setGeneratedToken(token)
    setShowGenerateDialog(false)
    fetchTokens() // Refresh the list
  }

  const handleDeleteToken = async (tokenId: string) => {
    if (!confirm('Are you sure you want to revoke this token? This action cannot be undone.')) {
      return
    }

    try {
      setDeletingId(tokenId)
      const response = await fetch(`/api/tenant/tokens/${tokenId}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        throw new Error('Failed to revoke token')
      }

      // Remove from list
      setTokens(tokens.filter(t => t.id !== tokenId))
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to revoke token')
    } finally {
      setDeletingId(null)
    }
  }

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'Never'
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const getScopeColor = (scope: string) => {
    if (scope === '*') return 'destructive'
    if (scope.includes('write')) return 'default'
    return 'secondary'
  }

  return (
    <div className="container mx-auto py-8 px-4 max-w-6xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Key className="w-8 h-8" />
            API Tokens
          </h1>
          <p className="text-muted-foreground mt-1">
            Manage API tokens for external integrations like POS devices and mobile apps
          </p>
        </div>
        <Button onClick={() => setShowGenerateDialog(true)} size="lg">
          <Plus className="w-4 h-4 mr-2" />
          Generate Token
        </Button>
      </div>

      <Alert className="mb-6">
        <Shield className="h-4 w-4" />
        <AlertDescription>
          API tokens allow external systems to authenticate without user sessions. Keep them secure and never commit them to version control.
        </AlertDescription>
      </Alert>

      {error && (
        <Alert variant="destructive" className="mb-6">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Active Tokens</CardTitle>
          <CardDescription>
            {tokens.length} {tokens.length === 1 ? 'token' : 'tokens'} configured
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex-1">
                    <Skeleton className="h-5 w-48 mb-2" />
                    <Skeleton className="h-4 w-64" />
                  </div>
                  <Skeleton className="h-9 w-20" />
                </div>
              ))}
            </div>
          ) : tokens.length === 0 ? (
            <div className="text-center py-12">
              <Key className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">No API tokens yet</h3>
              <p className="text-muted-foreground mb-4">
                Generate your first API token to enable external integrations
              </p>
              <Button onClick={() => setShowGenerateDialog(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Generate Token
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {tokens.map((token) => (
                <div
                  key={token.id}
                  className={`flex items-start justify-between p-4 border rounded-lg transition-colors ${
                    token.isExpired ? 'bg-destructive/5 border-destructive/20' : 'hover:bg-accent/50'
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <h3 className="font-semibold text-lg">{token.name}</h3>
                      {token.isExpired && (
                        <Badge variant="destructive">Expired</Badge>
                      )}
                      <Badge variant={getScopeColor(token.scope)}>
                        {token.scope}
                      </Badge>
                    </div>
                    
                    <div className="space-y-1 text-sm text-muted-foreground">
                      <div className="flex items-center gap-2">
                        <Clock className="w-3 h-3" />
                        <span>Created {formatDate(token.createdAt)} by {token.createdBy.name || token.createdBy.email}</span>
                      </div>
                      
                      {token.lastUsedAt && (
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Last used {formatDate(token.lastUsedAt)}</span>
                        </div>
                      )}
                      
                      {token.expiresAt && (
                        <div className="flex items-center gap-2">
                          <AlertCircle className="w-3 h-3" />
                          <span>
                            {token.isExpired ? 'Expired' : 'Expires'} {formatDate(token.expiresAt)}
                          </span>
                        </div>
                      )}
                      
                      {!token.expiresAt && (
                        <div className="flex items-center gap-2">
                          <AlertCircle className="w-3 h-3" />
                          <span>Never expires</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => handleDeleteToken(token.id)}
                    disabled={deletingId === token.id}
                  >
                    <Trash2 className="w-4 h-4 mr-2" />
                    {deletingId === token.id ? 'Revoking...' : 'Revoke'}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <TokenGenerateDialog
        open={showGenerateDialog}
        onClose={() => setShowGenerateDialog(false)}
        onTokenGenerated={handleTokenGenerated}
      />

      <TokenDisplayDialog
        token={generatedToken}
        onClose={() => setGeneratedToken(null)}
      />
    </div>
  )
}
