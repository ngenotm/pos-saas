"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { toast } from "sonner"
import { IconCash } from "@tabler/icons-react"
import { useLocaleContext } from "@/components/locale-provider"

interface OrderItem {
  id: string
  productId: string
  quantity: number
  price: number
  tax: number
  discount: number
  subtotal: number
  product: {
    id: string
    name: string
    sku: string
  }
}

interface Payment {
  id: string
  amount: number
  paymentMethod: {
    id: string
    name: string
    isCash: boolean
    isCashRounded: boolean
    cashRoundPrecision: number
    cashRoundMethod: string
    isVoucher: boolean
    isRounded: boolean
    isActive: boolean
    createdAt: string
    updatedAt: string
  }
  paymentStatus: string
  transactionId?: string
  reference?: string
  notes?: string
  createdAt: string
}

interface Order {
  id: string
  orderNumber: string
  subtotal: number
  tax: number
  discount: number
  tip: number
  total: number
  status: string
  paymentStatus: string
  fulfillmentStatus: string
  isRefund?: boolean
  originalOrderId?: string
  notes?: string
  createdAt: string
  customer?: {
    id: string
    firstName: string
    lastName: string
    email?: string
    phone?: string
  }
  items: OrderItem[]
  payments: Payment[]
  _count: {
    items: number
  }
}

interface OrderPaymentFormProps {
  order?: Order
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
  tenantId: string
}

interface PaymentMethod {
  id: string
  name: string
  isCash: boolean
  isCashRounded: boolean
  cashRoundPrecision: number
  cashRoundMethod: string
  isVoucher: boolean
  isRounded: boolean
  isActive: boolean
  createdAt: string
  updatedAt: string
}

interface PaymentFormData {
  amount: string
  paymentMethod: string
  transactionId: string
  notes: string
  isRefund: boolean
}

