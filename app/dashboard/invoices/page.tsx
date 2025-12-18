"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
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
  IconEye,
  IconEdit,
  IconTrash,
  IconChevronLeft,
  IconChevronRight,
  IconSend,
  IconBan,
  IconReceipt,
} from "@tabler/icons-react"
import { useRouter } from "next/navigation"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"
import { useSelectedStore } from "@/hooks/use-selected-store"

interface Invoice {
  id: string
  invoiceNumber: string
  invoiceDate: string
  dueDate?: string
  billTo?: string
  subtotal: number
  taxAmount: number
  discountAmount: number
  total: number
  amountPaid: number
  amountDue: number
  status: string
  paymentStatus: string
  customer?: {
    id: string
    firstName: string
    lastName: string
    email?: string
  }
  order?: {
    id: string
    orderNumber: string
  }
  _count: {
    items: number
    payments: number
  }
}

interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

export default function InvoicesPage() {
  const router = useRouter()
  const selectedStoreId = useSelectedStore()
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [tenantId, setTenantId] = useState<string | null>(null)
  
  // Filters
  const [statusFilter, setStatusFilter] = useState("")
  const [paymentStatusFilter, setPaymentStatusFilter] = useState("")
  
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  })

  // Fetch current tenant
  useEffect(() => {
    const fetchTenant = async () => {
      try {
        const response = await fetch("/api/tenant/current")
        if (response.ok) {
          const tenant = await response.json()
          setTenantId(tenant.id)
        } else {
          toast.error("Failed to load tenant information")
        }
      } catch (error) {
        console.error("Error loading tenant:", error)
        toast.error("Error loading tenant information")
      }
    }
    fetchTenant()
  }, [])

  const fetchInvoices = async (page = 1, searchQuery = search) => {
    if (!tenantId) return
    
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: pagination.limit.toString(),
        search: searchQuery,
        tenantId: tenantId,
      })
      
      if (selectedStoreId) params.append("storeId", selectedStoreId)
      if (statusFilter) params.append("status", statusFilter)
      if (paymentStatusFilter) params.append("paymentStatus", paymentStatusFilter)

      const response = await fetch(`/api/tenant/invoices?${params}`)
      const data = await response.json()

      if (response.ok) {
        setInvoices(data.invoices || [])
        setPagination(data.pagination || {
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 0,
        })
      } else {
        toast.error("Failed to load invoices", {
          description: data.error,
        })
      }
    } catch (error) {
      console.error("Error loading invoices:", error)
      toast.error("Error loading invoices")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (tenantId) {
      fetchInvoices()
    }
  }, [tenantId, selectedStoreId, statusFilter, paymentStatusFilter])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    fetchInvoices(1, search)
  }

  const clearFilters = () => {
    setSearch("")
    setStatusFilter("")
    setPaymentStatusFilter("")
  }

  const handleDelete = async (id: string) => {
    if (!tenantId) return
    
    if (!confirm("Are you sure you want to delete this invoice?")) {
      return
    }

    try {
      const response = await fetch(
        `/api/tenant/invoices/${id}?tenantId=${tenantId}`,
        {
          method: "DELETE",
        }
      )

      if (response.ok) {
        toast.success("Invoice deleted successfully")
        fetchInvoices(pagination.page)
      } else {
        const data = await response.json()
        toast.error("Failed to delete invoice", {
          description: data.error,
        })
      }
    } catch (error) {
      toast.error("Error deleting invoice")
    }
  }

  const getStatusColor = (status: string) => {
    const colors: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      DRAFT: "secondary",
      SENT: "outline",
      VIEWED: "outline",
      PARTIALLY_PAID: "default",
      PAID: "default",
      OVERDUE: "destructive",
      VOID: "destructive",
      REFUNDED: "destructive",
    }
    return colors[status] || "outline"
  }

  const getPaymentStatusColor = (status: string) => {
    const colors: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      UNPAID: "secondary",
      PARTIALLY_PAID: "default",
      PAID: "default",
      OVERDUE: "destructive",
      REFUNDED: "destructive",
    }
    return colors[status] || "outline"
  }

  return (
    <ModuleGuard moduleId="invoices">
      <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
        {!tenantId ? (
          <div className="flex items-center justify-center h-[60vh]">
            <div className="text-center space-y-4">
              <div className="text-lg font-medium">Loading...</div>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-3xl font-bold tracking-tight">Invoices</h2>
                <p className="text-muted-foreground">
                  Manage invoices and billing
                  {pagination.total > 0 && (
                    <span className="ml-2">
                      ({pagination.total} invoice{pagination.total > 1 ? 's' : ''})
                    </span>
                  )}
                </p>
              </div>
              <PermissionGuard moduleId="invoices" action="create">
                <Button onClick={() => router.push("/dashboard/invoices/new")}>
                  <IconPlus className="mr-2 h-4 w-4" />
                  Create Invoice
                </Button>
              </PermissionGuard>
            </div>

            {/* Filters */}
            <div className="flex items-center gap-4">
              <form onSubmit={handleSearch} className="flex-1 flex gap-2">
                <div className="relative flex-1">
                  <IconSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search by invoice number, customer..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <Button type="submit">Search</Button>
              </form>

              <Select value={statusFilter || "all"} onValueChange={(value) => setStatusFilter(value === "all" ? "" : value)}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="DRAFT">Draft</SelectItem>
                  <SelectItem value="SENT">Sent</SelectItem>
                  <SelectItem value="PARTIALLY_PAID">Partially Paid</SelectItem>
                  <SelectItem value="PAID">Paid</SelectItem>
                  <SelectItem value="OVERDUE">Overdue</SelectItem>
                  <SelectItem value="VOID">Void</SelectItem>
                </SelectContent>
              </Select>

              <Select value={paymentStatusFilter || "all"} onValueChange={(value) => setPaymentStatusFilter(value === "all" ? "" : value)}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Payment" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Payment Status</SelectItem>
                  <SelectItem value="UNPAID">Unpaid</SelectItem>
                  <SelectItem value="PARTIALLY_PAID">Partially Paid</SelectItem>
                  <SelectItem value="PAID">Paid</SelectItem>
                  <SelectItem value="OVERDUE">Overdue</SelectItem>
                </SelectContent>
              </Select>

              {(search || statusFilter || paymentStatusFilter) && (
                <Button variant="outline" onClick={clearFilters}>
                  Clear
                </Button>
              )}
            </div>

            {/* Invoices Table */}
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Invoice #</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Due Date</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead className="text-right">Paid</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Payment</TableHead>
                    <PermissionGuard moduleId="invoices" action={['update', 'delete']}>
                      <TableHead className="text-right">Actions</TableHead>
                    </PermissionGuard>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={10} className="text-center py-8">
                        Loading...
                      </TableCell>
                    </TableRow>
                  ) : invoices.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={10} className="text-center py-8">
                        <div className="flex flex-col items-center gap-2">
                          <IconReceipt className="h-12 w-12 text-muted-foreground" />
                          <p className="text-muted-foreground">No invoices found</p>
                          <PermissionGuard moduleId="invoices" action="create">
                            <Button
                              variant="outline"
                              onClick={() => router.push("/dashboard/invoices/new")}
                            >
                              <IconPlus className="mr-2 h-4 w-4" />
                              Create Your First Invoice
                            </Button>
                          </PermissionGuard>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    invoices.map((invoice) => (
                      <TableRow key={invoice.id}>
                        <TableCell className="font-mono text-sm">
                          {invoice.invoiceNumber}
                        </TableCell>
                        <TableCell>
                          {invoice.customer ? (
                            <div>
                              <div className="font-medium">
                                {invoice.customer.firstName} {invoice.customer.lastName}
                              </div>
                              {invoice.customer.email && (
                                <div className="text-sm text-muted-foreground">
                                  {invoice.customer.email}
                                </div>
                              )}
                            </div>
                          ) : invoice.billTo ? (
                            <div className="font-medium">{invoice.billTo}</div>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {new Date(invoice.invoiceDate).toLocaleDateString()}
                        </TableCell>
                        <TableCell>
                          {invoice.dueDate
                            ? new Date(invoice.dueDate).toLocaleDateString()
                            : "-"}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          ${parseFloat(invoice.total.toString()).toFixed(2)}
                        </TableCell>
                        <TableCell className="text-right text-green-600">
                          ${parseFloat(invoice.amountPaid.toString()).toFixed(2)}
                        </TableCell>
                        <TableCell className="text-right">
                          <span className={parseFloat(invoice.amountDue.toString()) > 0 ? "text-orange-600 font-medium" : ""}>
                            ${parseFloat(invoice.amountDue.toString()).toFixed(2)}
                          </span>
                        </TableCell>
                        <TableCell>
                          <Badge variant={getStatusColor(invoice.status)}>
                            {invoice.status.replace("_", " ")}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={getPaymentStatusColor(invoice.paymentStatus)}>
                            {invoice.paymentStatus.replace("_", " ")}
                          </Badge>
                        </TableCell>
                        <PermissionGuard moduleId="invoices" action={['update', 'delete']}>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => router.push(`/dashboard/invoices/${invoice.id}`)}
                                title="View Invoice"
                              >
                                <IconEye className="h-4 w-4" />
                              </Button>
                              <PermissionGuard moduleId="invoices" action="update">
                                {invoice.status !== "VOID" && invoice.status !== "PAID" && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => router.push(`/dashboard/invoices/${invoice.id}/edit`)}
                                    title="Edit Invoice"
                                  >
                                    <IconEdit className="h-4 w-4" />
                                  </Button>
                                )}
                              </PermissionGuard>
                              <PermissionGuard moduleId="invoices" action="delete">
                                {invoice.status === "DRAFT" && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleDelete(invoice.id)}
                                    title="Delete Invoice"
                                  >
                                    <IconTrash className="h-4 w-4" />
                                  </Button>
                                )}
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
                  Showing {(pagination.page - 1) * pagination.limit + 1} to{" "}
                  {Math.min(pagination.page * pagination.limit, pagination.total)} of{" "}
                  {pagination.total} invoices
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => fetchInvoices(pagination.page - 1)}
                    disabled={pagination.page === 1}
                  >
                    <IconChevronLeft className="h-4 w-4 mr-1" />
                    Previous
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
                            <span className="px-2">...</span>
                          )}
                          <Button
                            variant={page === pagination.page ? "default" : "outline"}
                            size="sm"
                            onClick={() => fetchInvoices(page)}
                          >
                            {page}
                          </Button>
                        </div>
                      ))}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => fetchInvoices(pagination.page + 1)}
                    disabled={pagination.page === pagination.totalPages}
                  >
                    Next
                    <IconChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </ModuleGuard>
  )
}
