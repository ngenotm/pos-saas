"use client"

import { useEffect, useState, useCallback } from "react"
import { useSession } from "next-auth/react"
import { useSelectedStore } from "@/hooks/use-selected-store"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { toast } from "sonner"
import {
  IconClock,
  IconClockOff,
  IconSearch,
  IconChevronLeft,
  IconChevronRight,
  IconCalendar,
  IconUser,
  IconPencil,
  IconTrash,
  IconClockHour4,
  IconUserCheck,
} from "@tabler/icons-react"

interface Employee {
  id: string
  firstName: string
  lastName: string
  email: string | null
  role: string
}

interface Store {
  id: string
  name: string
}

interface Attendance {
  id: string
  employeeId: string
  storeId: string | null
  clockIn: string
  clockOut: string | null
  status: string
  workHours: number | null
  notes: string | null
  approvedBy: string | null
  createdAt: string
  updatedAt: string
  employee: {
    id: string
    firstName: string
    lastName: string
    email: string | null
    role: string
  }
  store: {
    id: string
    name: string
  } | null
}

interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

const ATTENDANCE_STATUS = [
  { value: "PRESENT", label: "Present", variant: "default" as const, color: "text-green-600" },
  { value: "ABSENT", label: "Absent", variant: "destructive" as const, color: "text-red-600" },
  { value: "LATE", label: "Late", variant: "secondary" as const, color: "text-orange-600" },
  { value: "SICK_LEAVE", label: "Sick Leave", variant: "secondary" as const, color: "text-blue-600" },
  { value: "VACATION", label: "Vacation", variant: "secondary" as const, color: "text-purple-600" },
  { value: "PERSONAL_LEAVE", label: "Personal Leave", variant: "secondary" as const, color: "text-indigo-600" },
  { value: "HALF_DAY", label: "Half Day", variant: "secondary" as const, color: "text-yellow-600" },
  { value: "EMERGENCY", label: "Emergency", variant: "destructive" as const, color: "text-red-700" },
]

