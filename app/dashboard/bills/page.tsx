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
  IconCreditCard,
  IconCalendar,
} from "@tabler/icons-react"
import { useRouter } from "next/navigation"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { format } from "date-fns"
import { cn } from "@/lib/utils"
import { useSelectedStore } from "@/hooks/use-selected-store"

interface Bill {
  id: string
  billNumber: string
  billDate: string
  dueDate?: string
  referenceNumber?: string
  subtotal: number
  taxAmount: number
  total: number
  amountPaid: number
  amountDue: number
  status: string
  paymentStatus: string
  supplier: {
    id: string
    name: string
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

export default function BillsPage() {
  const router = useRouter()
  const selectedStoreId = useSelectedStore()
  const [bills, setBills] = useState<Bill[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [tenantId, setTenantId] = useState<string | null>(null)
  
  // Filters
  const [statusFilter, setStatusFilter] = useState("all")
  const [paymentStatusFilter, setPaymentStatusFilter] = useState("all")
  const [dateFrom, setDateFrom] = useState<Date | undefined>(undefined)
  const [dateTo, setDateTo] = useState<Date | undefined>(undefined)
  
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

  const fetchBills = async (page = 1, searchQuery = search) => {
    if (!tenantId) return
    
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: pagination.limit.toString(),
        search: searchQuery,
        tenantId: tenantId,
      })
      
      if (selectedStoreId) {
        params.append("storeId", selectedStoreId)
      }
      if (statusFilter && statusFilter !== "all") {
        params.append("status", statusFilter)
      }
      if (paymentStatusFilter && paymentStatusFilter !== "all") {
        params.append("paymentStatus", paymentStatusFilter)
      }
      if (dateFrom) {
        params.append("startDate", format(dateFrom, "yyyy-MM-dd"))
      }
      if (dateTo) {
        params.append("endDate", format(dateTo, "yyyy-MM-dd"))
      }

      const response = await fetch(`/api/tenant/bills?${params}`)
      const data = await response.json()

      if (response.ok) {
        setBills(data.bills || [])
        setPagination(data.pagination || {
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 0,
        })
      } else {
        toast.error("Failed to load bills", {
          description: data.error,
        })
      }
    } catch (error) {
      console.error("Error loading bills:", error)
      toast.error("Error loading bills")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (tenantId) {
      fetchBills(1, search)
    }
  }, [tenantId, selectedStoreId, statusFilter, paymentStatusFilter, dateFrom, dateTo])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    fetchBills(1, search)
  }

  const handleViewBill = (bill: Bill) => {
    router.push(`/dashboard/bills/${bill.id}`)
  }

  const handleDeleteBill = async (bill: Bill) => {
    if (bill.status !== "DRAFT") {
      toast.error("Only draft bills can be deleted")
      return
    }

    if (!confirm(`Are you sure you want to delete bill ${bill.billNumber}?`)) {
      return
    }

    try {
      const response = await fetch(`/api/tenant/bills/${bill.id}?tenantId=${tenantId}`, {
        method: "DELETE",
      })

      if (response.ok) {
        toast.success("Bill deleted successfully")
        fetchBills(pagination.page)
      } else {
        const result = await response.json()
        toast.error("Failed to delete bill", {
          description: result.error,
        })
      }
    } catch (error) {
      console.error("Error deleting bill:", error)
      toast.error("Error deleting bill")
    }
  }

  const getStatusBadge = (status: string) => {
    const variants: Record<string, any> = {
      DRAFT: "secondary",
      RECEIVED: "default",
      PARTIALLY_PAID: "warning",
      PAID: "success",
      OVERDUE: "destructive",
      VOID: "secondary",
      DISPUTED: "destructive",
    }
    return <Badge variant={variants[status] || "secondary"}>{status.replace(/_/g, " ")}</Badge>
  }

  const getPaymentStatusBadge = (status: string) => {
    const variants: Record<string, any> = {
      UNPAID: "secondary",
      PARTIALLY_PAID: "warning",
      PAID: "success",
      OVERDUE: "destructive",
    }
    return <Badge variant={variants[status] || "secondary"}>{status.replace(/_/g, " ")}</Badge>
  }

  return (
    <ModuleGuard moduleId="bills">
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
                <h2 className="text-3xl font-bold tracking-tight">Bills</h2>
                <p className="text-muted-foreground">
                  Manage supplier bills and payments
                  {pagination.total > 0 && (
                    <span className="ml-2">
                      ({pagination.total} bill{pagination.total > 1 ? 's' : ''})
                    </span>
                  )}
                </p>
              </div>
              <PermissionGuard moduleId="bills" action="create">
                <Button onClick={() => router.push("/dashboard/bills/new")}>
                  <IconPlus className="mr-2 h-4 w-4" />
                  Create Bill
                </Button>
              </PermissionGuard>
            </div>

            {/* Filters */}
            <div className="flex flex-col gap-4">
              <form onSubmit={handleSearch} className="flex gap-2">
                <div className="relative flex-1">
                  <IconSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search by bill number, supplier..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <Button type="submit">Search</Button>
              </form>

              <div className="flex flex-wrap items-center gap-2">
                <Select value={statusFilter || "all"} onValueChange={(value) => setStatusFilter(value === "all" ? "all" : value)}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    <SelectItem value="DRAFT">Draft</SelectItem>
                    <SelectItem value="RECEIVED">Received</SelectItem>
                    <SelectItem value="PARTIALLY_PAID">Partially Paid</SelectItem>
                    <SelectItem value="PAID">Paid</SelectItem>
                    <SelectItem value="OVERDUE">Overdue</SelectItem>
                    <SelectItem value="VOID">Void</SelectItem>
                    <SelectItem value="DISPUTED">Disputed</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={paymentStatusFilter || "all"} onValueChange={(value) => setPaymentStatusFilter(value === "all" ? "all" : value)}>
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

                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-[180px] justify-start text-left font-normal",
                        !dateFrom && "text-muted-foreground"
                      )}
                    >
                      <IconCalendar className="mr-2 h-4 w-4" />
                      {dateFrom ? format(dateFrom, "MMM dd, yyyy") : "From date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={dateFrom}
                      onSelect={setDateFrom}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>

                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-[180px] justify-start text-left font-normal",
                        !dateTo && "text-muted-foreground"
                      )}
                    >
                      <IconCalendar className="mr-2 h-4 w-4" />
                      {dateTo ? format(dateTo, "MMM dd, yyyy") : "To date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={dateTo}
                      onSelect={setDateTo}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>

                {(search || (statusFilter && statusFilter !== "all") || (paymentStatusFilter && paymentStatusFilter !== "all") || dateFrom || dateTo) && (
                  <Button variant="outline" onClick={() => {
                    setSearch("")
                    setStatusFilter("all")
                    setPaymentStatusFilter("all")
                    setDateFrom(undefined)
                    setDateTo(undefined)
                  }}>
                    Clear
                  </Button>
                )}
              </div>
            </div>

            {/* Bills Table */}
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Bill #</TableHead>
                    <TableHead>Supplier</TableHead>
                    <TableHead>Bill Date</TableHead>
                    <TableHead>Due Date</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead className="text-right">Paid</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Payment</TableHead>
                    <PermissionGuard moduleId="bills" action={['update', 'delete']}>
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
                  ) : bills.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={10} className="text-center py-8">
                        <div className="flex flex-col items-center gap-2">
                          <IconCreditCard className="h-12 w-12 text-muted-foreground" />
                          <p className="text-muted-foreground">No bills found</p>
                          <PermissionGuard moduleId="bills" action="create">
                            <Button
                              variant="outline"
                              onClick={() => router.push("/dashboard/bills/new")}
                            >
                              <IconPlus className="mr-2 h-4 w-4" />
                              Create Your First Bill
                            </Button>
                          </PermissionGuard>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    bills.map((bill) => (
                      <TableRow key={bill.id}>
                        <TableCell className="font-mono text-sm">
                          {bill.billNumber}
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">{bill.supplier.name}</div>
                        </TableCell>
                        <TableCell>
                          {new Date(bill.billDate).toLocaleDateString()}
                        </TableCell>
                        <TableCell>
                          {bill.dueDate
                            ? new Date(bill.dueDate).toLocaleDateString()
                            : "-"}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          ${parseFloat(bill.total.toString()).toFixed(2)}
                        </TableCell>
                        <TableCell className="text-right text-green-600">
                          ${parseFloat(bill.amountPaid.toString()).toFixed(2)}
                        </TableCell>
                        <TableCell className="text-right">
                          <span className={parseFloat(bill.amountDue.toString()) > 0 ? "text-orange-600 font-medium" : ""}>
                            ${parseFloat(bill.amountDue.toString()).toFixed(2)}
                          </span>
                        </TableCell>
                        <TableCell>
                          {getStatusBadge(bill.status)}
                        </TableCell>
                        <TableCell>
                          {getPaymentStatusBadge(bill.paymentStatus)}
                        </TableCell>
                        <PermissionGuard moduleId="bills" action={['update', 'delete']}>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleViewBill(bill)}
                                title="View bill"
                              >
                                <IconEye className="h-4 w-4" />
                              </Button>
                              {bill.amountDue > 0 && (
                                <PermissionGuard moduleId="bills" action="update">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => router.push(`/dashboard/bills/${bill.id}/payment`)}
                                    title="Record payment"
                                  >
                                    <IconCreditCard className="h-4 w-4" />
                                  </Button>
                                </PermissionGuard>
                              )}
                              {bill.status === "DRAFT" && (
                                <>
                                  <PermissionGuard moduleId="bills" action="update">
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      onClick={() => router.push(`/dashboard/bills/${bill.id}/edit`)}
                                      title="Edit bill"
                                    >
                                      <IconEdit className="h-4 w-4" />
                                    </Button>
                                  </PermissionGuard>
                                  <PermissionGuard moduleId="bills" action="delete">
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      onClick={() => handleDeleteBill(bill)}
                                      title="Delete bill"
                                    >
                                      <IconTrash className="h-4 w-4" />
                                    </Button>
                                  </PermissionGuard>
                                </>
                              )}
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
                  {pagination.total} bills
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    disabled={pagination.page === 1}
                    onClick={() => fetchBills(pagination.page - 1)}
                  >
                    <IconChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    disabled={pagination.page === pagination.totalPages}
                    onClick={() => fetchBills(pagination.page + 1)}
                  >
                    <IconChevronRight className="h-4 w-4" />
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