export function OrderPaymentForm({ 
  order, 
  isOpen, 
  onClose, 
  onSuccess, 
  tenantId 
}: OrderPaymentFormProps) {
  const { t } = useLocaleContext()
  const [submitting, setSubmitting] = useState(false)
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([])
  const [loadingMethods, setLoadingMethods] = useState(true)
  const [formData, setFormData] = useState<PaymentFormData>({
    amount: "",
    paymentMethod: "",
    transactionId: "",
    notes: "",
    isRefund: false,
  })

  // Fetch payment methods from tenant API
  useEffect(() => {
    const fetchPaymentMethods = async () => {
      try {
        const response = await fetch(`/api/tenant/payment-methods?tenantId=${tenantId}&limit=50`)
        if (!response.ok) throw new Error('Failed to fetch payment methods')
        
        const data = await response.json()
        const activeMethods = data.paymentMethods.filter((method: PaymentMethod) => method.isActive)
        setPaymentMethods(activeMethods)
        
        // Set default payment method if available and none is selected
        if (activeMethods.length > 0 && !formData.paymentMethod) {
          const defaultMethod = activeMethods.find((method: PaymentMethod) => method.isCash) || activeMethods[0]
          setFormData(prev => ({ ...prev, paymentMethod: defaultMethod.id }))
        }
      } catch (error) {
        console.error('Error fetching payment methods:', error)
        toast.error(t('failed_to_fetch_payment_methods') || 'Failed to fetch payment methods')
        
        // Fallback to basic payment methods if API fails
        const fallbackMethods: PaymentMethod[] = [
          {
            id: "cash",
            name: "Cash",
            isCash: true,
            isCashRounded: false,
            cashRoundPrecision: 2,
            cashRoundMethod: "ROUND",
            isVoucher: false,
            isRounded: false,
            isActive: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          }
        ]
        setPaymentMethods(fallbackMethods)
        setFormData(prev => ({ ...prev, paymentMethod: "cash" }))
      } finally {
        setLoadingMethods(false)
      }
    }

    if (tenantId) {
      fetchPaymentMethods()
    }
  }, [tenantId, t]) // Depend on tenantId and t

  // Calculate remaining balance
  const calculateBalance = (order: Order) => {
    const totalPaid = order.payments.reduce((sum, p) => sum + parseFloat(p.amount.toString()), 0)
    return parseFloat(order.total.toString()) - totalPaid
  }

  // Reset form when order changes or dialog opens
  useEffect(() => {
    if (isOpen && order) {
      const remaining = calculateBalance(order)
      setFormData({
        amount: remaining.toFixed(2),
        paymentMethod: "CASH",
        transactionId: "",
        notes: "",
        isRefund: false,
      })
    }
  }, [order, isOpen])

  const handleClose = () => {
    onClose()
    setSubmitting(false)
    // Reset form data
    setFormData({
      amount: "",
      paymentMethod: "CASH",
      transactionId: "",
      notes: "",
      isRefund: false,
    })
  }

  const handlePaymentTypeToggle = (isRefund: boolean) => {
    setFormData(prev => ({ ...prev, isRefund }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!order || !tenantId) {
      toast.error("Missing order or tenant information")
      return
    }

    if (!formData.amount || parseFloat(formData.amount) <= 0) {
      toast.error("Please enter a valid amount")
      return
    }

    setSubmitting(true)

    try {
      const response = await fetch(`/api/tenant/orders/${order.id}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          amount: parseFloat(formData.amount),
          paymentMethodId: formData.paymentMethod,
          transactionId: formData.transactionId || null,
          notes: formData.notes || null,
          isRefund: formData.isRefund,
        }),
      })

      if (response.ok) {
        const data = await response.json()
        toast.success(
          formData.isRefund ? "Refund recorded successfully" : "Payment recorded successfully",
          {
            description: `Balance: $${data.balance.toFixed(2)}`,
          }
        )
        onSuccess()
        handleClose()
      } else {
        const data = await response.json()
        toast.error(
          formData.isRefund ? "Failed to record refund" : "Failed to record payment",
          {
            description: data.error || "Please try again",
          }
        )
      }
    } catch (error: any) {
      console.error("Error processing payment:", error)
      toast.error(
        formData.isRefund ? "Error recording refund" : "Error recording payment",
        {
          description: error.message || "Please check your connection and try again",
        }
      )
    } finally {
      setSubmitting(false)
    }
  }

  if (!order) return null

  const totalPaid = order.payments.reduce((sum, p) => sum + parseFloat(p.amount.toString()), 0)
  const balance = parseFloat(order.total.toString()) - totalPaid

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {formData.isRefund ? "Record Refund" : "Record Payment"}
          </DialogTitle>
          <DialogDescription>
            Order #{order.orderNumber}
          </DialogDescription>
        </DialogHeader>
        
        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            {/* Balance Info */}
            <div className="bg-muted p-4 rounded-md space-y-2">
              <div className="flex justify-between text-sm">
                <span>Order Total:</span>
                <span className="font-medium">
                  ${parseFloat(order.total.toString()).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Total Paid:</span>
                <span className="font-medium">
                  ${totalPaid.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between text-sm font-bold border-t pt-2">
                <span>Balance:</span>
                <span>${balance.toFixed(2)}</span>
              </div>
            </div>
            
            {/* Payment Type Toggle */}
            <div className="flex gap-2">
              <Button
                type="button"
                variant={!formData.isRefund ? "default" : "outline"}
                onClick={() => handlePaymentTypeToggle(false)}
                className="flex-1"
              >
                Payment
              </Button>
              <Button
                type="button"
                variant={formData.isRefund ? "default" : "outline"}
                onClick={() => handlePaymentTypeToggle(true)}
                className="flex-1"
              >
                Refund
              </Button>
            </div>

            {/* Amount */}
            <div className="space-y-2">
              <Label htmlFor="amount">Amount</Label>
              <Input
                id="amount"
                type="number"
                step="0.01"
                value={formData.amount}
                onChange={(e) =>
                  setFormData(prev => ({ ...prev, amount: e.target.value }))
                }
                placeholder="0.00"
                required
              />
            </div>

            {/* Payment Method */}
            <div className="space-y-2">
              <Label htmlFor="paymentMethod">Payment Method</Label>
              <Select
                value={formData.paymentMethod}
                onValueChange={(value) =>
                  setFormData(prev => ({ ...prev, paymentMethod: value }))
                }
              >
                <SelectTrigger disabled={loadingMethods}>
                  <SelectValue placeholder={loadingMethods ? t("loading") : t("select_payment_method")} />
                </SelectTrigger>
                <SelectContent>
                  {paymentMethods.map((method) => (
                    <SelectItem key={method.id} value={method.id}>
                      {method.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Transaction ID */}
            <div className="space-y-2">
              <Label htmlFor="transactionId">Transaction ID (Optional)</Label>
              <Input
                id="transactionId"
                value={formData.transactionId}
                onChange={(e) =>
                  setFormData(prev => ({ ...prev, transactionId: e.target.value }))
                }
                placeholder="Transaction reference"
              />
            </div>

            {/* Notes */}
            <div className="space-y-2">
              <Label htmlFor="notes">Notes (Optional)</Label>
              <Input
                id="notes"
                value={formData.notes}
                onChange={(e) =>
                  setFormData(prev => ({ ...prev, notes: e.target.value }))
                }
                placeholder="Additional notes"
              />
            </div>

            {/* Submit Button */}
            <Button type="submit" className="w-full" disabled={submitting}>
              <IconCash className="mr-2 h-4 w-4" />
              {submitting
                ? "Processing..."
                : formData.isRefund
                ? "Record Refund"
                : "Record Payment"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}