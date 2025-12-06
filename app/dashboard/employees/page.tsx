"use client"

import { useEffect, useState } from "react"
import { useLocaleContext } from "@/components/locale-provider"
import { Button } from "@/components/ui/button"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PLAN_LIMITS } from "@/lib/plan-limits"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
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
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import {
  IconPlus,
  IconSearch,
  IconChevronLeft,
  IconChevronRight,
  IconPencil,
  IconTrash,
  IconUserPlus,
  IconKey,
  IconX,
} from "@tabler/icons-react"
import { EmployeeForm } from "@/components/tenant/employees"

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

interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

// Helper function to get translated role
const getTranslatedRole = (role: string, t: any) => {
  return t(`employees.roles.${role}`) || role
}

// Helper function to get role display name
const getRoleDisplayName = (employee: any, t: any) => {
  // If we have roleRef from the relationship, use that
  if (employee.roleRef?.name) {
    return getTranslatedRole(employee.roleRef.name, t)
  }
  // Fallback to the string role field
  return getTranslatedRole(employee.role, t)
}

export default function EmployeesPage() {  
  const { t } = useLocaleContext()
  const [employees, setEmployees] = useState<Employee[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [tenantPlan, setTenantPlan] = useState<string>("STARTER")
  const [planLimits, setPlanLimits] = useState({ maxStores: 1, maxUsers: 2, maxProducts: 50, maxEmployees: 10 })
  const [employeesWithLogin, setEmployeesWithLogin] = useState(0)
  const [isActiveFilter, setIsActiveFilter] = useState<string>("all")
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  })

  // Employee form states
  const [isEmployeeFormOpen, setIsEmployeeFormOpen] = useState(false)
  const [editingEmployee, setEditingEmployee] = useState<Employee | undefined>(undefined)

  // Login credentials dialog
  const [showCredentials, setShowCredentials] = useState(false)
  const [loginCredentials, setLoginCredentials] = useState<{
    email: string
    pin: string
    employeeName: string
  } | null>(null)

  // Fetch current tenant (authentication already verified by layout)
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
          setTenantPlan(tenant.plan || "STARTER")
          
          // Set plan limits from centralized configuration
          const limits = PLAN_LIMITS[tenant.plan as keyof typeof PLAN_LIMITS] || PLAN_LIMITS.STARTER
          setPlanLimits(limits)
        } else {
          const error = await response.json()
          console.error("Failed to load tenant:", error)
          
          if (response.status === 404) {
            // No tenant found - show friendly message
            toast.error(t('employees.messages.noTenant'), {
              description: t('employees.messages.noTenantDescription')
            })
            // Redirect to tenant signup after 2 seconds
            setTimeout(() => {
              window.location.href = "/signup"
            }, 2000)
          } else if (response.status === 401) {
            // Not authenticated
            toast.error(t('employees.messages.notAuthenticated'), {
              description: t('employees.messages.notAuthenticatedDescription')
            })
            setTimeout(() => {
              window.location.href = "/login"
            }, 1500)
          } else {
            toast.error(t('employees.messages.loadTenantFailed'), {
              description: error.error || t('employees.messages.loadTenantFailedDescription')
            })
          }
        }
      } catch (error) {
        console.error("Error loading tenant:", error)
        toast.error(t('employees.messages.connectionError'), {
          description: t('employees.messages.connectionErrorDescription')
        })
      }
    }

    // Fetch tenant on component mount (layout already verified authentication)
    fetchTenant()
  }, [])


  // Fetch employees
  const fetchEmployees = async () => {
    
    if (!tenantId) {
      toast.error(t('employees.messages.noTenantId'))
      setLoading(false)
      return
    }

    try {
      setLoading(true)
      const params = new URLSearchParams({
        page: pagination.page.toString(),
        limit: pagination.limit.toString(),
        search: search,
      })

      if (isActiveFilter !== "all") {
        params.append("isActive", isActiveFilter)
      }

      const response = await fetch(`/api/tenant/employees?${params}`)

      if (!response.ok) {
        throw new Error(t('employees.messages.fetchFailed'))
      }

      const data = await response.json()
      setEmployees(data.employees)
      setPagination(data.pagination)
      
      // Set count of employees with login access from API response
      if (data.employeesWithLogin !== undefined) {
        setEmployeesWithLogin(data.employeesWithLogin)
      }
    } catch (error) {
      console.error("Error fetching employees:", error)
      toast.error(t('employees.messages.fetchFailed'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (tenantId) {
      fetchEmployees()
    }
  }, [tenantId, pagination.page, search, isActiveFilter])

  // Handle search
  const handleSearch = (value: string) => {
    setSearch(value)
    setPagination({ ...pagination, page: 1 })
  }

  // Handle filter
  const handleFilterChange = (value: string) => {
    setIsActiveFilter(value)
    setPagination({ ...pagination, page: 1 })
  }

  // Open dialog for new employee
  const openCreateDialog = () => {
    setEditingEmployee(undefined)
    setIsEmployeeFormOpen(true)
  }

  // Open dialog for editing
  const openEditDialog = (employee: Employee) => {
    setEditingEmployee(employee)
    setIsEmployeeFormOpen(true)
  }

  // Handle employee form success
  const handleEmployeeFormSuccess = () => {
    fetchEmployees()
  }

  // Handle delete
  const handleDelete = async (id: string, name: string) => {
    if (!confirm(t('employees.messages.deleteConfirm', { name }))) {
      return
    }

    try {
      const response = await fetch(`/api/tenant/employees/${id}`, {
        method: "DELETE",
      })

      if (!response.ok) {
        throw new Error(t('employees.messages.deleteFailed'))
      }

      toast.success(t('employees.messages.deleteSuccess'))
      fetchEmployees()
    } catch (error) {
      console.error("Error deleting employee:", error)
      toast.error(t('employees.messages.deleteFailed'))
    }
  }

  // Handle enable login
  const handleEnableLogin = async (employee: Employee) => {
    if (!confirm(t('employees.messages.enableLoginConfirm', { name: `${employee.firstName} ${employee.lastName}` }))) {
      return
    }

    try {
      const response = await fetch(`/api/tenant/employees/${employee.id}/enable-login`, {
        method: "POST",
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || t('employees.messages.enableLoginFailed'))
      }

      const data = await response.json()
      
      // Show credentials dialog
      setLoginCredentials({
        email: data.credentials.email,
        pin: data.credentials.pin,
        employeeName: `${employee.firstName} ${employee.lastName}`,
      })
      setShowCredentials(true)

      toast.success(t('employees.messages.enableLoginSuccess'))
      fetchEmployees()
    } catch (error: any) {
      console.error("Error enabling login:", error)
      toast.error(error.message || t('employees.messages.enableLoginFailed'))
    }
  }

  // Handle disable login
  const handleDisableLogin = async (employee: Employee) => {
    if (!confirm(t('employees.messages.disableLoginConfirm', { name: `${employee.firstName} ${employee.lastName}` }))) {
      return
    }

    try {
      const response = await fetch(`/api/tenant/employees/${employee.id}/enable-login`, {
        method: "DELETE",
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || t('employees.messages.disableLoginFailed'))
      }

      toast.success(t('employees.messages.disableLoginSuccess'))
      fetchEmployees()
    } catch (error: any) {
      console.error("Error disabling login:", error)
      toast.error(error.message || t('employees.messages.disableLoginFailed'))
    }
  }

  // Pagination handlers
  const goToPage = (page: number) => {
    setPagination({ ...pagination, page })
  }

  return (
    <ModuleGuard moduleId="employee-management">
      <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold">{t('employees.title')}</h1>
            <p className="text-muted-foreground mt-1">
              {t('employees.subtitle')}
              {pagination.total > 0 && (
                <span className="ml-2">
                  ({pagination.total} / {planLimits.maxEmployees === 999999 ? '∞' : planLimits.maxEmployees} {t('employees.total') || 'employees'}, {employeesWithLogin} / {planLimits.maxUsers === 999999 ? '∞' : planLimits.maxUsers} {t('employees.withLogin') || 'with login'})
                </span>
              )}
            </p>
          </div>
          <PermissionGuard moduleId="employee-management" action="create">
            <Button 
              onClick={openCreateDialog}
              disabled={pagination.total >= planLimits.maxEmployees}
            >
              <IconPlus className="h-4 w-4 mr-2" />
              {t('employees.addEmployee')}
            </Button>
          </PermissionGuard>
        </div>

        {/* Employee limit reached warning */}
        {pagination.total >= planLimits.maxEmployees && (
          <div className="p-4 border rounded-lg bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-800">
            <div className="flex items-center gap-2">
              <IconUserPlus className="h-5 w-5 text-red-600" />
              <div>
                <p className="font-semibold text-red-900 dark:text-red-100">
                  {t('employees.messages.employeeLimitReached') || 'Employee Limit Reached'}
                </p>
                <p className="text-sm text-red-700 dark:text-red-300">
                  {t('employees.messages.employeeLimitReachedDescription', {
                    limit: planLimits.maxEmployees,
                    plan: tenantPlan
                  }) || `You've reached the maximum of ${planLimits.maxEmployees} employee${planLimits.maxEmployees > 1 ? 's' : ''} for your ${tenantPlan} plan.`}
                  {' '}<a href="/dashboard/subscription" className="underline font-medium">
                    {t('employees.messages.upgradePlan') || 'Upgrade your plan'}
                  </a> {t('employees.messages.toAddMoreEmployees') || 'to add more employees'}.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* User login limit reached warning */}
        {employeesWithLogin >= planLimits.maxUsers && (
          <div className="p-4 border rounded-lg bg-orange-50 dark:bg-orange-950/20 border-orange-200 dark:border-orange-800">
            <div className="flex items-center gap-2">
              <IconKey className="h-5 w-5 text-orange-600" />
              <div>
                <p className="font-semibold text-orange-900 dark:text-orange-100">
                  {t('employees.messages.userLimitReached') || 'User Login Limit Reached'}
                </p>
                <p className="text-sm text-orange-700 dark:text-orange-300">
                  {t('employees.messages.userLimitReachedDescription', {
                    limit: planLimits.maxUsers,
                    plan: tenantPlan
                  }) || `You've reached the maximum of ${planLimits.maxUsers} user login${planLimits.maxUsers > 1 ? 's' : ''} for your ${tenantPlan} plan.`}
                  {' '}You can still add employees, but cannot enable login for more users.
                  {' '}<a href="/dashboard/subscription" className="underline font-medium">
                    {t('employees.messages.upgradePlan') || 'Upgrade your plan'}
                  </a> {t('employees.messages.toAddMoreUsers') || 'to enable login for more employees'}.
                </p>
              </div>
            </div>
          </div>
        )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <IconSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
          <Input
            placeholder={t('employees.searchPlaceholder')}
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={isActiveFilter} onValueChange={handleFilterChange}>
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder={t('employees.filterByStatus')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('employees.allStatus')}</SelectItem>
            <SelectItem value="true">{t('employees.active')}</SelectItem>
            <SelectItem value="false">{t('employees.inactive')}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Employees Table */}
      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('employees.tableHeaders.name')}</TableHead>
              <TableHead>{t('employees.tableHeaders.email')}</TableHead>
              <TableHead>{t('employees.tableHeaders.phone')}</TableHead>
              <TableHead>{t('employees.tableHeaders.role')}</TableHead>
              <TableHead>{t('employees.tableHeaders.hourlyRate')}</TableHead>
              <TableHead>{t('employees.tableHeaders.hireDate')}</TableHead>
              <TableHead>{t('employees.tableHeaders.status')}</TableHead>
              <PermissionGuard moduleId="employee-management" action={['update', 'delete']}>
                <TableHead className="text-right">{t('employees.tableHeaders.actions')}</TableHead>
              </PermissionGuard>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8">
                  <div className="flex items-center justify-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                  </div>
                </TableCell>
              </TableRow>
            ) : employees.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8">
                  <div className="flex flex-col items-center gap-2">
                    <IconUserPlus className="h-12 w-12 text-muted-foreground" />
                    <p className="text-muted-foreground">
                      {search
                        ? t('employees.messages.noSearchResults')
                        : t('employees.messages.noEmployees')}
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              employees.map((employee) => (
                <TableRow key={employee.id}>
                  <TableCell className="font-medium">
                    {employee.firstName} {employee.lastName}
                  </TableCell>
                  <TableCell>{employee.email}</TableCell>
                  <TableCell>{employee.phone || "-"}</TableCell>
                  <TableCell>{getRoleDisplayName(employee, t)}</TableCell>
                  <TableCell>
                    {employee.hourlyRate
                      ? `$${parseFloat(employee.hourlyRate.toString()).toFixed(2)}`
                      : "-"}
                  </TableCell>
                  <TableCell>
                    {employee.hiredAt
                      ? new Date(employee.hiredAt).toLocaleDateString()
                      : "-"}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={employee.isActive ? "default" : "secondary"}
                    >
                      {employee.isActive ? t('employees.active') : t('employees.inactive')}
                    </Badge>
                  </TableCell>
                  <PermissionGuard moduleId="employee-management" action={['update', 'delete']}>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <PermissionGuard moduleId="employee-management" action="update">
                          {employee.userId ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDisableLogin(employee)}
                              title={t('employees.actions.disableLogin')}
                            >
                              <IconX className="h-4 w-4 text-orange-500" />
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEnableLogin(employee)}
                              title={t('employees.actions.enableLogin')}
                            >
                              <IconKey className="h-4 w-4 text-green-500" />
                            </Button>
                          )}
                        </PermissionGuard>
                        <PermissionGuard moduleId="employee-management" action="update">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditDialog(employee)}
                            title={t('employees.actions.edit')}
                          >
                            <IconPencil className="h-4 w-4" />
                          </Button>
                        </PermissionGuard>
                        <PermissionGuard moduleId="employee-management" action="delete">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              handleDelete(
                                employee.id,
                                `${employee.firstName} ${employee.lastName}`
                              )
                            }
                            title={t('employees.actions.delete')}
                          >
                            <IconTrash className="h-4 w-4 text-destructive" />
                          </Button>
                        </PermissionGuard>
                      </div>
                    </TableCell>
                  </PermissionGuard>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            {t('employees.pagination.showing', {
              start: (pagination.page - 1) * pagination.limit + 1,
              end: Math.min(pagination.page * pagination.limit, pagination.total),
              total: pagination.total
            })}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => goToPage(pagination.page - 1)}
              disabled={pagination.page === 1}
            >
              <IconChevronLeft className="h-4 w-4" />
            </Button>
            <div className="flex items-center gap-1">
              {Array.from({ length: pagination.totalPages }, (_, i) => i + 1)
                .filter(
                  (page) =>
                    page === 1 ||
                    page === pagination.totalPages ||
                    Math.abs(page - pagination.page) <= 1
                )
                .map((page, index, array) => (
                  <div key={page} className="flex items-center">
                    {index > 0 && array[index - 1] !== page - 1 && (
                      <span className="px-2 text-muted-foreground">...</span>
                    )}
                    <Button
                      variant={
                        page === pagination.page ? "default" : "outline"
                      }
                      size="sm"
                      onClick={() => goToPage(page)}
                    >
                      {page}
                    </Button>
                  </div>
                ))}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => goToPage(pagination.page + 1)}
              disabled={pagination.page === pagination.totalPages}
            >
              <IconChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Employee Form Dialog */}
      <EmployeeForm
        employee={editingEmployee}
        isOpen={isEmployeeFormOpen}
        onClose={() => setIsEmployeeFormOpen(false)}
        onSuccess={handleEmployeeFormSuccess}
      />

      {/* Login Credentials Dialog */}
      <Dialog open={showCredentials} onOpenChange={setShowCredentials}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t('employees.credentials.title')}</DialogTitle>
            <DialogDescription>
              {t('employees.credentials.description', { employeeName: loginCredentials?.employeeName })}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="rounded-lg bg-muted p-4 space-y-3">
              <div>
                <Label className="text-xs text-muted-foreground">{t('employees.credentials.username')}</Label>
                <div className="flex items-center gap-2 mt-1">
                  <Input 
                    value={loginCredentials?.email || ""} 
                    readOnly 
                    className="font-mono text-sm"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      navigator.clipboard.writeText(loginCredentials?.email || "")
                      toast.success(t('employees.credentials.emailCopied'))
                    }}
                  >
                    {t('employees.credentials.copy')}
                  </Button>
                </div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">{t('employees.credentials.tempPin')}</Label>
                <div className="flex items-center gap-2 mt-1">
                  <Input 
                    value={loginCredentials?.pin || ""} 
                    readOnly 
                    className="font-mono text-2xl font-bold text-center tracking-widest"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      navigator.clipboard.writeText(loginCredentials?.pin || "")
                      toast.success(t('employees.credentials.pinCopied'))
                    }}
                  >
                    {t('employees.credentials.copy')}
                  </Button>
                </div>
              </div>
            </div>
            <div className="rounded-lg bg-orange-50 dark:bg-orange-950 p-4">
              <p className="text-sm text-orange-800 dark:text-orange-200">
                <strong>{t('employees.credentials.important')}</strong> {t('employees.credentials.securityNote')}
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => setShowCredentials(false)}>
              {t('employees.credentials.done')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </div>
    </ModuleGuard>
  )
}
