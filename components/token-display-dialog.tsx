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
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Copy, CheckCircle2, AlertTriangle, Key } from 'lucide-react'

interface TokenDisplayDialogProps {
  token: {
    id: string
    name: string
    token: string
    scope: string
    expiresAt: string | null
    createdAt: string
  } | null
  onClose: () => void
}

export function TokenDisplayDialog({ token, onClose }: TokenDisplayDialogProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    if (token?.token) {
      await navigator.clipboard.writeText(token.token)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'Never'
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  }

  if (!token) return null

  return (
    <Dialog open={!!token} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Key className="w-5 h-5" />
            API Token Generated Successfully
          </DialogTitle>
          <DialogDescription>
            Save this token now - you won't be able to see it again!
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription className="font-medium">
              This is the only time you'll see this token. Copy it now and store it securely.
            </AlertDescription>
          </Alert>

          <div className="space-y-3">
            <div>
              <div className="text-sm font-medium text-muted-foreground mb-1">Token Name</div>
              <div className="font-semibold text-lg">{token.name}</div>
            </div>

            <div>
              <div className="text-sm font-medium text-muted-foreground mb-1">Scope</div>
              <Badge variant={token.scope === '*' ? 'destructive' : 'default'}>
                {token.scope}
              </Badge>
            </div>

            {token.expiresAt && (
              <div>
                <div className="text-sm font-medium text-muted-foreground mb-1">Expires</div>
                <div className="text-sm">{formatDate(token.expiresAt)}</div>
              </div>
            )}

            <div>
              <div className="text-sm font-medium text-muted-foreground mb-2">Your API Token</div>
              <div className="relative">
                <div className="bg-muted p-4 rounded-lg border-2 border-primary/20 font-mono text-sm break-all select-all">
                  {token.token}
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  className="absolute top-2 right-2"
                  onClick={handleCopy}
                >
                  {copied ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 mr-2" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 mr-2" />
                      Copy
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>

          <Alert>
            <AlertDescription className="text-xs space-y-2">
              <div className="font-medium">How to use this token:</div>
              <div className="space-y-1">
                <div>1. Store it in a secure location (environment variable, secrets manager)</div>
                <div>2. Never commit it to version control</div>
                <div>3. Include it in API requests as: <code className="bg-muted px-1 py-0.5 rounded">Authorization: Bearer {'{your-token}'}</code></div>
              </div>
            </AlertDescription>
          </Alert>

          <div className="bg-muted/50 p-4 rounded-lg">
            <div className="text-xs font-medium mb-2">Example cURL command:</div>
            <code className="text-xs block break-all">
              curl {window.location.origin}/api/v1/sync/master \<br />
              &nbsp;&nbsp;-H "Authorization: Bearer {token.token}"
            </code>
          </div>
        </div>

        <DialogFooter>
          <Button onClick={onClose} className="w-full">
            {copied ? 'Done - Token Saved' : 'I Have Saved the Token'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
