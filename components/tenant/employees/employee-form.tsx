"use client"

import { useState, useEffect } from "react"
import { useLocaleContext } from "@/components/locale-provider"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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
import { toast } from "sonner"

interface Employee {
  id: string
  userId: string | null
  firstName: string
  lastName: string
  email: string | null
  phone: string | null
  role: string
  hourlyRate: number | null
  isActive: boolean
  hiredAt: string | null
  createdAt: string
  updatedAt: string
}

interface EmployeeFormData {
  firstName: string
  lastName: string
  email: string
  phone: string
  role: string
  hourlyRate: string
  hiredAt: string
  isActive: boolean
}

interface EmployeeFormProps {
  employee?: Employee
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
}

// Employee roles with English keys for API compatibility
const EMPLOYEE_ROLES = [
  "Cashier",
  "Sales Associate", 
  "Store Manager",
  "Assistant Manager",
  "Inventory Manager",
  "Customer Service",
  "Security",
  "Maintenance",
  "Administrator",
]

// Helper function to get translated role
const getTranslatedRole = (role: string, t: any) => {
  return t(`employees.roles.${role}`) || role
}

export function EmployeeForm({ employee, isOpen, onClose, onSuccess }: EmployeeFormProps) {
  const { t } = useLocaleContext()
  const isEditMode = !!employee
  const [submitting, setSubmitting] = useState(false)
  const [formData, setFormData] = useState<EmployeeFormData>({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    role: "",
    hourlyRate: "",
    hiredAt: "",
    isActive: true,
  })

  // Reset form when employee changes or dialog opens
  useEffect(() => {
    if (isOpen) {
      if (employee) {
        setFormData({
          firstName: employee.firstName,
          lastName: employee.lastName,
          email: employee.email || "",
          phone: employee.phone || "",
          role: employee.role,
          hourlyRate: employee.hourlyRate?.toString() || "",
          hiredAt: employee.hiredAt ? new Date(employee.hiredAt).toISOString().split('T')[0] : "",
          isActive: employee.isActive,
        })
      } else {
        setFormData({
          firstName: "",
          lastName: "",
          email: "",
          phone: "",
          role: "",
          hourlyRate: "",
          hiredAt: "",
          isActive: true,
        })
      }
    }
  }, [employee, isOpen])

  const handleClose = () => {
    onClose()
    setSubmitting(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.firstName || !formData.lastName || !formData.role) {
      toast.error(t('employees.form.requiredFields'))
      return
    }

    setSubmitting(true)

    try {
      const url = isEditMode
        ? `/api/tenant/employees/${employee.id}`
        : "/api/tenant/employees"

      const response = await fetch(url, {
        method: isEditMode ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || t('employees.messages.saveFailed'))
      }

      toast.success(
        isEditMode ? t('employees.messages.updateSuccess') : t('employees.messages.createSuccess')
      )
      onSuccess()
      handleClose()
    } catch (error: any) {
      console.error("Error saving employee:", error)
      toast.error(error.message || t('employees.messages.saveFailed'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isEditMode ? t('employees.form.editTitle') : t('employees.form.addTitle')}
          </DialogTitle>
          <DialogDescription>
            {isEditMode
              ? t('employees.form.editDescription')
              : t('employees.form.addDescription')}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 py-4">
            {/* First Name */}
            <div className="grid gap-2">
              <Label htmlFor="firstName">
                {t('employees.form.firstNameRequired')}
              </Label>
              <Input
                id="firstName"
                value={formData.firstName}
                onChange={(e) =>
                  setFormData({ ...formData, firstName: e.target.value })
                }
                placeholder={t('employees.form.firstNamePlaceholder')}
                required
              />
            </div>

            {/* Last Name */}
            <div className="grid gap-2">
              <Label htmlFor="lastName">
                {t('employees.form.lastNameRequired')}
              </Label>
              <Input
                id="lastName"
                value={formData.lastName}
                onChange={(e) =>
                  setFormData({ ...formData, lastName: e.target.value })
                }
                placeholder={t('employees.form.lastNamePlaceholder')}
                required
              />
            </div>

            {/* Email */}
            <div className="grid gap-2">
              <Label htmlFor="email">
                {t('employees.email')}
              </Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) =>
                  setFormData({ ...formData, email: e.target.value })
                }
                placeholder={t('employees.form.emailPlaceholder')}
              />
              <p className="text-xs text-muted-foreground">
                {t('employees.form.emailHelp')}
              </p>
            </div>

            {/* Phone */}
            <div className="grid gap-2">
              <Label htmlFor="phone">{t('employees.phone')}</Label>
              <Input
                id="phone"
                type="tel"
                value={formData.phone}
                onChange={(e) =>
                  setFormData({ ...formData, phone: e.target.value })
                }
                placeholder={t('employees.form.phonePlaceholder')}
              />
            </div>

            {/* Role */}
            <div className="grid gap-2">
              <Label htmlFor="role">
                {t('employees.form.roleRequired')}
              </Label>
              <Select
                value={formData.role}
                onValueChange={(value) =>
                  setFormData({ ...formData, role: value })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder={t('employees.form.roleSelect')} />
                </SelectTrigger>
                <SelectContent>
                  {EMPLOYEE_ROLES.map((role) => (
                    <SelectItem key={role} value={role}>
                      {getTranslatedRole(role, t)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Hourly Rate */}
            <div className="grid gap-2">
              <Label htmlFor="hourlyRate">{t('employees.hourlyRateLabel')}</Label>
              <Input
                id="hourlyRate"
                type="number"
                step="0.01"
                min="0"
                value={formData.hourlyRate}
                onChange={(e) =>
                  setFormData({ ...formData, hourlyRate: e.target.value })
                }
                placeholder={t('employees.form.hourlyRatePlaceholder')}
              />
            </div>

            {/* Hired At */}
            <div className="grid gap-2">
              <Label htmlFor="hiredAt">{t('employees.hireDate')}</Label>
              <Input
                id="hiredAt"
                type="date"
                value={formData.hiredAt}
                onChange={(e) =>
                  setFormData({ ...formData, hiredAt: e.target.value })
                }
              />
            </div>

            {/* Status */}
            <div className="grid gap-2">
              <Label htmlFor="isActive">{t('employees.form.statusLabel')}</Label>
              <Select
                value={formData.isActive ? "active" : "inactive"}
                onValueChange={(value) =>
                  setFormData({ ...formData, isActive: value === "active" })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">{t('employees.active')}</SelectItem>
                  <SelectItem value="inactive">{t('employees.inactive')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={submitting}
            >
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? t('employees.form.saving') : isEditMode ? t('employees.form.update') : t('employees.form.create')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}