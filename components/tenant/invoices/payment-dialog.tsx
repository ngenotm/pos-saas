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
  DialogFooter,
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
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { toast } from "sonner"
import { IconCalendar } from "@tabler/icons-react"
import { format } from "date-fns"
import { cn } from "@/lib/utils"

interface PaymentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  invoiceId: string
  tenantId: string
  balanceDue: number
  onSuccess: () => void
}

interface PaymentMethod {
  id: string
  name: string
}

export function PaymentDialog({
  open,
  onOpenChange,
  invoiceId,
  tenantId,
  balanceDue,
  onSuccess,
}: PaymentDialogProps) {
  const [loading, setLoading] = useState(false)
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([])
  
  const [formData, setFormData] = useState({
    amount: balanceDue.toString(),
    paymentMethodId: "",
    paymentMethod: "",
    paymentDate: new Date(),
    transactionId: "",
    referenceNumber: "",
    notes: "",
  })

  // Fetch payment methods
  useEffect(() => {
    const fetchPaymentMethods = async () => {
      try {
        const response = await fetch(`/api/tenant/payment-methods?tenantId=${tenantId}&limit=1000`)
        if (response.ok) {
          const data = await response.json()
          setPaymentMethods(data.paymentMethods || [])
        }
      } catch (error) {
        console.error("Error fetching payment methods:", error)
      }
    }
    
    if (open && tenantId) {
      fetchPaymentMethods()
    }
  }, [open, tenantId])

  // Reset form when dialog opens
  useEffect(() => {
    if (open) {
      setFormData({
        amount: balanceDue.toString(),
        paymentMethodId: "",
        paymentMethod: "",
        paymentDate: new Date(),
        transactionId: "",
        referenceNumber: "",
        notes: "",
      })
    }
  }, [open, balanceDue])

  const handlePaymentMethodChange = (value: string) => {
    if (value === "custom") {
      setFormData(prev => ({ ...prev, paymentMethodId: "", paymentMethod: "" }))
    } else {
      const method = paymentMethods.find(pm => pm.id === value)
      setFormData(prev => ({
        ...prev,
        paymentMethodId: value,
        paymentMethod: method?.name || "",
      }))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const amount = parseFloat(formData.amount)

    // Validation
    if (isNaN(amount) || amount <= 0) {
      toast.error("Please enter a valid amount")
      return
    }

    if (amount > balanceDue) {
      toast.error("Payment amount cannot exceed balance due", {
        description: `Balance due: $${balanceDue.toFixed(2)}`,
      })
      return
    }

    if (!formData.paymentMethodId && !formData.paymentMethod) {
      toast.error("Please select or enter a payment method")
      return
    }

    setLoading(true)
    try {
      const response = await fetch(`/api/tenant/invoices/${invoiceId}/payments`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          tenantId,
          amount,
          paymentMethodId: formData.paymentMethodId || undefined,
          paymentMethod: formData.paymentMethod || undefined,
          paymentDate: formData.paymentDate.toISOString(),
          transactionId: formData.transactionId || undefined,
          referenceNumber: formData.referenceNumber || undefined,
          notes: formData.notes || undefined,
        }),
      })

      if (response.ok) {
        toast.success("Payment recorded successfully")
        onSuccess()
        onOpenChange(false)
      } else {
        const error = await response.json()
        toast.error("Failed to record payment", {
          description: error.error,
        })
      }
    } catch (error) {
      console.error("Error recording payment:", error)
      toast.error("Error recording payment")
    } finally {
      setLoading(false)
    }
  }

  const handleQuickAmount = (percentage: number) => {
    const amount = (balanceDue * percentage).toFixed(2)
    setFormData(prev => ({ ...prev, amount }))
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Record Payment</DialogTitle>
            <DialogDescription>
              Enter payment details for this invoice. Balance due: ${balanceDue.toFixed(2)}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Amount */}
            <div className="space-y-2">
              <Label htmlFor="amount">
                Payment Amount <span className="text-red-500">*</span>
              </Label>
              <Input
                id="amount"
                type="number"
                step="0.01"
                min="0.01"
                max={balanceDue}
                value={formData.amount}
                onChange={(e) => setFormData(prev => ({ ...prev, amount: e.target.value }))}
                placeholder="0.00"
                required
              />
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleQuickAmount(0.25)}
                >
                  25%
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleQuickAmount(0.5)}
                >
                  50%
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleQuickAmount(0.75)}
                >
                  75%
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleQuickAmount(1)}
                >
                  Full Amount
                </Button>
              </div>
            </div>

            {/* Payment Date */}
            <div className="space-y-2">
              <Label>
                Payment Date <span className="text-red-500">*</span>
              </Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !formData.paymentDate && "text-muted-foreground"
                    )}
                  >
                    <IconCalendar className="mr-2 h-4 w-4" />
                    {formData.paymentDate ? format(formData.paymentDate, "PPP") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={formData.paymentDate}
                    onSelect={(date: Date | undefined) => date && setFormData(prev => ({ ...prev, paymentDate: date }))}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            {/* Payment Method */}
            <div className="space-y-2">
              <Label htmlFor="paymentMethod">
                Payment Method <span className="text-red-500">*</span>
              </Label>
              <Select
                value={formData.paymentMethodId || "custom"}
                onValueChange={handlePaymentMethodChange}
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
                  <SelectItem value="custom">Custom / Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Custom Payment Method Name */}
            {!formData.paymentMethodId && (
              <div className="space-y-2">
                <Label htmlFor="customPaymentMethod">
                  Payment Method Name <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="customPaymentMethod"
                  value={formData.paymentMethod}
                  onChange={(e) => setFormData(prev => ({ ...prev, paymentMethod: e.target.value }))}
                  placeholder="e.g., Cash, Bank Transfer, Check"
                  required={!formData.paymentMethodId}
                />
              </div>
            )}

            {/* Transaction ID */}
            <div className="space-y-2">
              <Label htmlFor="transactionId">Transaction ID</Label>
              <Input
                id="transactionId"
                value={formData.transactionId}
                onChange={(e) => setFormData(prev => ({ ...prev, transactionId: e.target.value }))}
                placeholder="Optional transaction identifier"
              />
            </div>

            {/* Reference Number */}
            <div className="space-y-2">
              <Label htmlFor="referenceNumber">Reference Number</Label>
              <Input
                id="referenceNumber"
                value={formData.referenceNumber}
                onChange={(e) => setFormData(prev => ({ ...prev, referenceNumber: e.target.value }))}
                placeholder="Check number, transfer reference, etc."
              />
            </div>

            {/* Notes */}
            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                value={formData.notes}
                onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                placeholder="Additional payment notes"
                rows={3}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Recording..." : "Record Payment"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
