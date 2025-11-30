"use client"

import { useLocaleContext } from "@/components/locale-provider"

export default function TestEmployeePage() {
  const { t, locale } = useLocaleContext()

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">Employee Page Translation Test</h1>
      <p className="mb-2">Current Language: <strong>{locale}</strong></p>
      
      <div className="space-y-2">
        <p><strong>Title:</strong> {t('employees.title')}</p>
        <p><strong>Subtitle:</strong> {t('employees.subtitle')}</p>
        <p><strong>Add Employee:</strong> {t('employees.addEmployee')}</p>
        <p><strong>Search Placeholder:</strong> {t('employees.searchPlaceholder')}</p>
        <p><strong>First Name:</strong> {t('employees.firstName')}</p>
        <p><strong>Role:</strong> {t('employees.role')}</p>
        <p><strong>Active:</strong> {t('employees.active')}</p>
        <p><strong>Inactive:</strong> {t('employees.inactive')}</p>
        <p><strong>Cashier Role:</strong> {t('employees.roles.Cashier')}</p>
        <p><strong>Store Manager Role:</strong> {t('employees.roles.Store Manager')}</p>
        <p><strong>Required Fields Message:</strong> {t('employees.form.requiredFields')}</p>
        <p><strong>Create Success:</strong> {t('employees.messages.createSuccess')}</p>
        <p><strong>No Employees:</strong> {t('employees.messages.noEmployees')}</p>
        <p><strong>Delete Confirm (with name):</strong> {t('employees.messages.deleteConfirm', { name: 'John Doe' })}</p>
        <p><strong>Pagination:</strong> {t('employees.pagination.showing', { start: 1, end: 10, total: 25 })}</p>
      </div>
    </div>
  )
}