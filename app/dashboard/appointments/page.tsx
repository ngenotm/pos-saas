"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  IconPlus,
  IconEye,
  IconEdit,
  IconX,
  IconSearch,
  IconChevronLeft,
  IconChevronRight,
  IconCalendar,
  IconCheck,
  IconClock,
  IconList,
  IconCalendarEvent,
} from "@tabler/icons-react"
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay, addMonths, subMonths, startOfWeek, endOfWeek, addWeeks, subWeeks, addDays, subDays, eachHourOfInterval, startOfDay, endOfDay } from "date-fns"
import { toast } from "sonner"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"
import { useSelectedStore } from "@/hooks/use-selected-store"
import {
  getStatusBadgeVariant,
  getStatusLabel,
  getStatusColor,
  getPaymentStatusBadgeVariant,
  getPaymentStatusLabel,
  type AppointmentStatus,
  type PaymentStatus,
} from "@/lib/appointment-helpers"

interface Appointment {
  id: string
  appointmentNumber: string
  storeId: string
  customerId: string
  customerName: string
  customerPhone: string
  customerEmail: string | null
  startTime: string
  endTime: string
  status: AppointmentStatus
  paymentStatus: PaymentStatus
  price: number
  depositPaid: number | null
  totalPaid: number
  notes: string | null
  createdAt: string
  serviceItems?: Array<{
    id: string
    serviceId: string
    resourceId: string
    quantity: number
    service: {
      id: string
      name: string
      category: string | null
    }
    resource?: {
      id: string
      name: string
      type: string
    }
  }>
  customer: {
    id: string
    firstName: string
    lastName: string
  }
}

