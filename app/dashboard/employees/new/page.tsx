"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useLocaleContext } from "@/components/locale-provider"
import { Button } from "@/components/ui/button"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { IconArrowLeft } from "@tabler/icons-react"
import { EmployeeForm } from "@/components/tenant/employees"

export default function NewEmployeePage() {
  const { t } = useLocaleContext()
  const router = useRouter()
  const [showCredentials, setShowCredentials] = useState(false)
  const [loginCredentials, setLoginCredentials] = useState<{
    email: string
    pin: string
    employeeName: string
  } | null>(null)

  const handleSuccess = (credentials?: any) => {
    if (credentials) {
      setLoginCredentials(credentials)
      setShowCredentials(true)
    } else {
      router.push("/dashboard/employees")
    }
  }

  const handleClose = () => {
    router.push("/dashboard/employees")
  }

  return (
    <ModuleGuard moduleId="employees">
      <PermissionGuard moduleId="employees" action="create">
        <div className="container mx-auto py-6 space-y-6">
          {/* Header */}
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
                {t('employees.actions.create')}
              </h1>
              <p className="text-muted-foreground">
                {t('employees.messages.createDescription')}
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
