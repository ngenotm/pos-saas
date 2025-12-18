"use client"

import { useState, useEffect } from "react"
import { useSession } from "next-auth/react"
import { IconAlertCircle, IconX, IconCreditCard } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { toast } from "sonner"

interface SubscriptionInfo {
  tenant: {
    id: string
    name: string
    status: string
    actualStatus?: string
    isActive?: boolean
    plan: string
    trialEndsAt: string | null
    isTrialMode: boolean
    trialEnded: boolean
    daysUntilExpiry: number
  }
  subscription: {
    id: string
    status: string
    actualStatus?: string
    plan: string
    amount: number
    currency: string
    billingCycle: string
    startDate?: string
    endDate?: string
    nextBillingDate: string
    isExpired?: boolean
    daysUntilExpiry?: number
  } | null
}

export function SubscriptionBanner() {
  const { data: session } = useSession()
  const [subscriptionInfo, setSubscriptionInfo] = useState<SubscriptionInfo | null>(null)
  const [showPaymentDialog, setShowPaymentDialog] = useState(false)
  const [loading, setLoading] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState("CREDIT_CARD")
  const [transactionId, setTransactionId] = useState("")
  const [amount, setAmount] = useState("")

  useEffect(() => {
    fetchSubscriptionInfo()
  }, [session])

  const fetchSubscriptionInfo = async () => {
    if (!session?.user?.tenantId) return

    try {
      const response = await fetch(`/api/subscription?tenantId=${session.user.tenantId}`)
      if (response.ok) {
        const data = await response.json()
        setSubscriptionInfo(data)
      } else {
        console.error("Failed to fetch subscription:", await response.text())
      }
    } catch (error) {
      console.error("Error fetching subscription:", error)
    }
  }

  const handleActivateSubscription = async () => {
    if (!subscriptionInfo || !amount) {
      toast.error("Please enter payment amount")
      return
    }

    setLoading(true)
    try {
      const response = await fetch("/api/subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId: subscriptionInfo.tenant.id,
          paymentMethod,
          transactionId,
          amount: parseFloat(amount),
          billingCycle: "MONTHLY",
        }),
      })

      const data = await response.json()

      if (response.ok) {
        toast.success("Subscription activated successfully!")
        setShowPaymentDialog(false)
        fetchSubscriptionInfo()
      } else {
        toast.error(data.error || "Failed to activate subscription")
      }
    } catch (error) {
      toast.error("An error occurred")
    } finally {
      setLoading(false)
    }
  }

  if (!subscriptionInfo || dismissed) return null

  const { tenant, subscription } = subscriptionInfo

  // Check if subscription is actually expired based on dates (not just status)
  const isSubscriptionExpired = subscription?.isExpired || 
                                 (subscription?.endDate && new Date(subscription.endDate) < new Date()) ||
                                 subscription?.status === 'EXPIRED'
  
  const isSubscriptionExpiringSoon = subscription?.daysUntilExpiry && 
                                      subscription.daysUntilExpiry > 0 && 
                                      subscription.daysUntilExpiry <= 7

  // Check effective tenant status (calculated from API)
  const isTenantActive = tenant.isActive !== false && 
                         (tenant.status === "ACTIVE" || tenant.status === "TRIAL")
  
  const isTenantSuspended = tenant.status === "SUSPENDED" || 
                            tenant.status === "CANCELLED" ||
                            tenant.isActive === false

  // Show critical banner if tenant is suspended
  if (isTenantSuspended) {
    return (
      <div className="bg-destructive text-destructive-foreground px-4 py-3">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <IconAlertCircle className="size-5" />
            <div>
              <p className="font-semibold">Account Suspended</p>
              <p className="text-sm">
                Your account has been suspended due to expired subscription. Please renew to restore access.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowPaymentDialog(true)}
            >
              <IconCreditCard className="mr-2 size-4" />
              Renew Now
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDismissed(true)}
            >
              <IconX className="size-4" />
            </Button>
          </div>
        </div>
      </div>
    )
  }

  // Don't show banner if tenant is active with valid (non-expired) subscription
  if (isTenantActive && subscription?.status === "ACTIVE" && !isSubscriptionExpired && !isSubscriptionExpiringSoon) {
    return null
  }

  // Show trial warning if in trial mode
  if (tenant.isTrialMode) {
    const isExpiringSoon = tenant.daysUntilExpiry <= 7 && tenant.daysUntilExpiry > 0
    const hasExpired = tenant.trialEnded

    if (hasExpired) {
      return (
        <div className="bg-destructive text-destructive-foreground px-4 py-3">
          <div className="container mx-auto flex items-center justify-between">
            <div className="flex items-center gap-3">
              <IconAlertCircle className="size-5" />
              <div>
                <p className="font-semibold">Trial Expired</p>
                <p className="text-sm">
                  Your trial period has ended. Activate your subscription to continue using the service.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowPaymentDialog(true)}
              >
                <IconCreditCard className="mr-2 size-4" />
                Activate Now
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDismissed(true)}
              >
                <IconX className="size-4" />
              </Button>
            </div>
          </div>
        </div>
      )
    }

    if (isExpiringSoon) {
      return (
        <div className="bg-orange-500 text-white px-4 py-3">
          <div className="container mx-auto flex items-center justify-between">
            <div className="flex items-center gap-3">
              <IconAlertCircle className="size-5" />
              <div>
                <p className="font-semibold">Trial Ending Soon</p>
                <p className="text-sm">
                  Your trial expires in {tenant.daysUntilExpiry} day{tenant.daysUntilExpiry !== 1 ? 's' : ''}. Activate your subscription to continue uninterrupted access.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowPaymentDialog(true)}
              >
                <IconCreditCard className="mr-2 size-4" />
                Activate Subscription
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDismissed(true)}
              >
                <IconX className="size-4" />
              </Button>
            </div>
          </div>
        </div>
      )
    }
  }

  // Show subscription expired warning
  if (isSubscriptionExpired) {
    return (
      <div className="bg-destructive text-destructive-foreground px-4 py-3">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <IconAlertCircle className="size-5" />
            <div>
              <p className="font-semibold">Subscription Expired</p>
              <p className="text-sm">
                Your subscription has ended{subscription?.endDate ? ` on ${new Date(subscription.endDate).toLocaleDateString()}` : ''}. Renew now to continue using the service.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowPaymentDialog(true)}
            >
              <IconCreditCard className="mr-2 size-4" />
              Renew Subscription
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDismissed(true)}
            >
              <IconX className="size-4" />
            </Button>
          </div>
        </div>
      </div>
    )
  }

  // Show subscription expiring soon warning
  if (isSubscriptionExpiringSoon && subscription) {
    return (
      <div className="bg-orange-500 text-white px-4 py-3">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <IconAlertCircle className="size-5" />
            <div>
              <p className="font-semibold">Subscription Expiring Soon</p>
              <p className="text-sm">
                Your subscription expires in {subscription.daysUntilExpiry} day{subscription.daysUntilExpiry !== 1 ? 's' : ''}. Renew now to avoid service interruption.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowPaymentDialog(true)}
            >
              <IconCreditCard className="mr-2 size-4" />
              Renew Now
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDismissed(true)}
            >
              <IconX className="size-4" />
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <>
      <Dialog open={showPaymentDialog} onOpenChange={setShowPaymentDialog}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Activate Subscription</DialogTitle>
            <DialogDescription>
              Complete your payment to activate the {tenant.plan} plan and continue using the service.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Current Plan</Label>
              <div className="flex items-center justify-between p-3 border rounded-lg">
                <div>
                  <p className="font-semibold">{tenant.plan}</p>
                  <p className="text-sm text-muted-foreground">
                    Billed monthly
                  </p>
                </div>
                <Badge>{tenant.status}</Badge>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="amount">Amount *</Label>
              <Input
                id="amount"
                type="number"
                step="0.01"
                placeholder="Enter payment amount"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
              <p className="text-xs text-muted-foreground">
                Pricing: STARTER ($9.99/mo), PROFESSIONAL ($29.99/mo), ENTERPRISE ($99.99/mo)
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="paymentMethod">Payment Method *</Label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CREDIT_CARD">Credit Card</SelectItem>
                  <SelectItem value="DEBIT_CARD">Debit Card</SelectItem>
                  <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
                  <SelectItem value="MOBILE_PAYMENT">Mobile Payment</SelectItem>
                  <SelectItem value="OTHER">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="transactionId">Transaction ID (Optional)</Label>
              <Input
                id="transactionId"
                placeholder="Enter transaction or reference ID"
                value={transactionId}
                onChange={(e) => setTransactionId(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowPaymentDialog(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button onClick={handleActivateSubscription} disabled={loading}>
              {loading ? "Processing..." : "Activate Subscription"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
