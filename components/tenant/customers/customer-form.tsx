"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "sonner"
import { useLocaleContext } from '@/components/locale-provider'

interface Customer {
  id: string
  firstName: string
  lastName: string
  email?: string
  phone?: string
  address?: string
  city?: string
  state?: string
  zipCode?: string
  country?: string
  notes?: string
  isActive: boolean
}

interface CustomerFormProps {
  customer?: Customer
  tenantId: string | null
  onSuccess: () => void
}

export function CustomerForm({ customer, tenantId, onSuccess }: CustomerFormProps) {
  const { t } = useLocaleContext()
  
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    firstName: customer?.firstName || "",
    lastName: customer?.lastName || "",
    email: customer?.email || "",
    phone: customer?.phone || "",
    address: customer?.address || "",
    city: customer?.city || "",
    state: customer?.state || "",
    zipCode: customer?.zipCode || "",
    country: customer?.country || "",
    notes: customer?.notes || "",
    isActive: customer?.isActive ?? true,
  })

  useEffect(() => {
    setFormData({
      firstName: customer?.firstName || "",
      lastName: customer?.lastName || "",
      email: customer?.email || "",
      phone: customer?.phone || "",
      address: customer?.address || "",
      city: customer?.city || "",
      state: customer?.state || "",
      zipCode: customer?.zipCode || "",
      country: customer?.country || "",
      notes: customer?.notes || "",
      isActive: customer?.isActive ?? true,
    })
  }, [customer])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!tenantId) {
      toast.error("Tenant information not available")
      return
    }

    // Validation
    if (!formData.firstName.trim()) {
      toast.error(t('validation.required'))
      return
    }

    if (!formData.lastName.trim()) {
      toast.error(t('validation.required'))
      return
    }

    // Email validation if provided
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      toast.error("Please enter a valid email address")
      return
    }

    setLoading(true)
    
    try {
      const url = customer ? `/api/tenant/customers/${customer.id}` : "/api/tenant/customers"
      const method = customer ? "PUT" : "POST"
      
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          ...formData,
          tenantId
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.message || "Failed to save customer")
      }

      toast.success(customer ? "Customer updated successfully" : "Customer created successfully")
      onSuccess()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "An error occurred")
    } finally {
      setLoading(false)
    }
  }

  const handleInputChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Personal Information */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="firstName">{t('customers.firstName')} *</Label>
          <Input
            id="firstName"
            type="text"
            placeholder={t('customers.firstName')}
            value={formData.firstName}
            onChange={(e) => handleInputChange("firstName", e.target.value)}
            required
            maxLength={50}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="lastName">{t('customers.lastName')} *</Label>
          <Input
            id="lastName"
            type="text"
            placeholder={t('customers.lastName')}
            value={formData.lastName}
            onChange={(e) => handleInputChange("lastName", e.target.value)}
            required
            maxLength={50}
          />
        </div>
      </div>

      {/* Contact Information */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="email">{t('customers.email')}</Label>
          <Input
            id="email"
            type="email"
            placeholder={t('customers.email')}
            value={formData.email}
            onChange={(e) => handleInputChange("email", e.target.value)}
            maxLength={100}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="phone">{t('customers.phone')}</Label>
          <Input
            id="phone"
            type="tel"
            placeholder={t('customers.phone')}
            value={formData.phone}
            onChange={(e) => handleInputChange("phone", e.target.value)}
            maxLength={20}
          />
        </div>
      </div>

      {/* Address Information */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold">{t('customers.address')}</h3>
        
        <div className="space-y-2">
          <Label htmlFor="address">{t('customers.streetAddress')}</Label>
          <Input
            id="address"
            type="text"
            placeholder={t('customers.streetAddress')}
            value={formData.address}
            onChange={(e) => handleInputChange("address", e.target.value)}
            maxLength={200}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label htmlFor="city">{t('customers.city')}</Label>
            <Input
              id="city"
              type="text"
              placeholder={t('customers.city')}
              value={formData.city}
              onChange={(e) => handleInputChange("city", e.target.value)}
              maxLength={50}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="state">{t('customers.state')}</Label>
            <Input
              id="state"
              type="text"
              placeholder={t('customers.state')}
              value={formData.state}
              onChange={(e) => handleInputChange("state", e.target.value)}
              maxLength={50}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="zipCode">{t('customers.zipCode')}</Label>
            <Input
              id="zipCode"
              type="text"
              placeholder={t('customers.zipCode')}
              value={formData.zipCode}
              onChange={(e) => handleInputChange("zipCode", e.target.value)}
              maxLength={20}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="country">{t('customers.country')}</Label>
          <Input
            id="country"
            type="text"
            placeholder={t('customers.country')}
            value={formData.country}
            onChange={(e) => handleInputChange("country", e.target.value)}
            maxLength={50}
          />
        </div>
      </div>

      {/* Notes */}
      <div className="space-y-2">
        <Label htmlFor="notes">{t('customers.notes')}</Label>
        <Textarea
          id="notes"
          placeholder={t('customers.notes')}
          value={formData.notes}
          onChange={(e) => handleInputChange("notes", e.target.value)}
          rows={3}
          maxLength={500}
        />
        <p className="text-xs text-muted-foreground">
          Additional information about the customer (max 500 characters)
        </p>
      </div>

      {/* Active Status */}
      <div className="flex items-center space-x-2">
        <Checkbox
          id="isActive"
          checked={formData.isActive}
          onCheckedChange={(checked: boolean) => handleInputChange("isActive", checked)}
        />
        <Label htmlFor="isActive">{t('common.active')}</Label>
        <span className="text-xs text-muted-foreground">
          Active customers can place orders and appear in searches
        </span>
      </div>

      {/* Submit Button */}
      <div className="flex gap-2">
        <Button type="submit" disabled={loading}>
          {loading ? t('common.loading') : customer ? t('customers.updateCustomer') : t('customers.addCustomer')}
        </Button>
      </div>
    </form>
  )
}