"use client"

import { useState, useEffect } from "react"
import { useLocaleContext } from "@/components/locale-provider"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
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
  roleId: string | null
  role: string
  hourlyRate: number | null
  isActive: boolean
  hiredAt: string | null
  allowedStoreIds: string[]
  // PIN Authentication
  pin: string | null
  pinSalt: string | null
  pinAttempts: number
  pinLockedUntil: string | null
  // POS Permissions
  canProcessRefunds: boolean
  canApplyDiscounts: boolean
  canOpenCashDrawer: boolean
  canVoidOrders: boolean
  canAccessReports: boolean
  maxDiscountPercent: number | null
  createdAt: string
  updatedAt: string
}

interface EmployeeFormData {
  firstName: string
  lastName: string
  email: string
  phone: string
  roleId: string
  role: string
  hourlyRate: string
  hiredAt: string
  isActive: boolean
  allowedStoreIds: string[]
  // PIN Authentication
  pin: string
  // POS Permissions
  canProcessRefunds: boolean
  canApplyDiscounts: boolean
  canOpenCashDrawer: boolean
  canVoidOrders: boolean
  canAccessReports: boolean
  maxDiscountPercent: string
}

interface EmployeeFormProps {
  employee?: Employee
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
}

// Helper function to get translated role
const getTranslatedRole = (role: string, t: any) => {
  return t(`employees.roles.${role}`) || role
}

interface Role {
  id: string
  name: string
  description: string | null
}

interface Store {
  id: string
  name: string
  city?: string | null
  isActive: boolean
}

