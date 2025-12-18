"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { useLocaleContext } from "@/components/locale-provider"
import { Button } from "@/components/ui/button"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { toast } from "sonner"
import {
  IconArrowLeft,
  IconPencil,
  IconTrash,
  IconUser,
  IconMail,
  IconPhone,
  IconCalendar,
  IconCurrencyDollar,
  IconBriefcase,
  IconShieldCheck,
} from "@tabler/icons-react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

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
  roleRef?: {
    id: string
    name: string
    description: string | null
  }
  allowedStores?: Array<{
    id: string
    name: string
    city: string | null
  }>
}

export default function EmployeeDetailPage() {
  const { t } = useLocaleContext()
  const params = useParams()
  const router = useRouter()
  const employeeId = params.id as string

  const [employee, setEmployee] = useState<Employee | null>(null)
  const [loading, setLoading] = useState(true)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (employeeId) {
      fetchEmployee()
    }
  }, [employeeId])

  const fetchEmployee = async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/tenant/employees/${employeeId}`)

      if (!response.ok) {
        throw new Error(t('employees.messages.fetchFailed'))
      }

      const data = await response.json()
      setEmployee(data)
    } catch (error) {
      console.error("Error fetching employee:", error)
      toast.error(t('employees.messages.fetchFailed'))
      router.push("/dashboard/employees")
    } finally {
      setLoading(false)
    }
  }

  const handleEdit = () => {
    router.push(`/dashboard/employees/${employeeId}/edit`)
  }

  const handleDelete = async () => {
    try {
      setDeleting(true)
      const response = await fetch(`/api/tenant/employees/${employeeId}`, {
        method: "DELETE",
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || t('employees.messages.deleteFailed'))
      }

      toast.success(t('employees.messages.deleteSuccess'))
      router.push("/dashboard/employees")
    } catch (error: any) {
      console.error("Error deleting employee:", error)
      toast.error(error.message || t('employees.messages.deleteFailed'))
    } finally {
      setDeleting(false)
      setShowDeleteDialog(false)
    }
  }

  const formatDate = (dateString: string | null) => {
    if (!dateString) return t('common.notSet')
    return new Date(dateString).toLocaleDateString()
  }

  const getRoleName = () => {
    if (employee?.roleRef?.name) {
      return t(`employees.roles.${employee.roleRef.name}`) || employee.roleRef.name
    }
    return employee?.role || t('common.notSet')
  }

  if (loading) {
    return (
      <div className="container mx-auto py-6 space-y-6">
        <div className="flex items-center gap-4">
          <Skeleton className="h-10 w-10" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-4 w-96" />
          </div>
        </div>
        <Skeleton className="h-96 w-full" />
      </div>
    )
  }

  if (!employee) {
    return null
  }

  return (
    <ModuleGuard moduleId="employees">
      <div className="container mx-auto py-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => router.push("/dashboard/employees")}
            >
              <IconArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-3xl font-bold tracking-tight">
                {employee.firstName} {employee.lastName}
              </h1>
              <p className="text-muted-foreground">
                {t('employees.details.subtitle')}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <PermissionGuard moduleId="employees" action="update">
              <Button onClick={handleEdit}>
                <IconPencil className="h-4 w-4 mr-2" />
                {t('common.edit')}
              </Button>
            </PermissionGuard>
            <PermissionGuard moduleId="employees" action="delete">
              <Button
                variant="destructive"
                onClick={() => setShowDeleteDialog(true)}
              >
                <IconTrash className="h-4 w-4 mr-2" />
                {t('common.delete')}
              </Button>
            </PermissionGuard>
          </div>
        </div>

        {/* Details Card */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>{t('employees.details.information')}</CardTitle>
              <Badge variant={employee.isActive ? "default" : "secondary"}>
                {employee.isActive ? t('employees.status.active') : t('employees.status.inactive')}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Basic Information */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <div className="flex items-center text-sm font-medium text-muted-foreground">
                  <IconUser className="h-4 w-4 mr-2" />
                  {t('employees.fields.firstName')}
                </div>
                <p className="text-lg">{employee.firstName}</p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center text-sm font-medium text-muted-foreground">
                  <IconUser className="h-4 w-4 mr-2" />
                  {t('employees.fields.lastName')}
                </div>
                <p className="text-lg">{employee.lastName}</p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center text-sm font-medium text-muted-foreground">
                  <IconMail className="h-4 w-4 mr-2" />
                  {t('employees.fields.email')}
                </div>
                <p className="text-lg">{employee.email || t('common.notSet')}</p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center text-sm font-medium text-muted-foreground">
                  <IconPhone className="h-4 w-4 mr-2" />
                  {t('employees.fields.phone')}
                </div>
                <p className="text-lg">{employee.phone || t('common.notSet')}</p>
              </div>
            </div>

            <Separator />

            {/* Employment Information */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <div className="flex items-center text-sm font-medium text-muted-foreground">
                  <IconBriefcase className="h-4 w-4 mr-2" />
                  {t('employees.fields.role')}
                </div>
                <p className="text-lg">{getRoleName()}</p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center text-sm font-medium text-muted-foreground">
                  <IconCurrencyDollar className="h-4 w-4 mr-2" />
                  {t('employees.fields.hourlyRate')}
                </div>
                <p className="text-lg">
                  {employee.hourlyRate ? `$${Number(employee.hourlyRate).toFixed(2)}` : t('common.notSet')}
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center text-sm font-medium text-muted-foreground">
                  <IconCalendar className="h-4 w-4 mr-2" />
                  {t('employees.fields.hiredAt')}
                </div>
                <p className="text-lg">{formatDate(employee.hiredAt)}</p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center text-sm font-medium text-muted-foreground">
                  <IconShieldCheck className="h-4 w-4 mr-2" />
                  {t('employees.fields.hasLogin')}
                </div>
                <p className="text-lg">
                  {employee.userId ? t('common.yes') : t('common.no')}
                </p>
              </div>
            </div>

            {/* Allowed Stores */}
            {employee.allowedStores && employee.allowedStores.length > 0 && (
              <>
                <Separator />
                <div className="space-y-2">
                  <div className="text-sm font-medium text-muted-foreground">
                    {t('employees.fields.allowedStores')}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {employee.allowedStores.map((allowedStore) => (
                      <Badge key={allowedStore.id} variant="outline">
                        {allowedStore.name}
                        {allowedStore.city && ` (${allowedStore.city})`}
                      </Badge>
                    ))}
                  </div>
                </div>
              </>
            )}

            <Separator />

            {/* Metadata */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm text-muted-foreground">
              <div>
                <span className="font-medium">{t('common.createdAt')}:</span>{" "}
                {formatDate(employee.createdAt)}
              </div>
              <div>
                <span className="font-medium">{t('common.updatedAt')}:</span>{" "}
                {formatDate(employee.updatedAt)}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t('employees.actions.deleteConfirm')}</AlertDialogTitle>
              <AlertDialogDescription>
                {t('employees.messages.deleteWarning', {
                  name: `${employee.firstName} ${employee.lastName}`,
                })}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDelete}
                disabled={deleting}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {deleting ? t('common.deleting') : t('common.delete')}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </ModuleGuard>
  )
}
