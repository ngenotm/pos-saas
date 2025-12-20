"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { toast } from "sonner"
import { 
  IconSearch, 
  IconEye,
  IconChevronLeft,
  IconChevronRight,
  IconFilter,
  IconX,
  IconCash,
  IconReceipt,
  IconCalendar,
} from "@tabler/icons-react"
import { format } from "date-fns"

interface CashDrawerSession {
  id: string
  sessionNumber: string
  storeId: string
  posDeviceId: string | null
  employeeId: string
  openingFloat: number
  closingFloat: number | null
  expectedFloat: number | null
  totalCashSales: number
  totalCashIn: number
  totalCashOut: number
  totalRefunds: number
  totalCardSales: number
  totalOtherSales: number
  cashVariance: number | null
  isOpen: boolean
  openedAt: string
  closedAt: string | null
  notes: string | null
  store: {
    id: string
    name: string
  }
  posDevice: {
    id: string
    deviceCode: string
    deviceName: string
  } | null
  employee: {
    id: string
    firstName: string
    lastName: string
  }
  actions: Array<{
    id: string
    actionType: string
    amount: number
    createdAt: string
  }>
}

export default function CashDrawerSessionsPage() {
  const router = useRouter()
  const [sessions, setSessions] = useState<CashDrawerSession[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [storeFilter, setStoreFilter] = useState<string>("all")
  const [employeeFilter, setEmployeeFilter] = useState<string>("all")
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [stores, setStores] = useState<Array<{ id: string; name: string }>>([])
  const [employees, setEmployees] = useState<Array<{ id: string; firstName: string; lastName: string }>>([])

  const limit = 10

  useEffect(() => {
    fetchStores()
    fetchEmployees()
  }, [])

  useEffect(() => {
    fetchSessions()
  }, [page, statusFilter, storeFilter, employeeFilter])

  const fetchStores = async () => {
    try {
      const response = await fetch(`/api/tenant/stores`)
      if (response.ok) {
        const data = await response.json()
        // API returns { stores: [...], pagination: {...} }
        setStores(Array.isArray(data.stores) ? data.stores : [])
      }
    } catch (error) {
      console.error("Failed to fetch stores:", error)
      setStores([]) // Ensure stores is always an array
    }
  }

  const fetchEmployees = async () => {
    try {
      const response = await fetch(`/api/tenant/employees`)
      if (response.ok) {
        const data = await response.json()
        // API returns { employees: [...], pagination: {...} }
        setEmployees(Array.isArray(data.employees) ? data.employees : [])
      }
    } catch (error) {
      console.error("Failed to fetch employees:", error)
      setEmployees([]) // Ensure employees is always an array
    }
  }

  const fetchSessions = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
      })

      if (statusFilter && statusFilter !== "all") {
        params.append("isOpen", statusFilter)
      }
      if (storeFilter && storeFilter !== "all") {
        params.append("storeId", storeFilter)
      }
      if (employeeFilter && employeeFilter !== "all") {
        params.append("employeeId", employeeFilter)
      }

      const response = await fetch(`/api/tenant/cash-drawer-sessions?${params}`)
      if (response.ok) {
        const data = await response.json()
        setSessions(data.data)
        setTotalPages(data.pagination.totalPages)
      } else {
        toast.error("Failed to fetch cash drawer sessions")
      }
    } catch (error) {
      console.error("Failed to fetch sessions:", error)
      toast.error("An error occurred while fetching sessions")
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = () => {
    setPage(1)
    fetchSessions()
  }

  const handleClearFilters = () => {
    setSearchTerm("")
    setStatusFilter("all")
    setStoreFilter("all")
    setEmployeeFilter("all")
    setPage(1)
  }

  const getStatusBadge = (session: CashDrawerSession) => {
    if (session.isOpen) {
      return <Badge variant="default" className="bg-green-500">Open</Badge>
    }
    return <Badge variant="secondary">Closed</Badge>
  }

  const getVarianceBadge = (variance: number | null) => {
    if (variance === null) return null
    
    if (variance === 0) {
      return <Badge variant="secondary" className="bg-blue-500">Perfect</Badge>
    } else if (Math.abs(variance) <= 5) {
      return <Badge variant="secondary" className="bg-yellow-500">Minor</Badge>
    } else if (variance > 0) {
      return <Badge variant="default" className="bg-green-500">+${variance.toFixed(2)}</Badge>
    } else {
      return <Badge variant="destructive">-${Math.abs(variance).toFixed(2)}</Badge>
    }
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount)
  }

  const formatDateTime = (dateString: string) => {
    try {
      return format(new Date(dateString), "MMM dd, yyyy HH:mm")
    } catch {
      return dateString
    }
  }

  const calculateDuration = (openedAt: string, closedAt: string | null) => {
    const start = new Date(openedAt)
    const end = closedAt ? new Date(closedAt) : new Date()
    const diff = end.getTime() - start.getTime()
    const hours = Math.floor(diff / (1000 * 60 * 60))
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
    return `${hours}h ${minutes}m`
  }

  const hasActiveFilters = 
    (statusFilter && statusFilter !== "all") || 
    (storeFilter && storeFilter !== "all") || 
    (employeeFilter && employeeFilter !== "all")

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Cash Drawer Sessions</h2>
          <p className="text-muted-foreground">
            View and manage cash drawer sessions from POS devices
            {sessions.length > 0 && (
              <span className="ml-2">
                ({sessions.length} sessions shown)
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Open Sessions</CardTitle>
            <IconCash className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {sessions.filter(s => s.isOpen).length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Sessions</CardTitle>
            <IconReceipt className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{sessions.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Today's Sales</CardTitle>
            <IconCash className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(
                sessions
                  .filter(s => new Date(s.openedAt).toDateString() === new Date().toDateString())
                  .reduce((sum, s) => sum + s.totalCashSales + s.totalCardSales + s.totalOtherSales, 0)
              )}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Variances</CardTitle>
            <IconCalendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {sessions.filter(s => s.cashVariance !== null && Math.abs(s.cashVariance) > 0).length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Filters</CardTitle>
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={handleClearFilters}>
                <IconX className="h-4 w-4 mr-1" />
                Clear Filters
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <label className="text-sm font-medium">Status</label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="true">Open</SelectItem>
                  <SelectItem value="false">Closed</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Store</label>
              <Select value={storeFilter} onValueChange={setStoreFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All stores" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All stores</SelectItem>
                  {stores.map(store => (
                    <SelectItem key={store.id} value={store.id}>
                      {store.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Employee</label>
              <Select value={employeeFilter} onValueChange={setEmployeeFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All employees" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All employees</SelectItem>
                  {employees.map(emp => (
                    <SelectItem key={emp.id} value={emp.id}>
                      {emp.firstName} {emp.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Sessions Table */}
      <Card>
        <CardHeader>
          <CardTitle>Sessions</CardTitle>
          <CardDescription>
            All cash drawer sessions managed from POS devices
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8">Loading sessions...</div>
          ) : sessions.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <IconCash className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No cash drawer sessions found</p>
            </div>
          ) : (
            <>
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Session #</TableHead>
                      <TableHead>Store</TableHead>
                      <TableHead>Employee</TableHead>
                      <TableHead>Device</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Duration</TableHead>
                      <TableHead className="text-right">Opening</TableHead>
                      <TableHead className="text-right">Sales</TableHead>
                      <TableHead className="text-right">Variance</TableHead>
                      <TableHead>Opened</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sessions.map((session) => (
                      <TableRow key={session.id}>
                        <TableCell className="font-medium">
                          {session.sessionNumber}
                        </TableCell>
                        <TableCell>{session.store.name}</TableCell>
                        <TableCell>
                          {session.employee.firstName} {session.employee.lastName}
                        </TableCell>
                        <TableCell>
                          {session.posDevice ? session.posDevice.deviceName : "N/A"}
                        </TableCell>
                        <TableCell>{getStatusBadge(session)}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {calculateDuration(session.openedAt, session.closedAt)}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(session.openingFloat)}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(
                            session.totalCashSales + session.totalCardSales + session.totalOtherSales
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          {getVarianceBadge(session.cashVariance)}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {formatDateTime(session.openedAt)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Link href={`/dashboard/cash-drawer-sessions/${session.id}`}>
                            <Button variant="ghost" size="sm">
                              <IconEye className="h-4 w-4" />
                            </Button>
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              <div className="flex items-center justify-between mt-4">
                <div className="text-sm text-muted-foreground">
                  Page {page} of {totalPages}
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page === 1}
                  >
                    <IconChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                  >
                    <IconChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
