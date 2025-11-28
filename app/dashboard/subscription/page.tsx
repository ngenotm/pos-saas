"use client"

import { useEffect, useState } from "react"
import { useSession } from "next-auth/react"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { IconCheck, IconCreditCard } from "@tabler/icons-react"
import { toast } from "sonner"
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

interface SubscriptionInfo {
  tenant: {
    id: string
    name: string
    status: string
    plan: string
    trialEndsAt: string | null
    isTrialMode: boolean
    trialEnded: boolean
    daysUntilExpiry: number
  }
  subscription: {
    id: string
    status: string
    plan: string
    amount: number
    currency: string
    billingCycle: string
    nextBillingDate: string
  } | null
}

const plans = [
  {
    name: "STARTER",
    price: { monthly: 9.99, yearly: 99 },
    features: [
      "5 Users",
      "1 Store",
      "100 Products",
      "Basic Support",
      "Standard Features",
    ],
  },
  {
    name: "PROFESSIONAL",
    price: { monthly: 29.99, yearly: 299 },
    features: [
      "20 Users",
      "5 Stores",
      "1,000 Products",
      "Priority Support",
      "Advanced Features",
      "API Access",
    ],
  },
  {
    name: "ENTERPRISE",
    price: { monthly: 99.99, yearly: 999 },
    features: [
      "100 Users",
      "Unlimited Stores",
      "Unlimited Products",
      "24/7 Support",
      "All Features",
      "Custom Integration",
      "Dedicated Account Manager",
    ],
  },
]

