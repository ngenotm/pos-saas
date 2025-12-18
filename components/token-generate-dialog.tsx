'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { AlertCircle, Loader2 } from 'lucide-react'

interface TokenGenerateDialogProps {
  open: boolean
  onClose: () => void
  onTokenGenerated: (token: any) => void
}

export function TokenGenerateDialog({ open, onClose, onTokenGenerated }: TokenGenerateDialogProps) {
  const [name, setName] = useState('')
  const [scope, setScope] = useState('sync:read')
  const [expiresInDays, setExpiresInDays] = useState('365')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!name.trim()) {
      setError('Token name is required')
      return
    }

    try {
      setLoading(true)
      setError(null)

      const response = await fetch('/api/tenant/tokens', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: name.trim(),
          scope,
          expiresInDays: expiresInDays === 'never' ? undefined : parseInt(expiresInDays),
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to generate token')
      }

      const data = await response.json()
      
      // Reset form
      setName('')
      setScope('sync:read')
      setExpiresInDays('365')
      
      // Pass token to parent
      onTokenGenerated(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate token')
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    if (!loading) {
      setName('')
      setScope('sync:read')
      setExpiresInDays('365')
      setError(null)
      onClose()
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Generate New API Token</DialogTitle>
            <DialogDescription>
              Create a new API token for external integrations. The token will only be shown once.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {error && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <Label htmlFor="name">
                Token Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="name"
                placeholder="e.g., POS Terminal 1, Mobile App Store 2"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={loading}
                required
              />
              <p className="text-xs text-muted-foreground">
                A descriptive name to identify where this token is used
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="scope">Permissions Scope</Label>
              <Select value={scope} onValueChange={setScope} disabled={loading}>
                <SelectTrigger id="scope">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sync:read">
                    <div>
                      <div className="font-medium">sync:read</div>
                      <div className="text-xs text-muted-foreground">
                        Read master data (categories, products, customers)
                      </div>
                    </div>
                  </SelectItem>
                  <SelectItem value="sync:write">
                    <div>
                      <div className="font-medium">sync:write</div>
                      <div className="text-xs text-muted-foreground">
                        Write sync data back to system
                      </div>
                    </div>
                  </SelectItem>
                  <SelectItem value="orders:read">
                    <div>
                      <div className="font-medium">orders:read</div>
                      <div className="text-xs text-muted-foreground">
                        Read orders
                      </div>
                    </div>
                  </SelectItem>
                  <SelectItem value="orders:create">
                    <div>
                      <div className="font-medium">orders:create</div>
                      <div className="text-xs text-muted-foreground">
                        Create new orders
                      </div>
                    </div>
                  </SelectItem>
                  <SelectItem value="*">
                    <div>
                      <div className="font-medium text-destructive">* (Full Access)</div>
                      <div className="text-xs text-muted-foreground">
                        All permissions - use with caution
                      </div>
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                The permissions this token will have
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="expiry">Expiration</Label>
              <Select value={expiresInDays} onValueChange={setExpiresInDays} disabled={loading}>
                <SelectTrigger id="expiry">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="30">30 days</SelectItem>
                  <SelectItem value="90">90 days</SelectItem>
                  <SelectItem value="180">180 days</SelectItem>
                  <SelectItem value="365">1 year (recommended)</SelectItem>
                  <SelectItem value="730">2 years</SelectItem>
                  <SelectItem value="never">Never expires</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                When this token should expire for security
              </p>
            </div>

            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription className="text-xs">
                <strong>Important:</strong> The token will only be shown once after generation. 
                Make sure to copy and save it securely before closing the dialog.
              </AlertDescription>
            </Alert>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleClose} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                'Generate Token'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