export default function AttendancePage() {
  const { data: session } = useSession()
  const selectedStoreId = useSelectedStore()
  const [attendances, setAttendances] = useState<Attendance[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [stores, setStores] = useState<Store[]>([])
  const [loading, setLoading] = useState(true)
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Filters
  const [selectedEmployee, setSelectedEmployee] = useState("all")
  const [selectedStore, setSelectedStore] = useState("all")
  const [selectedStatus, setSelectedStatus] = useState("all")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  })

  // Clock In Dialog
  const [isClockInDialogOpen, setIsClockInDialogOpen] = useState(false)
  const [clockInEmployeeId, setClockInEmployeeId] = useState("")
  const [clockInStoreId, setClockInStoreId] = useState("")
  const [clockInStatus, setClockInStatus] = useState("PRESENT")
  const [clockInNotes, setClockInNotes] = useState("")

  // Clock Out Dialog
  const [isClockOutDialogOpen, setIsClockOutDialogOpen] = useState(false)
  const [clockOutAttendanceId, setClockOutAttendanceId] = useState("")
  const [clockOutStatus, setClockOutStatus] = useState("")
  const [clockOutNotes, setClockOutNotes] = useState("")

  // Edit Dialog
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [editAttendance, setEditAttendance] = useState<Attendance | null>(null)
  const [editClockIn, setEditClockIn] = useState("")
  const [editClockOut, setEditClockOut] = useState("")
  const [editStatus, setEditStatus] = useState("")
  const [editNotes, setEditNotes] = useState("")

  // Active clock-ins (employees currently clocked in)
  const [activeClockins, setActiveClockins] = useState<Attendance[]>([])

  // Fetch tenant
  useEffect(() => {
    const fetchTenant = async () => {
      try {
        const response = await fetch("/api/tenant/current")
        if (response.ok) {
          const tenant = await response.json()
          setTenantId(tenant.id)
        }
      } catch (error) {
        console.error("Error loading tenant:", error)
        toast.error("Error loading tenant information")
      }
    }
    fetchTenant()
  }, [])
  
  // Fetch employees
  useEffect(() => {
    const fetchEmployees = async () => {
      if (!tenantId) return
      try {
        const response = await fetch(`/api/tenant/employees?tenantId=${tenantId}`)
        if (response.ok) {
          const data = await response.json()
          setEmployees(data.employees || [])
        }
      } catch (error) {
        console.error("Error loading employees:", error)
      }
    }
    fetchEmployees()
  }, [tenantId])
  
  // Fetch stores
  useEffect(() => {
    const fetchStores = async () => {
      if (!tenantId) return
      try {
        const response = await fetch(`/api/tenant/stores?tenantId=${tenantId}`)
        if (response.ok) {
          const data = await response.json()
          setStores(data.stores || [])
        }
      } catch (error) {
        console.error("Error loading stores:", error)
      }
    }
    fetchStores()
  }, [tenantId])

  // Fetch attendance records
  const fetchAttendances = useCallback(async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        page: pagination.page.toString(),
        limit: pagination.limit.toString(),
      })

      if (selectedEmployee !== "all") {
        params.append("employeeId", selectedEmployee)
      }

      if (selectedStore !== "all") {
        params.append("storeId", selectedStore)
      }

      if (selectedStatus !== "all") {
        params.append("status", selectedStatus)
      }

      if (startDate) {
        params.append("startDate", startDate)
      }

      if (endDate) {
        params.append("endDate", endDate)
      }

      const response = await fetch(`/api/tenant/attendance?${params}`)

      if (!response.ok) {
        throw new Error("Failed to fetch attendance")
      }

      const data = await response.json()
      setAttendances(data.attendances)
      setPagination(data.pagination)

      // Find active clock-ins (no clock-out)
      const active = data.attendances.filter((a: Attendance) => !a.clockOut)
      setActiveClockins(active)
    } catch (error) {
      console.error("Error fetching attendance:", error)
      toast.error("Failed to load attendance records")
    } finally {
      setLoading(false)
    }
  }, [pagination.page, selectedEmployee, selectedStore, selectedStatus, startDate, endDate])
  
  useEffect(() => {
    fetchAttendances()
  }, [fetchAttendances])

  // Handle Clock In
  const handleClockIn = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!clockInEmployeeId) {
      toast.error("Please select an employee")
      return
    }

    setSubmitting(true)

    try {
      const response = await fetch("/api/tenant/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: clockInEmployeeId,
          storeId: clockInStoreId && clockInStoreId !== "none" ? clockInStoreId : null,
          status: clockInStatus,
          notes: clockInNotes || null,
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to clock in")
      }

      const data = await response.json()
      toast.success(`${data.attendance.employee.firstName} clocked in successfully!`)
      setIsClockInDialogOpen(false)
      setClockInEmployeeId("")
      setClockInStoreId("")
      setClockInStatus("PRESENT")
      setClockInNotes("")
      fetchAttendances()
    } catch (error: any) {
      console.error("Error clocking in:", error)
      toast.error(error.message || "Failed to clock in")
    } finally {
      setSubmitting(false)
    }
  }

  // Handle Clock Out
  const handleClockOut = async () => {
    if (!clockOutAttendanceId) return

    setSubmitting(true)

    try {
      const response = await fetch(`/api/tenant/attendance/${clockOutAttendanceId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: clockOutStatus || undefined,
          notes: clockOutNotes || undefined,
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to clock out")
      }

      const data = await response.json()
      toast.success(`${data.attendance.employee.firstName} clocked out successfully!`)
      setIsClockOutDialogOpen(false)
      setClockOutAttendanceId("")
      setClockOutStatus("")
      setClockOutNotes("")
      fetchAttendances()
    } catch (error: any) {
      console.error("Error clocking out:", error)
      toast.error(error.message || "Failed to clock out")
    } finally {
      setSubmitting(false)
    }
  }

  // Open Clock Out Dialog
  const openClockOutDialog = (attendance: Attendance) => {
    setClockOutAttendanceId(attendance.id)
    setClockOutStatus(attendance.status)
    setClockOutNotes(attendance.notes || "")
    setIsClockOutDialogOpen(true)
  }

  // Open Edit Dialog
  const openEditDialog = (attendance: Attendance) => {
    setEditAttendance(attendance)
    setEditClockIn(new Date(attendance.clockIn).toISOString().slice(0, 16))
    setEditClockOut(attendance.clockOut ? new Date(attendance.clockOut).toISOString().slice(0, 16) : "")
    setEditStatus(attendance.status)
    setEditNotes(attendance.notes || "")
    setIsEditDialogOpen(true)
  }

  // Handle Edit
  const handleEdit = async () => {
    if (!editAttendance) return

    setSubmitting(true)

    try {
      const response = await fetch(`/api/tenant/attendance/${editAttendance.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clockIn: editClockIn,
          clockOut: editClockOut || null,
          status: editStatus,
          notes: editNotes || null,
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to update attendance")
      }

      toast.success("Attendance updated successfully")
      setIsEditDialogOpen(false)
      setEditAttendance(null)
      fetchAttendances()
    } catch (error: any) {
      console.error("Error updating attendance:", error)
      toast.error(error.message || "Failed to update attendance")
    } finally {
      setSubmitting(false)
    }
  }

  // Handle Delete
  const handleDelete = async (id: string, employeeName: string) => {
    if (!confirm(`Are you sure you want to delete attendance record for ${employeeName}?`)) {
      return
    }

    try {
      const response = await fetch(`/api/tenant/attendance/${id}`, {
        method: "DELETE",
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to delete attendance")
      }

      toast.success("Attendance record deleted")
      fetchAttendances()
    } catch (error: any) {
      console.error("Error deleting attendance:", error)
      toast.error(error.message || "Failed to delete attendance")
    }
  }

  // Pagination
  const goToPage = (page: number) => {
    setPagination({ ...pagination, page })
  }

  // Reset filters
  const resetFilters = () => {
    setSelectedEmployee("all")
    setSelectedStore("all")
    setSelectedStatus("all")
    setStartDate("")
    setEndDate("")
    setPagination({ ...pagination, page: 1 })
  }

  const getStatusBadge = (status: string) => {
    const statusConfig = ATTENDANCE_STATUS.find((s) => s.value === status)
    return statusConfig || ATTENDANCE_STATUS[0]
  }

  const formatTime = (date: string) => {
    return new Date(date).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    })
  }

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold">Employee Attendance</h1>
          <p className="text-muted-foreground mt-1">
            Track employee clock in/out and attendance records
          </p>
        </div>
        <Button onClick={() => setIsClockInDialogOpen(true)}>
          <IconClock className="h-4 w-4 mr-2" />
          Clock In
        </Button>
      </div>

      {/* Active Clock-Ins Card */}
      {activeClockins.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <IconUserCheck className="h-5 w-5 text-green-600" />
              Currently Clocked In ({activeClockins.length})
            </CardTitle>
            <CardDescription>Employees currently on shift</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeClockins.map((attendance) => (
                <Card key={attendance.id} className="border-2 border-green-200">
                  <CardContent className="pt-4">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="font-semibold">
                          {attendance.employee.firstName} {attendance.employee.lastName}
                        </p>
                        <p className="text-sm text-muted-foreground">{attendance.employee.role}</p>
                      </div>
                      <Badge variant={getStatusBadge(attendance.status).variant}>
                        {getStatusBadge(attendance.status).label}
                      </Badge>
                    </div>
                    <div className="space-y-1 text-sm">
                      <p className="flex items-center gap-2">
                        <IconClock className="h-4 w-4" />
                        In: {formatTime(attendance.clockIn)}
                      </p>
                      {attendance.store && (
                        <p className="text-muted-foreground">Store: {attendance.store.name}</p>
                      )}
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full mt-3"
                      onClick={() => openClockOutDialog(attendance)}
                    >
                      <IconClockOff className="h-4 w-4 mr-2" />
                      Clock Out
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
              <Label htmlFor="employee">Employee</Label>
              <Select value={selectedEmployee} onValueChange={setSelectedEmployee}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Employees</SelectItem>
                  {employees.map((emp) => (
                    <SelectItem key={emp.id} value={emp.id}>
                      {emp.firstName} {emp.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="store">Store</Label>
              <Select value={selectedStore} onValueChange={setSelectedStore}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Stores</SelectItem>
                  {stores.map((store) => (
                    <SelectItem key={store.id} value={store.id}>
                      {store.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="status">Status</Label>
              <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  {ATTENDANCE_STATUS.map((status) => (
                    <SelectItem key={status.value} value={status.value}>
                      {status.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="startDate">Start Date</Label>
              <Input
                id="startDate"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="endDate">End Date</Label>
              <Input
                id="endDate"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>
          <div className="flex gap-2 mt-4">
            <Button variant="outline" size="sm" onClick={resetFilters}>
              Reset Filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Attendance Table */}
      <Card>
        <CardHeader>
          <CardTitle>Attendance Records</CardTitle>
          <CardDescription>
            Showing {attendances.length} of {pagination.total} records
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Clock In</TableHead>
                  <TableHead>Clock Out</TableHead>
                  <TableHead>Hours</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Store</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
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
                ) : attendances.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8">
                      <div className="flex flex-col items-center gap-2">
                        <IconClockHour4 className="h-12 w-12 text-muted-foreground" />
                        <p className="text-muted-foreground">No attendance records found</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  attendances.map((attendance) => (
                    <TableRow key={attendance.id}>
                      <TableCell className="font-medium">
                        <div>
                          <p>
                            {attendance.employee.firstName} {attendance.employee.lastName}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {attendance.employee.role}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>{formatDate(attendance.clockIn)}</TableCell>
                      <TableCell>{formatTime(attendance.clockIn)}</TableCell>
                      <TableCell>
                        {attendance.clockOut ? (
                          formatTime(attendance.clockOut)
                        ) : (
                          <Badge variant="secondary">Active</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {attendance.workHours ? (
                          <span className="font-mono">{Number(attendance.workHours).toFixed(2)}h</span>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={getStatusBadge(attendance.status).variant}>
                          {getStatusBadge(attendance.status).label}
                        </Badge>
                      </TableCell>
                      <TableCell>{attendance.store?.name || "-"}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          {!attendance.clockOut && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openClockOutDialog(attendance)}
                            >
                              <IconClockOff className="h-4 w-4" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditDialog(attendance)}
                          >
                            <IconPencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              handleDelete(
                                attendance.id,
                                `${attendance.employee.firstName} ${attendance.employee.lastName}`
                              )
                            }
                          >
                            <IconTrash className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between mt-4">
              <p className="text-sm text-muted-foreground">
                Showing {(pagination.page - 1) * pagination.limit + 1} to{" "}
                {Math.min(pagination.page * pagination.limit, pagination.total)} of{" "}
                {pagination.total} records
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
                          variant={page === pagination.page ? "default" : "outline"}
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
        </CardContent>
      </Card>

      {/* Clock In Dialog */}
      <Dialog open={isClockInDialogOpen} onOpenChange={setIsClockInDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Clock In Employee</DialogTitle>
            <DialogDescription>Record employee arrival time</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleClockIn}>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="clockInEmployee">
                  Employee <span className="text-red-500">*</span>
                </Label>
                <Select value={clockInEmployeeId} onValueChange={setClockInEmployeeId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select employee" />
                  </SelectTrigger>
                  <SelectContent>
                    {employees.map((emp) => (
                      <SelectItem key={emp.id} value={emp.id}>
                        {emp.firstName} {emp.lastName} - {emp.role}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="clockInStore">Store (Optional)</Label>
                <Select value={clockInStoreId} onValueChange={setClockInStoreId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select store" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No store</SelectItem>
                    {stores.map((store) => (
                      <SelectItem key={store.id} value={store.id}>
                        {store.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="clockInStatus">Status</Label>
                <Select value={clockInStatus} onValueChange={setClockInStatus}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ATTENDANCE_STATUS.map((status) => (
                      <SelectItem key={status.value} value={status.value}>
                        {status.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="clockInNotes">Notes (Optional)</Label>
                <Input
                  id="clockInNotes"
                  value={clockInNotes}
                  onChange={(e) => setClockInNotes(e.target.value)}
                  placeholder="e.g., Late due to traffic"
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsClockInDialogOpen(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Clocking In..." : "Clock In"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Clock Out Dialog */}
      <Dialog open={isClockOutDialogOpen} onOpenChange={setIsClockOutDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Clock Out Employee</DialogTitle>
            <DialogDescription>Record employee departure time</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="clockOutStatus">Status</Label>
              <Select value={clockOutStatus} onValueChange={setClockOutStatus}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ATTENDANCE_STATUS.map((status) => (
                    <SelectItem key={status.value} value={status.value}>
                      {status.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="clockOutNotes">Notes (Optional)</Label>
              <Input
                id="clockOutNotes"
                value={clockOutNotes}
                onChange={(e) => setClockOutNotes(e.target.value)}
                placeholder="e.g., Left early for appointment"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsClockOutDialogOpen(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button onClick={handleClockOut} disabled={submitting}>
              {submitting ? "Clocking Out..." : "Clock Out"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Attendance Record</DialogTitle>
            <DialogDescription>Update attendance details</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="editClockIn">Clock In Time</Label>
              <Input
                id="editClockIn"
                type="datetime-local"
                value={editClockIn}
                onChange={(e) => setEditClockIn(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="editClockOut">Clock Out Time</Label>
              <Input
                id="editClockOut"
                type="datetime-local"
                value={editClockOut}
                onChange={(e) => setEditClockOut(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="editStatus">Status</Label>
              <Select value={editStatus} onValueChange={setEditStatus}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ATTENDANCE_STATUS.map((status) => (
                    <SelectItem key={status.value} value={status.value}>
                      {status.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="editNotes">Notes</Label>
              <Input
                id="editNotes"
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Notes about this attendance"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsEditDialogOpen(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button onClick={handleEdit} disabled={submitting}>
              {submitting ? "Updating..." : "Update"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
