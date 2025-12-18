"use client"

import { useEffect, useState } from "react"
import { Alert, AlertDescription, AlertTitle } from "../components/ui/alert"
import { Button } from "@/components/ui/button"
import { IconAlertTriangle, IconClock, IconX } from "@tabler/icons-react"
import { useRouter } from "next/navigation"

interface SubscriptionStatus {
  isValid: boolean
  daysRemaining?: number
  isTrialPeriod?: boolean
  gracePeriodDays?: number
  reason?: string
}

export function OrderSubscriptionWarning({ tenantId }: { tenantId: string }) {
  const [status, setStatus] = useState<SubscriptionStatus | null>(null)
  const [isVisible, setIsVisible] = useState(true)
  const [isLoading, setIsLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    const checkSubscription = async () => {
      if (!tenantId) return
      
      try {
        setIsLoading(true)
        const response = await fetch(`/api/tenant/subscription/status?tenantId=${tenantId}`)
        if (response.ok) {
          const data = await response.json()
          setStatus(data)
        }
      } catch (error) {
        console.error("Failed to check subscription:", error)
      } finally {
        setIsLoading(false)
      }
    }

    checkSubscription()
    // Check every 5 minutes
    const interval = setInterval(checkSubscription, 5 * 60 * 1000)
    return () => clearInterval(interval)
  }, [tenantId])

  if (isLoading) return null

  // Show error if subscription is invalid
  if (status && !status.isValid && isVisible) {
    return (
      <Alert variant="destructive" className="mb-4">
        <IconAlertTriangle className="h-4 w-4" />
        <AlertTitle>Cannot Create Orders</AlertTitle>
        <AlertDescription className="mt-2">
          <p className="mb-3">{status.reason}</p>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => router.push("/dashboard/payments")}
            >
              Manage Subscription
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => router.back()}
            >
              Go Back
            </Button>
          </div>
        </AlertDescription>
      </Alert>
    )
  }

  // Show warning if subscription is valid but expiring soon
  if (status && status.isValid && isVisible) {
    const showWarning = status.daysRemaining && status.daysRemaining <= 7
    if (!showWarning) return null

    const isUrgent = status.daysRemaining && status.daysRemaining <= 3
    const isGracePeriod = status.gracePeriodDays !== undefined

    return (
      <Alert
        variant={isUrgent ? "destructive" : "default"}
        className="mb-4 border-l-4"
      >
        <IconAlertTriangle className="h-4 w-4" />
        <AlertTitle className="flex items-center justify-between">
          <span>
            {status.isTrialPeriod
              ? "Trial Period Ending Soon"
              : isGracePeriod
              ? "⚠️ Grace Period - Action Required"
              : "Subscription Expiring Soon"}
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 -mr-2"
            onClick={() => setIsVisible(false)}
          >
            <IconX className="h-4 w-4" />
          </Button>
        </AlertTitle>
        <AlertDescription className="mt-2">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-2">
              <IconClock className="h-4 w-4" />
              <span className="font-medium">
                {status.daysRemaining} {status.daysRemaining === 1 ? "day" : "days"} remaining
              </span>
              {isGracePeriod && (
                <span className="text-sm text-muted-foreground">
                  (Subscription has expired)
                </span>
              )}
            </div>
            <Button
              size="sm"
              variant={isUrgent ? "destructive" : "default"}
              onClick={() => router.push("/dashboard/payments")}
            >
              {status.isTrialPeriod ? "Subscribe Now" : "Renew Subscription"}
            </Button>
          </div>
        </AlertDescription>
      </Alert>
    )
  }

  return null
}