export default function AppointmentsPage() {
  const router = useRouter()
  const selectedStoreId = useSelectedStore()
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [serviceFilter, setServiceFilter] = useState("all")
  const [resourceFilter, setResourceFilter] = useState("all")
  const [paymentStatusFilter, setPaymentStatusFilter] = useState("all")
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const pageSize = 20
  
  // View state
  const [viewMode, setViewMode] = useState<"table" | "calendar">("table")
  const [calendarView, setCalendarView] = useState<"month" | "week" | "day">("month")
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [currentWeek, setCurrentWeek] = useState(new Date())
  const [currentDay, setCurrentDay] = useState(new Date())
  
  // Services and Resources for filters
  const [services, setServices] = useState<Array<{ id: string; name: string }>>([])
  const [resources, setResources] = useState<Array<{ id: string; name: string; type: string }>>([])
  const [loadingFilters, setLoadingFilters] = useState(true)

  // Fetch services and resources for filters
  useEffect(() => {
    const fetchFilters = async () => {
      if (!selectedStoreId) return
      
      try {
        setLoadingFilters(true)
        
        // Fetch services
        const servicesResponse = await fetch(`/api/tenant/appointment-services?storeId=${selectedStoreId}`)
        if (servicesResponse.ok) {
          const servicesData = await servicesResponse.json()
          setServices(servicesData.services || [])
        }
        
        // Fetch resources
        const resourcesResponse = await fetch(`/api/tenant/appointment-resources?storeId=${selectedStoreId}`)
        if (resourcesResponse.ok) {
          const resourcesData = await resourcesResponse.json()
          setResources(resourcesData.resources || [])
        }
      } catch (error) {
        console.error("Error fetching filters:", error)
      } finally {
        setLoadingFilters(false)
      }
    }
    
    fetchFilters()
  }, [selectedStoreId])

  // Fetch appointments
  useEffect(() => {
    const fetchAppointments = async () => {
      try {
        setLoading(true)
        const params = new URLSearchParams()
        if (selectedStoreId) params.append("storeId", selectedStoreId)
        if (searchTerm) params.append("search", searchTerm)
        if (statusFilter && statusFilter !== "all") params.append("status", statusFilter)
        if (serviceFilter && serviceFilter !== "all") params.append("serviceId", serviceFilter)
        if (resourceFilter && resourceFilter !== "all") params.append("resourceId", resourceFilter)
        if (paymentStatusFilter && paymentStatusFilter !== "all") params.append("paymentStatus", paymentStatusFilter)
        
        // For calendar view, fetch all appointments in the current month
        if (viewMode === "calendar") {
          let rangeStart: Date
          let rangeEnd: Date
          
          if (calendarView === "month") {
            rangeStart = startOfMonth(currentMonth)
            rangeEnd = endOfMonth(currentMonth)
          } else if (calendarView === "week") {
            rangeStart = startOfWeek(currentWeek)
            rangeEnd = endOfWeek(currentWeek)
          } else {
            // day view
            rangeStart = new Date(currentDay)
            rangeStart.setHours(0, 0, 0, 0)
            rangeEnd = new Date(currentDay)
            rangeEnd.setHours(23, 59, 59, 999)
          }
          
          params.append("startDate", rangeStart.toISOString())
          params.append("endDate", rangeEnd.toISOString())
          params.append("limit", "1000") // Get all appointments in the range
        } else {
          // For table view, use pagination
          params.append("page", currentPage.toString())
          params.append("limit", pageSize.toString())
        }

        const response = await fetch(`/api/tenant/appointments?${params}`)
        const data = await response.json()

        if (response.ok) {
          setAppointments(data.appointments || [])
          setTotalPages(data.totalPages || 1)
        } else {
          toast.error(data.error || "Failed to fetch appointments")
        }
      } catch (error) {
        console.error("Error fetching appointments:", error)
        toast.error("Failed to fetch appointments")
      } finally {
        setLoading(false)
      }
    }

    fetchAppointments()
  }, [selectedStoreId, searchTerm, statusFilter, serviceFilter, resourceFilter, paymentStatusFilter, currentPage, viewMode, calendarView, currentMonth, currentWeek, currentDay])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setCurrentPage(1)
  }

  return (
    <ModuleGuard moduleId="appointments">
      <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Appointments</h1>
            <p className="text-muted-foreground">Manage customer appointments and bookings</p>
          </div>
          <PermissionGuard moduleId="appointments" action="create">
            <Button asChild>
              <Link href="/dashboard/appointments/new">
                <IconPlus className="mr-2 h-4 w-4" />
                New Appointment
              </Link>
            </Button>
          </PermissionGuard>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
            <CardTitle>Appointments</CardTitle>
            <Tabs value={viewMode} onValueChange={(value) => setViewMode(value as "table" | "calendar")}>
              <TabsList>
                <TabsTrigger value="table" className="flex items-center gap-2">
                  <IconList className="h-4 w-4" />
                  <span className="hidden sm:inline">Table</span>
                </TabsTrigger>
                <TabsTrigger value="calendar" className="flex items-center gap-2">
                  <IconCalendarEvent className="h-4 w-4" />
                  <span className="hidden sm:inline">Calendar</span>
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </CardHeader>
          <CardContent>
            {/* Filters */}
            <div className="mb-4 space-y-4">
              {/* Search Bar */}
              <form onSubmit={handleSearch} className="flex-1">
                <Label htmlFor="search">Search</Label>
                <div className="relative">
                  <IconSearch className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="search"
                    type="text"
                    placeholder="Search by customer name, phone, or appointment number..."
                    className="pl-8"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
              </form>
              
              {/* Filter Dropdowns */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <Label htmlFor="status">Status</Label>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger id="status">
                      <SelectValue placeholder="All Statuses" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Statuses</SelectItem>
                      <SelectItem value="SCHEDULED">Scheduled</SelectItem>
                      <SelectItem value="CONFIRMED">Confirmed</SelectItem>
                      <SelectItem value="CHECKED_IN">Checked In</SelectItem>
                      <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                      <SelectItem value="COMPLETED">Completed</SelectItem>
                      <SelectItem value="NO_SHOW">No Show</SelectItem>
                      <SelectItem value="CANCELLED">Cancelled</SelectItem>
                      <SelectItem value="RESCHEDULED">Rescheduled</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div>
                  <Label htmlFor="service">Service</Label>
                  <Select value={serviceFilter} onValueChange={setServiceFilter} disabled={loadingFilters}>
                    <SelectTrigger id="service">
                      <SelectValue placeholder="All Services" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Services</SelectItem>
                      {services.map((service) => (
                        <SelectItem key={service.id} value={service.id}>
                          {service.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div>
                  <Label htmlFor="resource">Resource</Label>
                  <Select value={resourceFilter} onValueChange={setResourceFilter} disabled={loadingFilters}>
                    <SelectTrigger id="resource">
                      <SelectValue placeholder="All Resources" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Resources</SelectItem>
                      {resources.map((resource) => (
                        <SelectItem key={resource.id} value={resource.id}>
                          {resource.name} ({resource.type})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div>
                  <Label htmlFor="paymentStatus">Payment Status</Label>
                  <Select value={paymentStatusFilter} onValueChange={setPaymentStatusFilter}>
                    <SelectTrigger id="paymentStatus">
                      <SelectValue placeholder="All Payment Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Payment Status</SelectItem>
                      <SelectItem value="UNPAID">Unpaid</SelectItem>
                      <SelectItem value="DEPOSIT_PAID">Deposit Paid</SelectItem>
                      <SelectItem value="PAID">Paid</SelectItem>
                      <SelectItem value="REFUNDED">Refunded</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              
              {/* Clear Filters Button */}
              {(searchTerm || statusFilter !== "all" || serviceFilter !== "all" || resourceFilter !== "all" || paymentStatusFilter !== "all") && (
                <div className="flex justify-end">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSearchTerm("")
                      setStatusFilter("all")
                      setServiceFilter("all")
                      setResourceFilter("all")
                      setPaymentStatusFilter("all")
                      setCurrentPage(1)
                    }}
                  >
                    <IconX className="mr-2 h-4 w-4" />
                    Clear Filters
                  </Button>
                </div>
              )}
            </div>

            {/* Table View */}
            {viewMode === "table" && (
              <>
                {loading ? (
                  <div className="text-center py-8">Loading appointments...</div>
                ) : appointments.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No appointments found.
                  </div>
                ) : (
                  <>
                    <div className="rounded-md border">
                      <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Appointment #</TableHead>
                        <TableHead>Customer</TableHead>
                        <TableHead>Service</TableHead>
                        <TableHead>Resource</TableHead>
                        <TableHead>Date & Time</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Payment</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {appointments.map((appointment) => (
                        <TableRow key={appointment.id}>
                          <TableCell className="font-medium">
                            {appointment.appointmentNumber}
                          </TableCell>
                          <TableCell>
                            <div>
                              <div className="font-medium">{appointment.customerName}</div>
                              <div className="text-sm text-muted-foreground">
                                {appointment.customerPhone}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div>
                              {appointment.serviceItems && appointment.serviceItems.length > 0 ? (
                                <>
                                  <div className="font-medium flex items-center gap-2">
                                    {appointment.serviceItems[0].service.name}
                                    {appointment.serviceItems.length > 1 && (
                                      <Badge variant="secondary" className="text-xs">
                                        +{appointment.serviceItems.length - 1} more
                                      </Badge>
                                    )}
                                  </div>
                                  {appointment.serviceItems[0].service.category && (
                                    <div className="text-sm text-muted-foreground">
                                      {appointment.serviceItems[0].service.category}
                                    </div>
                                  )}
                                  {appointment.serviceItems.length > 1 && (
                                    <div className="text-xs text-muted-foreground mt-1">
                                      {appointment.serviceItems.reduce((sum, item) => sum + item.quantity, 0)} total items
                                    </div>
                                  )}
                                </>
                              ) : (
                                <div className="text-sm text-muted-foreground">No services</div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div>
                              {appointment.serviceItems && appointment.serviceItems.length > 0 ? (
                                appointment.serviceItems.length === 1 ? (
                                  appointment.serviceItems[0].resource ? (
                                    <>
                                      <div className="font-medium">{appointment.serviceItems[0].resource.name}</div>
                                      <div className="text-sm text-muted-foreground">
                                        {appointment.serviceItems[0].resource.type}
                                      </div>
                                    </>
                                  ) : (
                                    <div className="text-sm text-muted-foreground">N/A</div>
                                  )
                                ) : (
                                  <div className="text-sm text-muted-foreground">Multiple</div>
                                )
                              ) : (
                                <div className="text-sm text-muted-foreground">N/A</div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <IconCalendar className="h-4 w-4 text-muted-foreground" />
                              <div>
                                <div>{format(new Date(appointment.startTime), "MMM dd, yyyy")}</div>
                                <div className="text-sm text-muted-foreground flex items-center gap-1">
                                  <IconClock className="h-3 w-3" />
                                  {format(new Date(appointment.startTime), "HH:mm")} -{" "}
                                  {format(new Date(appointment.endTime), "HH:mm")}
                                </div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant={getStatusBadgeVariant(appointment.status)}>
                              {getStatusLabel(appointment.status)}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant={getPaymentStatusBadgeVariant(appointment.paymentStatus)}>
                              {getPaymentStatusLabel(appointment.paymentStatus)}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right font-medium">
                            {new Intl.NumberFormat("id-ID", {
                              style: "currency",
                              currency: "IDR",
                              minimumFractionDigits: 0,
                            }).format(Number(appointment.price))}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                asChild
                              >
                                <Link href={`/dashboard/appointments/${appointment.id}`}>
                                  <IconEye className="h-4 w-4" />
                                </Link>
                              </Button>
                              <PermissionGuard moduleId="appointments" action="update">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  asChild
                                >
                                  <Link href={`/dashboard/appointments/${appointment.id}/edit`}>
                                    <IconEdit className="h-4 w-4" />
                                  </Link>
                                </Button>
                              </PermissionGuard>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                      </Table>
                    </div>

                    {/* Pagination */}
                    {totalPages > 1 && (
                      <div className="flex items-center justify-between pt-4">
                        <div className="text-sm text-muted-foreground">
                          Page {currentPage} of {totalPages}
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                            disabled={currentPage === 1}
                          >
                            <IconChevronLeft className="h-4 w-4" />
                            Previous
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                            disabled={currentPage === totalPages}
                          >
                            Next
                            <IconChevronRight className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </>
            )}

            {/* Calendar View */}
            {viewMode === "calendar" && (
              <div className="space-y-4">
                {/* Calendar Header with View Selector */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <h3 className="text-lg font-semibold">
                      {calendarView === "month" && format(currentMonth, "MMMM yyyy")}
                      {calendarView === "week" && `Week of ${format(startOfWeek(currentWeek), "MMM dd, yyyy")}`}
                      {calendarView === "day" && format(currentDay, "EEEE, MMMM dd, yyyy")}
                    </h3>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    {/* View Type Selector */}
                    <Select value={calendarView} onValueChange={(value) => setCalendarView(value as "month" | "week" | "day")}>
                      <SelectTrigger className="w-[120px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="month">Month</SelectItem>
                        <SelectItem value="week">Week</SelectItem>
                        <SelectItem value="day">Day</SelectItem>
                      </SelectContent>
                    </Select>
                    
                    {/* Navigation Buttons */}
                    <div className="flex gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          if (calendarView === "month") setCurrentMonth(subMonths(currentMonth, 1))
                          else if (calendarView === "week") setCurrentWeek(subWeeks(currentWeek, 1))
                          else setCurrentDay(subDays(currentDay, 1))
                        }}
                      >
                        <IconChevronLeft className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const today = new Date()
                          setCurrentMonth(today)
                          setCurrentWeek(today)
                          setCurrentDay(today)
                        }}
                      >
                        Today
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          if (calendarView === "month") setCurrentMonth(addMonths(currentMonth, 1))
                          else if (calendarView === "week") setCurrentWeek(addWeeks(currentWeek, 1))
                          else setCurrentDay(addDays(currentDay, 1))
                        }}
                      >
                        <IconChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Calendar Grid */}
                {loading ? (
                  <div className="text-center py-8">Loading appointments...</div>
                ) : calendarView === "month" ? (
                  <div className="border rounded-lg overflow-hidden">
                    {/* Day Headers */}
                    <div className="grid grid-cols-7 bg-muted">
                      {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                        <div
                          key={day}
                          className="p-2 text-center text-sm font-medium border-r last:border-r-0"
                        >
                          {day}
                        </div>
                      ))}
                    </div>

                    {/* Calendar Days */}
                    <div className="grid grid-cols-7">
                      {(() => {
                        const monthStart = startOfMonth(currentMonth)
                        const monthEnd = endOfMonth(currentMonth)
                        const calendarStart = startOfWeek(monthStart)
                        const calendarEnd = endOfWeek(monthEnd)
                        const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd })

                        return days.map((day) => {
                          const dayAppointments = appointments.filter((apt) =>
                            isSameDay(new Date(apt.startTime), day)
                          )
                          const isCurrentMonth = isSameMonth(day, currentMonth)
                          const isToday = isSameDay(day, new Date())

                          return (
                            <div
                              key={day.toString()}
                              className={`min-h-[120px] p-2 border-r border-b last:border-r-0 ${
                                !isCurrentMonth ? "bg-muted/30" : ""
                              } ${isToday ? "bg-blue-50" : ""}`}
                            >
                              <div
                                className={`text-sm font-medium mb-1 ${
                                  !isCurrentMonth ? "text-muted-foreground" : ""
                                } ${isToday ? "text-blue-600 font-bold" : ""}`}
                              >
                                {format(day, "d")}
                              </div>

                              <div className="space-y-1">
                                {dayAppointments.slice(0, 3).map((apt) => (
                                  <Link
                                    key={apt.id}
                                    href={`/dashboard/appointments/${apt.id}`}
                                    className="block"
                                  >
                                    <div
                                      className={`text-xs p-1 rounded cursor-pointer hover:opacity-80 transition-opacity ${
                                        apt.status === "COMPLETED"
                                          ? "bg-green-100 text-green-800"
                                          : apt.status === "CANCELLED" || apt.status === "NO_SHOW"
                                          ? "bg-red-100 text-red-800"
                                          : apt.status === "CONFIRMED" || apt.status === "CHECKED_IN"
                                          ? "bg-blue-100 text-blue-800"
                                          : "bg-gray-100 text-gray-800"
                                      }`}
                                    >
                                      <div className="font-medium truncate">
                                        {format(new Date(apt.startTime), "HH:mm")} - {apt.customerName}
                                      </div>
                                      <div className="truncate text-[10px] flex items-center gap-1">
                                        {apt.serviceItems && apt.serviceItems.length > 0 ? (
                                          <>
                                            <span>{apt.serviceItems[0].service.name}</span>
                                            {apt.serviceItems.length > 1 && (
                                              <span className="font-semibold">
                                                +{apt.serviceItems.length - 1}
                                              </span>
                                            )}
                                          </>
                                        ) : (
                                          <span>No services</span>
                                        )}
                                      </div>
                                    </div>
                                  </Link>
                                ))}
                                {dayAppointments.length > 3 && (
                                  <div className="text-[10px] text-muted-foreground text-center">
                                    +{dayAppointments.length - 3} more
                                  </div>
                                )}
                              </div>
                            </div>
                          )
                        })
                      })()}
                    </div>
                  </div>
                ) : calendarView === "week" ? (
                  /* Week View */
                  <div className="border rounded-lg overflow-hidden">
                    {/* Day Headers */}
                    <div className="grid grid-cols-7 bg-muted">
                      {eachDayOfInterval({
                        start: startOfWeek(currentWeek),
                        end: endOfWeek(currentWeek)
                      }).map((day) => (
                        <div
                          key={day.toString()}
                          className="p-3 text-center border-r last:border-r-0"
                        >
                          <div className="text-sm font-medium">{format(day, "EEE")}</div>
                          <div className={`text-2xl font-bold ${isSameDay(day, new Date()) ? "text-blue-600" : ""}`}>
                            {format(day, "d")}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Week Grid */}
                    <div className="grid grid-cols-7">
                      {eachDayOfInterval({
                        start: startOfWeek(currentWeek),
                        end: endOfWeek(currentWeek)
                      }).map((day) => {
                        const dayAppointments = appointments.filter((apt) =>
                          isSameDay(new Date(apt.startTime), day)
                        )
                        const isToday = isSameDay(day, new Date())

                        return (
                          <div
                            key={day.toString()}
                            className={`min-h-[300px] p-2 border-r border-b last:border-r-0 ${
                              isToday ? "bg-blue-50" : ""
                            }`}
                          >
                            <div className="space-y-1">
                              {dayAppointments.map((apt) => (
                                <Link
                                  key={apt.id}
                                  href={`/dashboard/appointments/${apt.id}`}
                                  className="block"
                                >
                                  <div
                                    className={`text-xs p-2 rounded cursor-pointer hover:opacity-80 transition-opacity ${
                                      apt.status === "COMPLETED"
                                        ? "bg-green-100 text-green-800"
                                        : apt.status === "CANCELLED" || apt.status === "NO_SHOW"
                                        ? "bg-red-100 text-red-800"
                                        : apt.status === "CONFIRMED" || apt.status === "CHECKED_IN"
                                        ? "bg-blue-100 text-blue-800"
                                        : "bg-gray-100 text-gray-800"
                                    }`}
                                  >
                                    <div className="font-bold">
                                      {format(new Date(apt.startTime), "HH:mm")}
                                    </div>
                                    <div className="font-medium truncate">
                                      {apt.customerName}
                                    </div>
                                    <div className="truncate text-[10px] flex items-center gap-1">
                                      {apt.serviceItems && apt.serviceItems.length > 0 ? (
                                        <>
                                          <span>{apt.serviceItems[0].service.name}</span>
                                          {apt.serviceItems.length > 1 && (
                                            <span className="font-semibold">
                                              +{apt.serviceItems.length - 1}
                                            </span>
                                          )}
                                        </>
                                      ) : (
                                        <span>No services</span>
                                      )}
                                    </div>
                                  </div>
                                </Link>
                              ))}
                              {dayAppointments.length === 0 && (
                                <div className="text-xs text-muted-foreground text-center py-4">
                                  No appointments
                                </div>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ) : (
                  /* Day View */
                  <div className="border rounded-lg overflow-hidden">
                    {/* Time Slots */}
                    <div className="max-h-[600px] overflow-y-auto">
                      {eachHourOfInterval({
                        start: startOfDay(currentDay),
                        end: endOfDay(currentDay)
                      }).map((hour) => {
                        const hourAppointments = appointments.filter((apt) => {
                          const aptStart = new Date(apt.startTime)
                          return aptStart.getHours() === hour.getHours() && 
                                 isSameDay(aptStart, currentDay)
                        })

                        return (
                          <div key={hour.toString()} className="flex border-b">
                            {/* Time Label */}
                            <div className="w-20 p-3 bg-muted text-sm font-medium text-center border-r">
                              {format(hour, "HH:mm")}
                            </div>
                            
                            {/* Appointments for this hour */}
                            <div className="flex-1 p-2 min-h-20">
                              {hourAppointments.length > 0 ? (
                                <div className="space-y-2">
                                  {hourAppointments.map((apt) => (
                                    <Link
                                      key={apt.id}
                                      href={`/dashboard/appointments/${apt.id}`}
                                      className="block"
                                    >
                                      <div
                                        className={`p-3 rounded cursor-pointer hover:opacity-80 transition-opacity ${
                                          apt.status === "COMPLETED"
                                            ? "bg-green-100 text-green-800"
                                            : apt.status === "CANCELLED" || apt.status === "NO_SHOW"
                                            ? "bg-red-100 text-red-800"
                                            : apt.status === "CONFIRMED" || apt.status === "CHECKED_IN"
                                            ? "bg-blue-100 text-blue-800"
                                            : "bg-gray-100 text-gray-800"
                                        }`}
                                      >
                                        <div className="flex items-center justify-between">
                                          <div className="flex-1">
                                            <div className="font-bold text-sm">
                                              {format(new Date(apt.startTime), "HH:mm")} - {format(new Date(apt.endTime), "HH:mm")}
                                            </div>
                                            <div className="font-medium">
                                              {apt.customerName}
                                            </div>
                                            <div className="text-sm">
                                              {apt.serviceItems && apt.serviceItems.length > 0 ? (
                                                <div className="flex items-center gap-1">
                                                  <span>{apt.serviceItems[0].service.name}</span>
                                                  {apt.serviceItems.length > 1 && (
                                                    <Badge variant="outline" className="text-xs ml-1">
                                                      +{apt.serviceItems.length - 1} services
                                                    </Badge>
                                                  )}
                                                </div>
                                              ) : (
                                                <span>No services</span>
                                              )}
                                            </div>
                                            <div className="text-xs">
                                              {apt.serviceItems && apt.serviceItems.length > 0 && apt.serviceItems[0].resource ? (
                                                <>
                                                  {apt.serviceItems[0].resource.name} ({apt.serviceItems[0].resource.type})
                                                  {apt.serviceItems.length > 1 && <span className="ml-1">+ more</span>}
                                                </>
                                              ) : (
                                                <span>No resource</span>
                                              )}
                                            </div>
                                          </div>
                                          <div className="ml-2">
                                            <Badge variant={getStatusBadgeVariant(apt.status)}>
                                              {getStatusLabel(apt.status)}
                                            </Badge>
                                          </div>
                                        </div>
                                      </div>
                                    </Link>
                                  ))}
                                </div>
                              ) : (
                                <div className="text-sm text-muted-foreground h-full flex items-center">
                                  Available
                                </div>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </ModuleGuard>
  )
}