export default function SubscriptionPage() {
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [subscriptionInfo, setSubscriptionInfo] = useState<SubscriptionInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showPaymentDialog, setShowPaymentDialog] = useState(false)
  const [selectedPlan, setSelectedPlan] = useState("")
  const [billingCycle, setBillingCycle] = useState<"MONTHLY" | "YEARLY">("MONTHLY")
  const [paymentMethod, setPaymentMethod] = useState("CREDIT_CARD")
  const [transactionId, setTransactionId] = useState("")
  const [amount, setAmount] = useState("")

  useEffect(() => {
    const fetchTenant = async () => {
      try {
        console.log("Fetching tenant information...")
        const response = await fetch("/api/tenant/current")
        console.log("Tenant API response status:", response.status)
        
        if (response.ok) {
          const tenant = await response.json()
          console.log("Tenant loaded:", tenant)
          setTenantId(tenant.id)
        } else {
          const error = await response.json()
          console.error("Failed to load tenant:", error)
          
          if (response.status === 404) {
            // No tenant found - show friendly message
            toast.error("No Store Found", {
              description: "Please create a store first to manage products."
            })
            // Redirect to tenant signup after 2 seconds
            setTimeout(() => {
              window.location.href = "/signup"
            }, 2000)
          } else if (response.status === 401) {
            // Not authenticated
            toast.error("Not authenticated", {
              description: "Please log in to continue"
            })
            setTimeout(() => {
              window.location.href = "/login"
            }, 1500)
          } else {
            toast.error("Failed to load tenant information", {
              description: error.error || "Please try refreshing the page"
            })
          }
        }
      } catch (error) {
        console.error("Error loading tenant:", error)
        toast.error("Error loading tenant information", {
          description: "Please check your connection and try again"
        })
      }
    }

    // Fetch tenant on component mount (layout already verified authentication)
    fetchTenant()
  }, [])


  const fetchSubscriptionInfo = async () => {

    
    if (!tenantId) {
      setError("Session error: No tenant found. Please log out and log back in.")
      toast.error("Session error. Please log out and log back in.")
      return
    }

    try {
      setLoading(true)
      setError(null)
      const response = await fetch(`/api/subscription?tenantId=${tenantId}`)
      if (response.ok) {
        const data = await response.json()
        setSubscriptionInfo(data)
        setError(null)
      } else {
        const errorData = await response.json()
        console.error("API error:", errorData)
        setError(errorData.error || "Failed to load subscription")
        toast.error(errorData.error || "Failed to load subscription")
      }
    } catch (error) {
      console.error("Error fetching subscription:", error)
      const errorMsg = "Failed to load subscription information"
      setError(errorMsg)
      toast.error(errorMsg)
    } finally {
      setLoading(false)
    }
  }

    useEffect(() => {
    if (tenantId) {
      fetchSubscriptionInfo()
    }
  }, [tenantId])

  const handleUpgrade = (planName: string) => {
    setSelectedPlan(planName)
    const plan = plans.find((p) => p.name === planName)
    if (plan) {
      const price = billingCycle === "MONTHLY" ? plan.price.monthly : plan.price.yearly
      setAmount(price.toString())
    }
    setShowPaymentDialog(true)
  }

  const handleActivateOrUpgrade = async () => {
    if (!subscriptionInfo || !amount) {
      toast.error("Please enter payment amount")
      return
    }

    setLoading(true)
    try {
      const isUpgrade = subscriptionInfo.tenant.status === "ACTIVE"
      const endpoint = isUpgrade ? "PUT" : "POST"
      
      const body = isUpgrade
        ? {
            tenantId: subscriptionInfo.tenant.id,
            plan: selectedPlan,
            billingCycle,
          }
        : {
            tenantId: subscriptionInfo.tenant.id,
            paymentMethod,
            transactionId,
            amount: parseFloat(amount),
            billingCycle,
          }

      const response = await fetch("/api/subscription", {
        method: endpoint,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })

      const data = await response.json()

      if (response.ok) {
        toast.success(isUpgrade ? "Plan updated successfully!" : "Subscription activated successfully!")
        setShowPaymentDialog(false)
        fetchSubscriptionInfo()
      } else {
        toast.error(data.error || "Operation failed")
      }
    } catch (error) {
      toast.error("An error occurred")
    } finally {
      setLoading(false)
    }
  }

  
  return (

    <div className="@container/main flex flex-1 flex-col gap-4 p-4 md:p-6">      
    {!tenantId ? (
        <div className="flex items-center justify-center h-[60vh]">
          <div className="text-center space-y-4">
            <div className="text-lg font-medium">Loading information...</div>
            {/* <p className="text-sm text-muted-foreground">
              Please wait while we set up your workspace
            </p>
            <p className="text-xs text-muted-foreground">
              Check the browser console (F12) for more details
            </p> */}
          </div>
        </div>
      ) : (
        <>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Subscription Management</h1>
            <p className="text-muted-foreground">
              Manage your subscription plan and billing
            </p>
          </div>
        </div>

        {/* Current Subscription Status */}
        <Card>
          <CardHeader>
            <CardTitle>Current Subscription</CardTitle>
            <CardDescription>Your current plan and status</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Plan</p>
                <p className="text-lg font-semibold">{subscriptionInfo?.tenant.plan}</p>
              </div>
              <Badge variant={subscriptionInfo?.tenant.status === "ACTIVE" ? "default" : "secondary"}>
                {subscriptionInfo?.tenant.status}
              </Badge>
            </div>

            {subscriptionInfo?.tenant.isTrialMode && (
              <div className="p-4 border rounded-lg bg-orange-50 dark:bg-orange-950/20">
                <p className="font-semibold text-orange-900 dark:text-orange-100">
                  Trial Period
                </p>
                <p className="text-sm text-orange-700 dark:text-orange-300">
                  {subscriptionInfo.tenant.trialEnded
                    ? "Your trial has expired"
                    : `${subscriptionInfo.tenant.daysUntilExpiry} day${subscriptionInfo.tenant.daysUntilExpiry !== 1 ? 's' : ''} remaining`}
                </p>
              </div>
            )}

            {subscriptionInfo?.subscription && (
              <>
                <Separator />
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Amount</p>
                    <p className="font-semibold">
                      ${subscriptionInfo.subscription.amount} {subscriptionInfo.subscription.currency}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Billing Cycle</p>
                    <p className="font-semibold">{subscriptionInfo.subscription.billingCycle}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Next Billing</p>
                    <p className="font-semibold">
                      {subscriptionInfo.subscription.nextBillingDate
                        ? new Date(subscriptionInfo.subscription.nextBillingDate).toLocaleDateString()
                        : "N/A"}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Status</p>
                    <Badge>{subscriptionInfo.subscription.status}</Badge>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Plans */}
        <div className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold">Available Plans</h2>
            <p className="text-sm text-muted-foreground">
              Choose the plan that fits your needs
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {plans.map((plan) => (
              <Card
                key={plan.name}
                className={
                  subscriptionInfo?.tenant.plan === plan.name
                    ? "border-primary shadow-lg"
                    : ""
                }
              >
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    {plan.name}
                    {subscriptionInfo?.tenant.plan === plan.name && (
                      <Badge>Current</Badge>
                    )}
                  </CardTitle>
                  <CardDescription className="text-2xl font-bold">
                    ${billingCycle === "MONTHLY" ? plan.price.monthly : plan.price.yearly}
                    <span className="text-sm font-normal text-muted-foreground">
                      /{billingCycle === "MONTHLY" ? "month" : "year"}
                    </span>
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-center gap-2">
                        <IconCheck className="size-4 text-green-500" />
                        <span className="text-sm">{feature}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
                <CardFooter>
                  {subscriptionInfo?.tenant.plan === plan.name && subscriptionInfo?.tenant.status === "ACTIVE" ? (
                    <Button variant="outline" className="w-full" disabled>
                      Current Plan
                    </Button>
                  ) : (
                    <Button
                      className="w-full"
                      onClick={() => handleUpgrade(plan.name)}
                    >
                      {subscriptionInfo?.tenant.status === "ACTIVE" ? "Upgrade" : "Activate"}
                    </Button>
                  )}
                </CardFooter>
              </Card>
            ))}
          </div>
        </div>
        </>
      )}
      

      {/* Payment Dialog */}
      <Dialog open={showPaymentDialog} onOpenChange={setShowPaymentDialog}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>
              {subscriptionInfo?.tenant.status === "ACTIVE" ? "Upgrade Plan" : "Activate Subscription"}
            </DialogTitle>
            <DialogDescription>
              Complete payment to {subscriptionInfo?.tenant.status === "ACTIVE" ? "upgrade to" : "activate"} the {selectedPlan} plan
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="amount">Amount *</Label>
              <Input
                id="amount"
                type="number"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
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
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="transactionId">Transaction ID (Optional)</Label>
              <Input
                id="transactionId"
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
            <Button onClick={handleActivateOrUpgrade} disabled={loading}>
              {loading ? "Processing..." : "Confirm Payment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
