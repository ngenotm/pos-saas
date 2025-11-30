"use client"

import { useEffect, useState } from "react"
import { useSession } from "next-auth/react"
import { useRouter, useSearchParams } from "next/navigation"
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
import Script from "next/script"

// Declare Midtrans Snap type
declare global {
  interface Window {
    snap: any
  }
}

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
    price: { monthly: 99000, yearly: 990000 }, // IDR (no decimals)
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
    price: { monthly: 299000, yearly: 2990000 }, // IDR (no decimals)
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
    price: { monthly: 999000, yearly: 9990000 }, // IDR (no decimals)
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
  const router = useRouter()
  const searchParams = useSearchParams()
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
  const [snapLoaded, setSnapLoaded] = useState(false)

  // Check for payment status in URL params
  useEffect(() => {
    const status = searchParams?.get('status')
    if (status === 'success') {
      toast.success('Payment successful!', {
        description: 'Your subscription has been activated'
      })
      // Refresh subscription info
      if (tenantId) {
        fetchSubscriptionInfo()
      }
    } else if (status === 'error') {
      toast.error('Payment failed', {
        description: 'Please try again or contact support'
      })
    } else if (status === 'pending') {
      toast.info('Payment pending', {
        description: 'Waiting for payment confirmation'
      })
    }
  }, [searchParams, tenantId])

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
    if (!subscriptionInfo || !amount || !selectedPlan) {
      toast.error("Please select a plan and enter amount")
      return
    }

    if (!snapLoaded || !window.snap) {
      toast.error("Payment system not ready. Please refresh the page.")
      return
    }

    setLoading(true)
    try {
      // Create payment transaction with Midtrans
      const response = await fetch("/api/subscription/payment/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId: subscriptionInfo.tenant.id,
          plan: selectedPlan,
          billingCycle,
          amount: parseFloat(amount),
        }),
      })

      const data = await response.json()

      if (response.ok && data.token) {
        const orderId = data.orderId
        
        // Open Midtrans Snap popup
        window.snap.pay(data.token, {
          onSuccess: async function(result: any) {
            console.log('Payment success:', result)
            setShowPaymentDialog(false)
            
            // Immediately check payment status and activate subscription
            await checkPaymentStatusAndActivate(orderId)
          },
          onPending: async function(result: any) {
            console.log('Payment pending:', result)
            toast.info("Payment Pending", {
              description: "Please complete your payment",
            })
            
            // Still check status - some payments complete quickly
            setTimeout(() => checkPaymentStatusAndActivate(orderId), 5000)
          },
          onError: function(result: any) {
            console.log('Payment error:', result)
            toast.error("Payment Failed", {
              description: "Please try again or contact support",
            })
            setLoading(false)
            setShowPaymentDialog(false)
          },
          onClose: function() {
            console.log('Payment popup closed')
            setLoading(false)
          }
        })
      } else {
        toast.error(data.error || "Failed to initialize payment")
        setLoading(false)
      }
    } catch (error) {
      console.error('Payment error:', error)
      toast.error("An error occurred while processing payment")
      setLoading(false)
    }
  }

  // New function to check payment status and activate immediately
  const checkPaymentStatusAndActivate = async (orderId: string) => {
    try {
      setLoading(true)
      
      console.log("🔍 Checking payment status for:", orderId)
      
      // Poll Midtrans API to get real-time status
      const statusResponse = await fetch(
        `/api/subscription/payment/status?orderId=${orderId}`,
        { method: "GET" }
      )

      if (!statusResponse.ok) {
        throw new Error("Failed to check payment status")
      }

      const statusData = await statusResponse.json()
      
      console.log("📊 Payment status:", statusData.transactionStatus)
      
      if (statusData.transactionStatus === "settlement" || 
          statusData.transactionStatus === "capture") {
        
        // Payment successful - activate subscription immediately
        toast.success("Payment Successful!", {
          description: "Activating your subscription...",
        })
        
        console.log("⚡ Activating subscription immediately...")
        
        // Trigger subscription activation
        const activateResponse = await fetch("/api/subscription/activate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId }),
        })
        
        if (activateResponse.ok) {
          const activateData = await activateResponse.json()
          
          toast.success("Subscription Activated!", {
            description: "Your subscription is now active",
          })
          
          console.log("✅ Subscription activated:", activateData.subscription)
          
          // Refresh subscription data
          await fetchSubscriptionInfo()
          setLoading(false)
        } else {
          const error = await activateResponse.json()
          throw new Error(error.error || "Failed to activate subscription")
        }
      } else if (statusData.transactionStatus === "pending") {
        // Still pending - keep polling
        toast.info("Processing Payment", {
          description: "Please wait while we confirm your payment...",
        })
        
        console.log("⏳ Payment still pending, polling...")
        
        // Poll again after 3 seconds (max 5 attempts)
        let attempts = 0
        const maxAttempts = 5
        
        const pollInterval = setInterval(async () => {
          attempts++
          
          console.log(`🔄 Poll attempt ${attempts}/${maxAttempts}`)
          
          if (attempts >= maxAttempts) {
            clearInterval(pollInterval)
            toast.info("Payment Processing", {
              description: "Your payment is being processed. This may take a few minutes.",
            })
            setLoading(false)
            return
          }
          
          try {
            const recheckResponse = await fetch(
              `/api/subscription/payment/status?orderId=${orderId}`
            )
            const recheckData = await recheckResponse.json()
            
            console.log(`📊 Poll ${attempts} status:`, recheckData.transactionStatus)
            
            if (recheckData.transactionStatus === "settlement" || 
                recheckData.transactionStatus === "capture") {
              clearInterval(pollInterval)
              
              console.log("⚡ Payment confirmed, activating...")
              
              // Activate subscription
              const activateResponse = await fetch("/api/subscription/activate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ orderId }),
              })
              
              if (activateResponse.ok) {
                toast.success("Subscription Activated!")
                await fetchSubscriptionInfo()
              }
              
              setLoading(false)
            }
          } catch (error) {
            console.error("Poll error:", error)
          }
        }, 3000) // Poll every 3 seconds
      } else {
        // Failed or other status
        toast.error("Payment Failed", {
          description: `Status: ${statusData.transactionStatus}`,
        })
        setLoading(false)
      }
    } catch (error: any) {
      console.error("❌ Error checking payment status:", error)
      toast.error("Error", {
        description: "Failed to verify payment. Please check your subscription page.",
      })
      setLoading(false)
    }
  }

  
  return (
    <>
      {/* Load Midtrans Snap script */}
      <Script
        src={process.env.NEXT_PUBLIC_MIDTRANS_SNAP_URL || "https://app.sandbox.midtrans.com/snap/snap.js"}
        data-client-key={process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY}
        strategy="lazyOnload"
        onLoad={() => {
          console.log('Midtrans Snap loaded')
          setSnapLoaded(true)
        }}
        onError={() => {
          console.error('Failed to load Midtrans Snap')
          toast.error('Failed to load payment system')
        }}
      />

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
          <Button
            variant="outline"
            onClick={() => router.push('/dashboard/payments')}
          >
            <IconCreditCard className="size-4 mr-2" />
            Payment History
          </Button>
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
                      Rp {Number(subscriptionInfo.subscription.amount).toLocaleString('id-ID')}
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
                    Rp {(billingCycle === "MONTHLY" ? plan.price.monthly : plan.price.yearly).toLocaleString('id-ID')}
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
              You will be redirected to Midtrans secure payment page to complete payment for the {selectedPlan} plan
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="p-4 border rounded-lg bg-muted">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">Plan</span>
                <span className="text-sm">{selectedPlan}</span>
              </div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">Billing Cycle</span>
                <span className="text-sm">{billingCycle}</span>
              </div>
              <Separator className="my-2" />
              <div className="flex items-center justify-between">
                <span className="text-base font-semibold">Total Amount</span>
                <span className="text-base font-semibold">Rp {parseFloat(amount).toLocaleString('id-ID')}</span>
              </div>
            </div>

            <div className="text-sm text-muted-foreground space-y-2">
              <p>✓ Secure payment powered by Midtrans</p>
              <p>✓ Multiple payment methods available</p>
              <p>✓ Instant activation upon successful payment</p>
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
            <Button onClick={handleActivateOrUpgrade} disabled={loading || !snapLoaded}>
              <IconCreditCard className="size-4 mr-2" />
              {loading ? "Processing..." : "Pay with Midtrans"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
    </>
  )
}