export function EmployeeForm({ employee, isOpen, onClose, onSuccess }: EmployeeFormProps) {
  const { t } = useLocaleContext()
  const isEditMode = !!employee
  const [submitting, setSubmitting] = useState(false)
  const [roles, setRoles] = useState<Role[]>([])
  const [stores, setStores] = useState<Store[]>([])
  const [loadingRoles, setLoadingRoles] = useState(false)
  const [loadingStores, setLoadingStores] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [formData, setFormData] = useState<EmployeeFormData>({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    roleId: "",
    role: "",
    hourlyRate: "",
    hiredAt: "",
    isActive: true,
    allowedStoreIds: [],
    // PIN Authentication
    pin: "",
    // POS Permissions
    canProcessRefunds: false,
    canApplyDiscounts: true,
    canOpenCashDrawer: true,
    canVoidOrders: false,
    canAccessReports: false,
    maxDiscountPercent: "",
  })

  // Handle client-side mounting
  useEffect(() => {
    setMounted(true)
  }, [])

  // Fetch roles when dialog opens
  useEffect(() => {
    if (isOpen && roles.length === 0 && mounted) {
      fetchRoles()
    }
    if (isOpen && stores.length === 0 && mounted) {
      fetchStores()
    }
  }, [isOpen, mounted])

  // Reset form when employee changes or dialog opens
  useEffect(() => {
    if (isOpen && mounted) {
      if (employee) {
        // Format date safely on client side only with consistent timezone
        const formatDate = (dateString: string | null) => {
          if (!dateString || typeof window === 'undefined') return ""
          try {
            const date = new Date(dateString)
            // Ensure consistent formatting regardless of locale/timezone
            const year = date.getFullYear()
            const month = String(date.getMonth() + 1).padStart(2, '0')
            const day = String(date.getDate()).padStart(2, '0')
            return `${year}-${month}-${day}`
          } catch {
            return ""
          }
        }

        setFormData({
          firstName: employee.firstName,
          lastName: employee.lastName,
          email: employee.email || "",
          phone: employee.phone || "",
          roleId: employee.roleId || "",
          role: employee.role,
          hourlyRate: employee.hourlyRate?.toString() || "",
          hiredAt: formatDate(employee.hiredAt),
          isActive: employee.isActive,
          allowedStoreIds: employee.allowedStoreIds || [],
          // PIN Authentication
          pin: "", // Don't populate PIN for security
          // POS Permissions
          canProcessRefunds: employee.canProcessRefunds || false,
          canApplyDiscounts: employee.canApplyDiscounts ?? true,
          canOpenCashDrawer: employee.canOpenCashDrawer ?? true,
          canVoidOrders: employee.canVoidOrders || false,
          canAccessReports: employee.canAccessReports || false,
          maxDiscountPercent: employee.maxDiscountPercent?.toString() || "",
        })
      } else {
        setFormData({
          firstName: "",
          lastName: "",
          email: "",
          phone: "",
          roleId: "",
          role: "",
          hourlyRate: "",
          hiredAt: "",
          isActive: true,
          allowedStoreIds: [],
          // PIN Authentication
          pin: "",
          // POS Permissions
          canProcessRefunds: false,
          canApplyDiscounts: true,
          canOpenCashDrawer: true,
          canVoidOrders: false,
          canAccessReports: false,
          maxDiscountPercent: "",
        })
      }
    }
  }, [employee, isOpen, mounted])

  const fetchRoles = async () => {
    // Only fetch on client side
    if (typeof window === 'undefined') {
      return
    }

    try {
      setLoadingRoles(true)
      // First, get the current tenant ID
      const tenantResponse = await fetch('/api/tenant/current')
      if (!tenantResponse.ok) {
        throw new Error('Could not get tenant information')
      }
      
      const tenantData = await tenantResponse.json()
      const response = await fetch(`/api/tenant/roles?tenantId=${tenantData.id}`)
      
      if (response.ok) {
        const data = await response.json()
        setRoles(data.roles || data)
      } else {
        // If roles API fails, use fallback roles
        const fallbackRoles = [
          { id: 'Administrator', name: 'Administrator', description: 'Full system access' },
          { id: 'Store Manager', name: 'Store Manager', description: 'Store management and operations' },
          { id: 'Assistant Manager', name: 'Assistant Manager', description: 'Assistant management role' },
          { id: 'Inventory Manager', name: 'Inventory Manager', description: 'Inventory and product management' },
          { id: 'Cashier', name: 'Cashier', description: 'Point of sale operations' },
          { id: 'Sales Associate', name: 'Sales Associate', description: 'Sales and customer service' },
          { id: 'Customer Service', name: 'Customer Service', description: 'Customer support and service' },
        ]
        setRoles(fallbackRoles)
      }
    } catch (error) {
      console.error('Error fetching roles:', error)
      // Use fallback roles on error
      const fallbackRoles = [
        { id: 'Administrator', name: 'Administrator', description: 'Full system access' },
        { id: 'Store Manager', name: 'Store Manager', description: 'Store management and operations' },
        { id: 'Cashier', name: 'Cashier', description: 'Point of sale operations' },
        { id: 'Sales Associate', name: 'Sales Associate', description: 'Sales and customer service' },
      ]
      setRoles(fallbackRoles)
    } finally {
      setLoadingRoles(false)
    }
  }

  const fetchStores = async () => {
    // Only fetch on client side
    if (typeof window === 'undefined') {
      return
    }

    try {
      setLoadingStores(true)
      // Get the current tenant ID
      const tenantResponse = await fetch('/api/tenant/current')
      if (!tenantResponse.ok) {
        throw new Error('Could not get tenant information')
      }
      
      const tenantData = await tenantResponse.json()
      // Bypass store filtering to show ALL stores for employee management
      const response = await fetch(`/api/tenant/stores?tenantId=${tenantData.id}&limit=100&bypassFilter=true`)
      
      if (response.ok) {
        const data = await response.json()
        const activeStores = (data.stores || []).filter((store: Store) => store.isActive)
        setStores(activeStores)
      }
    } catch (error) {
      console.error('Error fetching stores:', error)
      toast.error(t('employees.form.errorLoadingStores') || 'Failed to load stores')
    } finally {
      setLoadingStores(false)
    }
  }

  const handleClose = () => {
    onClose()
    setSubmitting(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // Prevent submission during hydration
    if (!mounted || typeof window === 'undefined') {
      return
    }

    if (!formData.firstName || !formData.lastName || !formData.role || 
        formData.role === '__loading__' || formData.role === '__no_roles__') {
      toast.error(t('employees.form.requiredFields'))
      return
    }

    // Validate role is one of the available roles (only after roles are loaded)
    if (roles.length > 0 && !loadingRoles && !roles.some(role => role.name === formData.role)) {
      toast.error(t('employees.form.invalidRole') || 'Invalid role selected')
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

  // Prevent hydration mismatch by not rendering until mounted
  if (!mounted) {
    return null
  }

  // Additional check for client-side only rendering
  if (typeof window === 'undefined') {
    return null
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
                onValueChange={(value) => {
                  // Prevent selection of placeholder values
                  if (value !== '__loading__' && value !== '__no_roles__') {
                    // Find the selected role to get its ID
                    const selectedRole = roles.find(r => r.name === value)
                    setFormData({ 
                      ...formData, 
                      role: value,
                      roleId: selectedRole?.id || ""
                    })
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder={t('employees.form.roleSelect')} />
                </SelectTrigger>
                <SelectContent>
                  {loadingRoles ? (
                    <SelectItem value="__loading__" disabled>
                      {t('employees.form.loadingRoles') || 'Loading roles...'}
                    </SelectItem>
                  ) : roles.length > 0 ? (
                    roles.map((role) => (
                      <SelectItem key={role.id} value={role.name}>
                        {getTranslatedRole(role.name, t)}
                        {role.description && (
                          <span className="text-xs text-muted-foreground ml-2">
                            - {role.description}
                          </span>
                        )}
                      </SelectItem>
                    ))
                  ) : (
                    <SelectItem value="__no_roles__" disabled>
                      {t('employees.form.noRoles') || 'No roles available'}
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>

            {/* PIN for POS */}
            <div className="grid gap-2">
              <Label htmlFor="pin">
                {t('employees.form.pin') || 'POS PIN'}
              </Label>
              <Input
                id="pin"
                type="password"
                value={formData.pin}
                onChange={(e) => {
                  // Only allow digits and limit to 6 characters
                  const value = e.target.value.replace(/\D/g, '').slice(0, 6)
                  setFormData({ ...formData, pin: value })
                }}
                placeholder={t('employees.form.pinPlaceholder') || '4-6 digit PIN'}
                maxLength={6}
              />
              <p className="text-xs text-muted-foreground">
                {t('employees.form.pinHelp') || 'Optional 4-6 digit PIN for POS authentication. Leave empty to keep current PIN.'}
              </p>
            </div>

            {/* POS Permissions Section */}
            <div className="space-y-3 pt-2">
              <Label className="text-base font-semibold">
                {t('employees.form.posPermissions') || 'POS Permissions'}
              </Label>
              
              <div className="space-y-3 pl-4 border-l-2 border-muted">
                {/* Can Process Refunds */}
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="canProcessRefunds"
                    checked={formData.canProcessRefunds}
                    onCheckedChange={(checked) =>
                      setFormData({ ...formData, canProcessRefunds: checked === true })
                    }
                  />
                  <div className="grid gap-1.5 leading-none">
                    <Label htmlFor="canProcessRefunds" className="text-sm font-normal cursor-pointer">
                      {t('employees.form.canProcessRefunds') || 'Can Process Refunds'}
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      {t('employees.form.canProcessRefundsHelp') || 'Allow employee to process customer refunds'}
                    </p>
                  </div>
                </div>

                {/* Can Apply Discounts */}
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="canApplyDiscounts"
                    checked={formData.canApplyDiscounts}
                    onCheckedChange={(checked) =>
                      setFormData({ ...formData, canApplyDiscounts: checked === true })
                    }
                  />
                  <div className="grid gap-1.5 leading-none">
                    <Label htmlFor="canApplyDiscounts" className="text-sm font-normal cursor-pointer">
                      {t('employees.form.canApplyDiscounts') || 'Can Apply Discounts'}
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      {t('employees.form.canApplyDiscountsHelp') || 'Allow employee to apply discounts'}
                    </p>
                  </div>
                </div>

                {/* Max Discount Percent */}
                {formData.canApplyDiscounts && (
                  <div className="grid gap-2 pl-6">
                    <Label htmlFor="maxDiscountPercent" className="text-sm">
                      {t('employees.form.maxDiscountPercent') || 'Max Discount %'}
                    </Label>
                    <Input
                      id="maxDiscountPercent"
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      value={formData.maxDiscountPercent}
                      onChange={(e) =>
                        setFormData({ ...formData, maxDiscountPercent: e.target.value })
                      }
                      placeholder={t('employees.form.maxDiscountPlaceholder') || 'e.g., 15.00'}
                    />
                    <p className="text-xs text-muted-foreground">
                      {t('employees.form.maxDiscountHelp') || 'Leave empty for unlimited discount permission'}
                    </p>
                  </div>
                )}

                {/* Can Open Cash Drawer */}
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="canOpenCashDrawer"
                    checked={formData.canOpenCashDrawer}
                    onCheckedChange={(checked) =>
                      setFormData({ ...formData, canOpenCashDrawer: checked === true })
                    }
                  />
                  <div className="grid gap-1.5 leading-none">
                    <Label htmlFor="canOpenCashDrawer" className="text-sm font-normal cursor-pointer">
                      {t('employees.form.canOpenCashDrawer') || 'Can Open Cash Drawer'}
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      {t('employees.form.canOpenCashDrawerHelp') || 'Allow employee to open cash drawer manually'}
                    </p>
                  </div>
                </div>

                {/* Can Void Orders */}
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="canVoidOrders"
                    checked={formData.canVoidOrders}
                    onCheckedChange={(checked) =>
                      setFormData({ ...formData, canVoidOrders: checked === true })
                    }
                  />
                  <div className="grid gap-1.5 leading-none">
                    <Label htmlFor="canVoidOrders" className="text-sm font-normal cursor-pointer">
                      {t('employees.form.canVoidOrders') || 'Can Void Orders'}
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      {t('employees.form.canVoidOrdersHelp') || 'Allow employee to void/cancel orders'}
                    </p>
                  </div>
                </div>

                {/* Can Access Reports */}
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="canAccessReports"
                    checked={formData.canAccessReports}
                    onCheckedChange={(checked) =>
                      setFormData({ ...formData, canAccessReports: checked === true })
                    }
                  />
                  <div className="grid gap-1.5 leading-none">
                    <Label htmlFor="canAccessReports" className="text-sm font-normal cursor-pointer">
                      {t('employees.form.canAccessReports') || 'Can Access Reports'}
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      {t('employees.form.canAccessReportsHelp') || 'Allow employee to view sales reports'}
                    </p>
                  </div>
                </div>
              </div>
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

            {/* Allowed Stores - Transfer List with Drag & Drop */}
            <div className="grid gap-2">
              <Label>
                {t('employees.form.allowedStores') || 'Allowed Stores'}
              </Label>
              {loadingStores ? (
                <div className="rounded-md border p-4 text-center">
                  <p className="text-sm text-muted-foreground">
                    {t('employees.form.loadingStores') || 'Loading stores...'}
                  </p>
                </div>
              ) : stores.length === 0 ? (
                <div className="rounded-md border p-4 text-center">
                  <p className="text-sm text-muted-foreground">
                    {t('employees.form.noStores') || 'No stores available'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-[1fr_auto_1fr] gap-3">
                  {/* All Stores (Left) */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between px-3 py-2 bg-muted rounded-t-md">
                      <span className="text-sm font-medium">
                        {t('employees.form.allStores') || 'All Stores'}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {stores.length}
                      </span>
                    </div>
                    <div className="rounded-md border max-h-64 overflow-y-auto">
                      {stores.map((store) => {
                        const isSelected = formData.allowedStoreIds.includes(store.id)
                        return (
                          <div
                            key={store.id}
                            className={`flex items-center justify-between p-3 border-b last:border-b-0 transition-colors ${
                              isSelected 
                                ? 'bg-primary/5 opacity-50 cursor-default' 
                                : 'hover:bg-muted/50 cursor-pointer'
                            }`}
                            onClick={() => {
                              if (!isSelected) {
                                setFormData({
                                  ...formData,
                                  allowedStoreIds: [...formData.allowedStoreIds, store.id]
                                })
                              }
                            }}
                          >
                            <div className="flex-1">
                              <p className={`text-sm font-medium ${isSelected ? 'text-muted-foreground' : ''}`}>
                                {store.name}
                              </p>
                              {store.city && (
                                <p className="text-xs text-muted-foreground">{store.city}</p>
                              )}
                            </div>
                            {isSelected ? (
                              <span className="ml-2 text-xs px-2 py-1 rounded bg-primary/10 text-primary">
                                ✓ Selected
                              </span>
                            ) : (
                              <button
                                type="button"
                                className="ml-2 text-xs px-2 py-1 rounded hover:bg-primary/10 text-primary"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setFormData({
                                    ...formData,
                                    allowedStoreIds: [...formData.allowedStoreIds, store.id]
                                  })
                                }}
                              >
                                →
                              </button>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  {/* Transfer Buttons (Center) */}
                  <div className="flex flex-col items-center justify-center gap-2 pt-8">
                    <button
                      type="button"
                      className="p-2 rounded border hover:bg-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      onClick={() => {
                        setFormData({ ...formData, allowedStoreIds: stores.map(s => s.id) })
                      }}
                      disabled={formData.allowedStoreIds.length === stores.length}
                      title={t('employees.form.addAll') || 'Add all stores'}
                    >
                      <span className="text-sm">⇉</span>
                    </button>
                    <button
                      type="button"
                      className="p-2 rounded border hover:bg-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      onClick={() => {
                        setFormData({ ...formData, allowedStoreIds: [] })
                      }}
                      disabled={formData.allowedStoreIds.length === 0}
                      title={t('employees.form.removeAll') || 'Remove all stores'}
                    >
                      <span className="text-sm">⇇</span>
                    </button>
                  </div>

                  {/* Selected Stores (Right) */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between px-3 py-2 bg-primary/10 rounded-t-md">
                      <span className="text-sm font-medium">
                        {t('employees.form.selectedStores') || 'Selected Stores'}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formData.allowedStoreIds.length}
                      </span>
                    </div>
                    <div className="rounded-md border max-h-64 overflow-y-auto">
                      {formData.allowedStoreIds.length === 0 ? (
                        <div className="p-4 text-center text-sm text-muted-foreground">
                          {t('employees.form.noStoresSelected') || 'No stores selected = access to all'}
                        </div>
                      ) : (
                        formData.allowedStoreIds
                          .map(id => stores.find(s => s.id === id))
                          .filter(Boolean)
                          .map((store) => (
                            <div
                              key={store!.id}
                              className="flex items-center justify-between p-3 hover:bg-muted/50 cursor-pointer border-b last:border-b-0 transition-colors"
                              onClick={() => {
                                setFormData({
                                  ...formData,
                                  allowedStoreIds: formData.allowedStoreIds.filter(id => id !== store!.id)
                                })
                              }}
                            >
                              <button
                                type="button"
                                className="mr-2 text-xs px-2 py-1 rounded hover:bg-primary/10 text-primary"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setFormData({
                                    ...formData,
                                    allowedStoreIds: formData.allowedStoreIds.filter(id => id !== store!.id)
                                  })
                                }}
                              >
                                ←
                              </button>
                              <div className="flex-1">
                                <p className="text-sm font-medium">{store!.name}</p>
                                {store!.city && (
                                  <p className="text-xs text-muted-foreground">{store!.city}</p>
                                )}
                              </div>
                            </div>
                          ))
                      )}
                    </div>
                  </div>
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                {formData.allowedStoreIds.length === 0 
                  ? (t('employees.form.allowedStoresHelp') || 'Empty selection = access to all stores')
                  : (t('employees.form.allowedStoresSelected') || `${formData.allowedStoreIds.length} store(s) selected`)}
              </p>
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