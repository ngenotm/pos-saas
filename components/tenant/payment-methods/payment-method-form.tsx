"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { toast } from "sonner"

interface PaymentMethodFormProps {
  paymentMethod?: any
  tenantId: string | null
  onSuccess: () => void
}

export function PaymentMethodForm({ paymentMethod, tenantId, onSuccess }: PaymentMethodFormProps) {
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    name: paymentMethod?.name || "",
    isCash: paymentMethod?.isCash || false,
    isCashRounded: paymentMethod?.isCashRounded || false,
    cashRoundPrecision: paymentMethod?.cashRoundPrecision || 0,
    cashRoundMethod: paymentMethod?.cashRoundMethod || "nearest",
    isVoucher: paymentMethod?.isVoucher || false,
    isRounded: paymentMethod?.isRounded || false,
    isActive: paymentMethod?.isActive ?? true,
  })

  // Reset form when paymentMethod changes (create vs edit mode)
  useEffect(() => {
    setFormData({
      name: paymentMethod?.name || "",
      isCash: paymentMethod?.isCash || false,
      isCashRounded: paymentMethod?.isCashRounded || false,
      cashRoundPrecision: paymentMethod?.cashRoundPrecision || 0,
      cashRoundMethod: paymentMethod?.cashRoundMethod || "nearest",
      isVoucher: paymentMethod?.isVoucher || false,
      isRounded: paymentMethod?.isRounded || false,
      isActive: paymentMethod?.isActive ?? true,
    })
  }, [paymentMethod])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!tenantId) {
      toast.error("No tenant selected")
      return
    }

    // Validate required fields
    if (!formData.name.trim()) {
      toast.error("Payment method name is required")
      return
    }

    setLoading(true)

    try {
      const url = paymentMethod
        ? `/api/tenant/payment-methods/${paymentMethod.id}?tenantId=${tenantId}`
        : `/api/tenant/payment-methods?tenantId=${tenantId}`

      const response = await fetch(url, {
        method: paymentMethod ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: formData.name.trim(),
          isCash: formData.isCash,
          isCashRounded: formData.isCashRounded,
          cashRoundPrecision: parseFloat(formData.cashRoundPrecision.toString()) || 0,
          cashRoundMethod: formData.cashRoundMethod,
          isVoucher: formData.isVoucher,
          isRounded: formData.isRounded,
          isActive: formData.isActive,
        }),
      })

      if (response.ok) {
        toast.success(
          paymentMethod
            ? "Payment method updated successfully"
            : "Payment method created successfully"
        )
        onSuccess()
      } else {
        const error = await response.json()
        toast.error(error.error || "Failed to save payment method")
      }
    } catch (error) {
      console.error("Error saving payment method:", error)
      toast.error("Failed to save payment method")
    } finally {
      setLoading(false)
    }
  }

  const handleInputChange = (field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }))
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Basic Information */}
      <div className="space-y-4">
        <div>
          <Label htmlFor="name">Payment Method Name *</Label>
          <Input
            id="name"
            placeholder="e.g. Credit Card, Cash, Mobile Payment"
            value={formData.name}
            onChange={(e) => handleInputChange("name", e.target.value)}
            required
          />
        </div>

        {/* Cash Settings */}
        <div className="space-y-3">
          <div className="flex items-center space-x-2">
            <Checkbox
              id="isCash"
              checked={formData.isCash}
              onCheckedChange={(checked) => handleInputChange("isCash", checked)}
            />
            <Label htmlFor="isCash">This is a cash payment method</Label>
          </div>

          {formData.isCash && (
            <div className="ml-6 space-y-3 p-3 bg-muted/50 rounded-md">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="isCashRounded"
                  checked={formData.isCashRounded}
                  onCheckedChange={(checked) => handleInputChange("isCashRounded", checked)}
                />
                <Label htmlFor="isCashRounded">Enable cash rounding</Label>
              </div>

              {formData.isCashRounded && (
                <div className="ml-6 grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="cashRoundPrecision">Round to (e.g. 0.05 for nickel)</Label>
                    <Input
                      id="cashRoundPrecision"
                      type="number"
                      step="0.01"
                      min="0"
                      max="1"
                      placeholder="0.05"
                      value={formData.cashRoundPrecision}
                      onChange={(e) => handleInputChange("cashRoundPrecision", e.target.value)}
                    />
                  </div>

                  <div>
                    <Label htmlFor="cashRoundMethod">Rounding Method</Label>
                    <Select
                      value={formData.cashRoundMethod}
                      onValueChange={(value) => handleInputChange("cashRoundMethod", value)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="up">Round Up</SelectItem>
                        <SelectItem value="down">Round Down</SelectItem>
                        <SelectItem value="nearest">Round to Nearest</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Other Options */}
        <div className="space-y-3">
          <div className="flex items-center space-x-2">
            <Checkbox
              id="isVoucher"
              checked={formData.isVoucher}
              onCheckedChange={(checked) => handleInputChange("isVoucher", checked)}
            />
            <Label htmlFor="isVoucher">This is a voucher/gift card payment method</Label>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox
              id="isRounded"
              checked={formData.isRounded}
              onCheckedChange={(checked) => handleInputChange("isRounded", checked)}
            />
            <Label htmlFor="isRounded">Enable amount rounding for this payment method</Label>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox
              id="isActive"
              checked={formData.isActive}
              onCheckedChange={(checked) => handleInputChange("isActive", checked)}
            />
            <Label htmlFor="isActive">Active (available for use)</Label>
          </div>
        </div>
      </div>

      {/* Submit Button */}
      <div className="flex justify-end space-x-2 pt-4">
        <Button
          type="submit"
          disabled={loading}
        >
          {loading ? "Saving..." : paymentMethod ? "Update Payment Method" : "Create Payment Method"}
        </Button>
      </div>
    </form>
  )
}