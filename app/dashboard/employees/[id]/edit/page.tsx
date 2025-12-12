"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { useLocaleContext } from "@/components/locale-provider"
import { Button } from "@/components/ui/button"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { IconArrowLeft } from "@tabler/icons-react"
import { EmployeeForm } from "@/components/tenant/employees"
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
  allowedStoreIds: string[]
  createdAt: string
  updatedAt: string
}

export default function EditEmployeePage() {
  const { t } = useLocaleContext()
  const params = useParams()
  const router = useRouter()
  const employeeId = params.id as string

  const [employee, setEmployee] = useState<Employee | null>(null)
  const [loading, setLoading] = useState(true)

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

  const handleSuccess = () => {
    router.push(`/dashboard/employees/${employeeId}`)
  }

  const handleClose = () => {
    router.push(`/dashboard/employees/${employeeId}`)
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
      <PermissionGuard moduleId="employees" action="update">
        <div className="container mx-auto py-6 space-y-6">
          {/* Header */}
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => router.push(`/dashboard/employees/${employeeId}`)}
            >
              <IconArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-3xl font-bold tracking-tight">
                {t('employees.actions.edit')}
              </h1>
              <p className="text-muted-foreground">
                {t('employees.messages.editDescription', {
                  name: `${employee.firstName} ${employee.lastName}`,
                })}
              </p>
            </div>
          </div>

          {/* Form Card */}
          <Card>
            <CardHeader>
              <CardTitle>{t('employees.form.title')}</CardTitle>
              <CardDescription>
                {t('employees.form.description')}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <EmployeeForm
                employee={employee}
                isOpen={true}
                onClose={handleClose}
                onSuccess={handleSuccess}
              />
            </CardContent>
          </Card>
        </div>
      </PermissionGuard>
    </ModuleGuard>
  )
}
