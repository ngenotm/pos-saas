"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { IconArrowLeft, IconCreditCard } from "@tabler/icons-react"
import { toast } from "sonner"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"
import { Badge } from "@/components/ui/badge"

interface Bill {
  id: string
  billNumber: string
  billDate: string
  total: number
  amountPaid: number
  amountDue: number
  status: string
  paymentStatus: string
  supplier: {
    name: string
  }
}

interface PaymentMethod {
  id: string
  name: string
  type: string
  isActive: boolean
}

export default function BillPaymentPage() {
  const params = useParams()
  const router = useRouter()
  const billId = params?.id as string
  const [bill, setBill] = useState<Bill | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([])
  const [loadingPaymentMethods, setLoadingPaymentMethods] = useState(false)
  
  const [formData, setFormData] = useState({
    amount: "",
    paymentDate: new Date().toISOString().split('T')[0],
    paymentMethodId: "", // Changed from paymentMethod
    referenceNumber: "",
    notes: "",
  })

  // Fetch current tenant
  useEffect(() => {
    const fetchTenant = async () => {
      try {
        const response = await fetch("/api/tenant/current")
        if (response.ok) {
          const tenant = await response.json()
          setTenantId(tenant.id)
        } else {
          toast.error("Failed to load tenant information")
          router.push("/dashboard/bills")
        }
      } catch (error) {
        console.error("Error loading tenant:", error)
        toast.error("Error loading tenant information")
        router.push("/dashboard/bills")
      }
    }
    fetchTenant()
  }, [router])

  // Fetch payment methods
  useEffect(() => {
    const fetchPaymentMethods = async () => {
      if (!tenantId) return

      setLoadingPaymentMethods(true)
      try {
        const response = await fetch(`/api/tenant/payment-methods?tenantId=${tenantId}&limit=50`)
        const data = await response.json()

        if (response.ok) {
          // Filter active payment methods
          const activeMethods = data.paymentMethods.filter((pm: PaymentMethod) => pm.isActive)
          setPaymentMethods(activeMethods)
          // Set first payment method as default if available
          if (activeMethods.length > 0 && !formData.paymentMethodId) {
            setFormData(prev => ({ ...prev, paymentMethodId: activeMethods[0].id }))
          }
        } else {
          toast.error("Failed to load payment methods")
        }
      } catch (error) {
        console.error("Error loading payment methods:", error)
        toast.error("Error loading payment methods")
      } finally {
        setLoadingPaymentMethods(false)
      }
    }
    fetchPaymentMethods()
  }, [tenantId])

  // Fetch bill
  useEffect(() => {
    const fetchBill = async () => {
      if (!tenantId || !billId) return

      setLoading(true)
      try {
        const response = await fetch(`/api/tenant/bills/${billId}?tenantId=${tenantId}`)
        const data = await response.json()

        if (response.ok) {
          if (data.bill.amountDue <= 0) {
            toast.error("This bill is already fully paid")
            router.push(`/dashboard/bills/${billId}`)
            return
          }
          setBill(data.bill)
          // Set default amount to amount due
          setFormData(prev => ({
            ...prev,
            amount: parseFloat(data.bill.amountDue.toString()).toFixed(2)
          }))
        } else {
          toast.error("Failed to load bill", {
            description: data.error,
          })
          router.push("/dashboard/bills")
        }
      } catch (error) {
        console.error("Error loading bill:", error)
        toast.error("Error loading bill")
        router.push("/dashboard/bills")
      } finally {
        setLoading(false)
      }
    }
    fetchBill()
  }, [tenantId, billId, router])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!bill || !tenantId) return

    const amount = parseFloat(formData.amount)
    if (isNaN(amount) || amount <= 0) {
      toast.error("Please enter a valid payment amount")
      return
    }

    if (amount > bill.amountDue) {
      toast.error(`Payment amount cannot exceed amount due ($${parseFloat(bill.amountDue.toString()).toFixed(2)})`)
      return
    }

    if (!formData.paymentMethodId) {
      toast.error("Please select a payment method")
      return
    }

    setSubmitting(true)
    try {
      const response = await fetch(`/api/tenant/bills/${billId}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          amount,
          tenantId,
        }),
      })

      const result = await response.json()

      if (response.ok) {
        // Show journal entry status
        if (result.journalEntry?.success) {
          toast.success("Payment recorded successfully", {
            description: "Journal entry created automatically"
          })
        } else if (result.journalEntry?.error) {
          toast.success("Payment recorded", {
            description: `Warning: ${result.journalEntry.error}`
          })
        } else {
          toast.success("Payment recorded successfully")
        }
        router.push(`/dashboard/bills/${billId}`)
      } else {
        toast.error("Failed to record payment", {
          description: result.error,
        })
      }
    } catch (error) {
      console.error("Error recording payment:", error)
      toast.error("Error recording payment")
    } finally {
      setSubmitting(false)
    }
  }

  if (loading || !bill) {
    return (
      <div className="container mx-auto py-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/4"></div>
          <div className="h-64 bg-gray-200 rounded"></div>
        </div>
      </div>
    )
  }

  return (
    <ModuleGuard moduleId="bills">
      <PermissionGuard moduleId="bills" action="update">
        <div className="container mx-auto py-6 space-y-6">
          {/* Header */}
          <div className="flex items-center gap-4">
            <Button variant="outline" size="icon" onClick={() => router.back()}>
              <IconArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-3xl font-bold">Record Payment</h1>
              <p className="text-muted-foreground">Record payment for bill {bill.billNumber}</p>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {/* Bill Summary */}
            <Card className="md:col-span-1">
              <CardHeader>
                <CardTitle>Bill Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-sm font-medium">Supplier</p>
                  <p className="text-sm text-muted-foreground">{bill.supplier.name}</p>
                </div>
                <div>
                  <p className="text-sm font-medium">Bill Number</p>
                  <p className="text-sm text-muted-foreground">{bill.billNumber}</p>
                </div>
                <div>
                  <p className="text-sm font-medium">Bill Date</p>
                  <p className="text-sm text-muted-foreground">
                    {new Date(bill.billDate).toLocaleDateString()}
                  </p>
                </div>
                <div className="pt-4 border-t space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm font-medium">Total Amount</span>
                    <span className="text-sm">${parseFloat(bill.total.toString()).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm font-medium">Amount Paid</span>
                    <span className="text-sm text-green-600">${parseFloat(bill.amountPaid.toString()).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm font-bold">Amount Due</span>
                    <span className="text-sm font-bold text-destructive">
                      ${parseFloat(bill.amountDue.toString()).toFixed(2)}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Payment Form */}
            <Card className="md:col-span-2">
              <CardHeader>
                <CardTitle>Payment Details</CardTitle>
                <CardDescription>
                  Enter the payment information
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="amount">
                        Payment Amount <span className="text-destructive">*</span>
                      </Label>
                      <Input
                        id="amount"
                        name="amount"
                        type="number"
                        min="0.01"
                        step="0.01"
                        max={bill.amountDue}
                        value={formData.amount}
                        onChange={handleChange}
                        required
                        placeholder="0.00"
                      />
                      <p className="text-xs text-muted-foreground">
                        Maximum: ${parseFloat(bill.amountDue.toString()).toFixed(2)}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="paymentDate">
                        Payment Date <span className="text-destructive">*</span>
                      </Label>
                      <Input
                        id="paymentDate"
                        name="paymentDate"
                        type="date"
                        value={formData.paymentDate}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="paymentMethodId">
                        Payment Method <span className="text-destructive">*</span>
                      </Label>
                      {loadingPaymentMethods ? (
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <div className="animate-spin h-4 w-4 border-2 border-gray-300 border-t-gray-600 rounded-full"></div>
                          Loading payment methods...
                        </div>
                      ) : paymentMethods.length === 0 ? (
                        <div className="text-sm text-destructive">
                          No payment methods available. Please configure payment methods first.
                        </div>
                      ) : (
                        <Select
                          value={formData.paymentMethodId}
                          onValueChange={(value) =>
                            setFormData(prev => ({ ...prev, paymentMethodId: value }))
                          }
                          required
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select payment method" />
                          </SelectTrigger>
                          <SelectContent>
                            {paymentMethods.map((method) => (
                              <SelectItem key={method.id} value={method.id}>
                                {method.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="referenceNumber">Reference Number</Label>
                      <Input
                        id="referenceNumber"
                        name="referenceNumber"
                        value={formData.referenceNumber}
                        onChange={handleChange}
                        placeholder="Check #, Transaction ID, etc."
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="notes">Notes</Label>
                    <Textarea
                      id="notes"
                      name="notes"
                      value={formData.notes}
                      onChange={handleChange}
                      placeholder="Additional payment notes"
                      rows={3}
                    />
                  </div>

                  {/* Form Actions */}
                  <div className="flex justify-end gap-2 pt-4 border-t">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => router.back()}
                      disabled={submitting}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" disabled={submitting}>
                      <IconCreditCard className="h-4 w-4 mr-2" />
                      {submitting ? "Recording..." : "Record Payment"}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      </PermissionGuard>
    </ModuleGuard>
  )
}
