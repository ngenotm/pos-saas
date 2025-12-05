"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { toast } from "sonner"
import { useLocaleContext } from '@/components/locale-provider'

interface Tax {
  id: string
  name: string
  amount: number
  type: 'INCLUDE' | 'EXCLUDE'
  isActive: boolean
}

interface TaxFormProps {
  tax?: Tax
  tenantId: string | null
  storeId: string | null
  onSuccess: () => void
}

export function TaxForm({ tax, tenantId, storeId, onSuccess }: TaxFormProps) {
  const { t } = useLocaleContext()
  
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    name: tax?.name || "",
    amount: tax?.amount?.toString() || "",
    type: tax?.type || "EXCLUDE" as const,
    isActive: tax?.isActive ?? true,
  })

  useEffect(() => {
    setFormData({
      name: tax?.name || "",
      amount: tax?.amount?.toString() || "",
      type: tax?.type || "EXCLUDE",
      isActive: tax?.isActive ?? true,
    })
  }, [tax])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!tenantId) {
      toast.error("Tenant information not available")
      return
    }

    if (!storeId) {
      toast.error("Store information not available")
      return
    }

    // Validation
    if (!formData.name.trim()) {
      toast.error(t('validation.required'))
      return
    }

    if (!formData.amount || isNaN(Number(formData.amount))) {
      toast.error(t('validation.number'))
      return
    }

    const amount = Number(formData.amount)
    if (amount < 0 || amount > 100) {
      toast.error("Tax amount must be between 0 and 100")
      return
    }

    setLoading(true)
    
    try {
      const url = tax ? `/api/tenant/taxes/${tax.id}` : "/api/tenant/taxes"
      const method = tax ? "PUT" : "POST"
      
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          ...formData,
          amount: Number(formData.amount),
          tenantId,
          storeId 
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.message || "Failed to save tax")
      }

      toast.success(tax ? "Tax updated successfully" : "Tax created successfully")
      onSuccess()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "An error occurred")
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="name">{t('taxes.taxName')} *</Label>
        <Input
          id="name"
          type="text"
          placeholder={t('taxes.taxName')}
          value={formData.name}
          onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
          required
          maxLength={50}
        />
        <p className="text-xs text-muted-foreground">
          {t('validation.minLength', { count: 2 })} - {t('validation.maxLength', { count: 50 })}
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="amount">{t('taxes.amount')} *</Label>
        <Input
          id="amount"
          type="number"
          placeholder="10.5"
          value={formData.amount}
          onChange={(e) => setFormData(prev => ({ ...prev, amount: e.target.value }))}
          min="0"
          max="100"
          step="0.01"
          required
        />
        <p className="text-xs text-muted-foreground">
          Enter percentage (0-100)
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="type">{t('taxes.type')} *</Label>
        <Select
          value={formData.type}
          onValueChange={(value: 'INCLUDE' | 'EXCLUDE') => 
            setFormData(prev => ({ ...prev, type: value }))
          }
        >
          <SelectTrigger>
            <SelectValue placeholder={t('taxes.type')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="EXCLUDE">
              {t('taxes.exclude')}
            </SelectItem>
            <SelectItem value="INCLUDE">
              {t('taxes.include')}
            </SelectItem>
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          Choose how the tax is applied to product prices
        </p>
      </div>

      <div className="flex items-center space-x-2">
        <Checkbox
          id="isActive"
          checked={formData.isActive}
          onCheckedChange={(checked: boolean) => 
            setFormData(prev => ({ ...prev, isActive: checked }))
          }
        />
        <Label htmlFor="isActive">{t('common.active')}</Label>
        <span className="text-xs text-muted-foreground">
          Only active taxes can be applied to products
        </span>
      </div>

      <div className="flex gap-2">
        <Button type="submit" disabled={loading}>
          {loading ? t('common.loading') : tax ? t('taxes.editTax') : t('taxes.addTax')}
        </Button>
      </div>
    </form>
  )
}