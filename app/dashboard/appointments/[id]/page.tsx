"use client"

import { use, useEffect, useReducer, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  IconArrowLeft,
  IconEdit,
  IconCalendar,
  IconClock,
  IconUser,
  IconPhone,
  IconMail,
  IconBriefcase,
  IconReceipt,
  IconChevronDown,
} from "@tabler/icons-react"
import { Loader2 } from "lucide-react"
import { format } from "date-fns"
import { toast } from "sonner"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"
import { checkAndSyncInvoiceForAppointment } from "@/lib/invoice-number"
import {
  getAvailableStatusTransitions,
  getStatusBadgeVariant,
  getStatusIcon,
  getStatusLabel,
  getPaymentStatusBadgeVariant,
  getPaymentStatusLabel,
  canEditAppointment,
  canCreateInvoice,
  calculateRemainingBalance,
  formatAppointmentTimeRange,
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
    unitPrice: number
    totalPrice: number
    duration: number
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
    email: string | null
    phone: string
  }
  store: {
    id: string
    name: string
  }
}

// State interface
interface AppointmentState {
  appointment: Appointment | null
  loading: boolean
  markingDone: boolean
  checkingInvoice: boolean
  createdInvoiceId: string | null
  existingInvoiceId: string | null
  updatingStatus: boolean
}

// Action types
type AppointmentAction =
  | { type: "SET_LOADING"; payload: boolean }
  | { type: "SET_APPOINTMENT"; payload: Appointment }
  | { type: "SET_MARKING_DONE"; payload: boolean }
  | { type: "SET_CHECKING_INVOICE"; payload: boolean }
  | { type: "SET_CREATED_INVOICE_ID"; payload: string }
  | { type: "SET_EXISTING_INVOICE_ID"; payload: string }
  | { type: "UPDATE_APPOINTMENT"; payload: Appointment }
  | { type: "SET_UPDATING_STATUS"; payload: boolean }

// Initial state
const initialState: AppointmentState = {
  appointment: null,
  loading: true,
  markingDone: false,
  checkingInvoice: false,
  createdInvoiceId: null,
  existingInvoiceId: null,
  updatingStatus: false,
}

// Reducer function
function appointmentReducer(
  state: AppointmentState,
  action: AppointmentAction
): AppointmentState {
  switch (action.type) {
    case "SET_LOADING":
      return { ...state, loading: action.payload }
    case "SET_APPOINTMENT":
      return { ...state, appointment: action.payload, loading: false }
    case "SET_MARKING_DONE":
      return { ...state, markingDone: action.payload }
    case "SET_CHECKING_INVOICE":
      return { ...state, checkingInvoice: action.payload }
    case "SET_CREATED_INVOICE_ID":
      return { ...state, createdInvoiceId: action.payload }
    case "SET_EXISTING_INVOICE_ID":
      return { ...state, existingInvoiceId: action.payload }
    case "UPDATE_APPOINTMENT":
      return { ...state, appointment: action.payload }
    case "SET_UPDATING_STATUS":
      return { ...state, updatingStatus: action.payload }
    default:
      return state
  }
}

// Custom hook for appointment operations
function useAppointmentOperations(
  appointmentId: string,
  dispatch: React.Dispatch<AppointmentAction>
) {
  const router = useRouter()

  const fetchAppointment = async () => {
    try {
      dispatch({ type: "SET_LOADING", payload: true })
      const response = await fetch(`/api/tenant/appointments/${appointmentId}`)
      const data = await response.json()

      if (response.ok) {
        dispatch({ type: "SET_APPOINTMENT", payload: data })
        if (data.appointmentNumber) {
          await checkExistingInvoice(data)
        }
      } else {
        toast.error(data.error || "Failed to fetch appointment")
        router.push("/dashboard/appointments")
      }
    } catch (error) {
      console.error("Error fetching appointment:", error)
      toast.error("Failed to fetch appointment")
      router.push("/dashboard/appointments")
    } finally {
      dispatch({ type: "SET_LOADING", payload: false })
    }
  }

  const checkExistingInvoice = async (appointmentData: Appointment) => {
    try {
      dispatch({ type: "SET_CHECKING_INVOICE", payload: true })

      const result = await checkAndSyncInvoiceForAppointment(
        appointmentData.appointmentNumber,
        appointmentId,
        appointmentData.paymentStatus,
        appointmentData.totalPaid
      )

      if (result.invoiceId) {
        dispatch({ type: "SET_EXISTING_INVOICE_ID", payload: result.invoiceId })

        if (result.synced) {
          const refreshResponse = await fetch(
            `/api/tenant/appointments/${appointmentId}`
          )
          const refreshData = await refreshResponse.json()
          if (refreshResponse.ok) {
            dispatch({ type: "UPDATE_APPOINTMENT", payload: refreshData })
          }
        }
      }
    } catch (error) {
      console.error("Error checking for existing invoice:", error)
    } finally {
      dispatch({ type: "SET_CHECKING_INVOICE", payload: false })
    }
  }

  const handleMarkAsDone = async () => {
    try {
      dispatch({ type: "SET_MARKING_DONE", payload: true })
      const response = await fetch(
        `/api/tenant/appointments/${appointmentId}/mark-done`,
        {
          method: "POST",
        }
      )

      const data = await response.json()

      if (response.ok) {
        toast.success("Appointment marked as done and invoice created!")
        dispatch({ type: "SET_CREATED_INVOICE_ID", payload: data.invoice.id })

        const updatedResponse = await fetch(
          `/api/tenant/appointments/${appointmentId}`
        )
        const updatedData = await updatedResponse.json()
        if (updatedResponse.ok) {
          dispatch({ type: "UPDATE_APPOINTMENT", payload: updatedData })
        }
      } else {
        toast.error(data.error || "Failed to mark appointment as done")
      }
    } catch (error) {
      console.error("Error marking appointment as done:", error)
      toast.error("Failed to mark appointment as done")
    } finally {
      dispatch({ type: "SET_MARKING_DONE", payload: false })
    }
  }

  const handleStatusChange = async (newStatus: string) => {
    try {
      dispatch({ type: "SET_UPDATING_STATUS", payload: true })
      const response = await fetch(
        `/api/tenant/appointments/${appointmentId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status: newStatus }),
        }
      )

      const data = await response.json()

      if (response.ok) {
        toast.success(`Status updated to ${getStatusLabel(newStatus as AppointmentStatus)}`)
        dispatch({ type: "UPDATE_APPOINTMENT", payload: data })
      } else {
        const errorMessage = data.details || data.error || "Failed to update status"
        toast.error(errorMessage)
        console.error("Status update error:", data)
      }
    } catch (error) {
      console.error("Error updating status:", error)
      toast.error("Failed to update status. Please try again.")
    } finally {
      dispatch({ type: "SET_UPDATING_STATUS", payload: false })
    }
  }

  return { fetchAppointment, handleMarkAsDone, handleStatusChange }
}

export default function AppointmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const unwrappedParams = use(params)
  const [state, dispatch] = useReducer(appointmentReducer, initialState)
  const { fetchAppointment, handleMarkAsDone, handleStatusChange } = useAppointmentOperations(
    unwrappedParams.id,
    dispatch
  )
  
  // Confirmation dialog state
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean
    status: string
    title: string
    description: string
  }>({
    open: false,
    status: "",
    title: "",
    description: "",
  })

  useEffect(() => {
    fetchAppointment()
  }, [unwrappedParams.id])

  const { appointment, loading, markingDone, createdInvoiceId, existingInvoiceId, updatingStatus } =
    state

  const invoiceId = createdInvoiceId || existingInvoiceId
  const canCreateInvoice =
    appointment?.status === "CHECKOUT" &&
    !existingInvoiceId &&
    !createdInvoiceId &&
    appointment?.serviceItems &&
    appointment.serviceItems.length > 0

  // Get available status transitions
  const availableTransitions = appointment 
    ? getAvailableStatusTransitions(appointment.status)
    : []

  const handleStatusClick = (newStatus: string, label: string) => {
    // Show confirmation for destructive actions
    if (newStatus === "CANCELLED" || newStatus === "NO_SHOW") {
      setConfirmDialog({
        open: true,
        status: newStatus,
        title: `${label}?`,
        description: 
          newStatus === "CANCELLED" 
            ? "Are you sure you want to cancel this appointment? This action cannot be undone."
            : "Are you sure the customer didn't show up? This will mark the appointment as a no-show.",
      })
    } else {
      handleStatusChange(newStatus)
    }
  }

  const confirmStatusChange = () => {
    handleStatusChange(confirmDialog.status)
    setConfirmDialog({ open: false, status: "", title: "", description: "" })
  }

  if (loading) {
    return (
      <ModuleGuard moduleId="appointments">
        <div className="space-y-6">
          {/* Header Skeleton */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="h-9 w-9 bg-muted rounded animate-pulse" />
              <div className="space-y-2">
                <div className="h-8 w-48 bg-muted rounded animate-pulse" />
                <div className="h-4 w-32 bg-muted rounded animate-pulse" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-6 w-28 bg-muted rounded-full animate-pulse" />
              <div className="h-6 w-24 bg-muted rounded-full animate-pulse" />
              <div className="h-10 w-36 bg-muted rounded animate-pulse" />
              <div className="h-10 w-32 bg-muted rounded animate-pulse" />
            </div>
          </div>

          {/* Customer & Appointment Info Cards */}
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <div className="h-6 w-40 bg-muted rounded animate-pulse" />
              </CardHeader>
              <CardContent className="space-y-4">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="h-5 w-5 bg-muted rounded animate-pulse" />
                    <div className="space-y-1 flex-1">
                      <div className="h-3 w-20 bg-muted rounded animate-pulse" />
                      <div className="h-4 w-full bg-muted rounded animate-pulse" />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="h-6 w-48 bg-muted rounded animate-pulse" />
              </CardHeader>
              <CardContent className="space-y-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="h-5 w-5 bg-muted rounded animate-pulse" />
                    <div className="space-y-1 flex-1">
                      <div className="h-3 w-24 bg-muted rounded animate-pulse" />
                      <div className="h-4 w-full bg-muted rounded animate-pulse" />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Service Items Card */}
          <Card>
            <CardHeader>
              <div className="h-6 w-32 bg-muted rounded animate-pulse" />
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {/* Table Header */}
                <div className="grid grid-cols-12 gap-4 pb-2 border-b">
                  <div className="col-span-4 h-4 bg-muted rounded animate-pulse" />
                  <div className="col-span-2 h-4 bg-muted rounded animate-pulse" />
                  <div className="col-span-2 h-4 bg-muted rounded animate-pulse" />
                  <div className="col-span-2 h-4 bg-muted rounded animate-pulse" />
                  <div className="col-span-2 h-4 bg-muted rounded animate-pulse" />
                </div>
                {/* Table Rows */}
                {[1, 2].map((i) => (
                  <div key={i} className="grid grid-cols-12 gap-4 py-3">
                    <div className="col-span-4 space-y-1">
                      <div className="h-4 w-3/4 bg-muted rounded animate-pulse" />
                      <div className="h-3 w-1/2 bg-muted rounded animate-pulse" />
                    </div>
                    <div className="col-span-2 h-4 bg-muted rounded animate-pulse" />
                    <div className="col-span-2 h-4 bg-muted rounded animate-pulse" />
                    <div className="col-span-2 h-4 bg-muted rounded animate-pulse" />
                    <div className="col-span-2 h-4 bg-muted rounded animate-pulse" />
                  </div>
                ))}
                {/* Total */}
                <div className="border-t pt-4">
                  <div className="flex justify-end">
                    <div className="space-y-2 w-64">
                      <div className="flex justify-between">
                        <div className="h-4 w-20 bg-muted rounded animate-pulse" />
                        <div className="h-4 w-24 bg-muted rounded animate-pulse" />
                      </div>
                      <div className="flex justify-between">
                        <div className="h-5 w-16 bg-muted rounded animate-pulse" />
                        <div className="h-5 w-28 bg-muted rounded animate-pulse" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Payment Information Card */}
          <Card>
            <CardHeader>
              <div className="h-6 w-48 bg-muted rounded animate-pulse" />
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="flex justify-between">
                    <div className="h-4 w-32 bg-muted rounded animate-pulse" />
                    <div className="h-4 w-24 bg-muted rounded animate-pulse" />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Notes Card */}
          <Card>
            <CardHeader>
              <div className="h-6 w-20 bg-muted rounded animate-pulse" />
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="h-4 w-full bg-muted rounded animate-pulse" />
                <div className="h-4 w-3/4 bg-muted rounded animate-pulse" />
              </div>
            </CardContent>
          </Card>

          {/* Loading indicator */}
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            <span className="ml-2 text-muted-foreground">Loading appointment details...</span>
          </div>
        </div>
      </ModuleGuard>
    )
  }

  if (!appointment) {
    return null
  }

  return (
    <ModuleGuard moduleId="appointments">
      <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/dashboard/appointments">
                <IconArrowLeft className="mr-2 h-4 w-4" />
                Back
              </Link>
            </Button>
            <div>
              <h1 className="text-3xl font-bold tracking-tight">
                {appointment.appointmentNumber}
              </h1>
              <p className="text-muted-foreground">Appointment details</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Status Change Dropdown */}
            {availableTransitions.length > 0 && (
              <PermissionGuard moduleId="appointments" action="update">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" disabled={updatingStatus}>
                      {updatingStatus ? (
                        "Updating..."
                      ) : (
                        <>
                          Change Status
                          <IconChevronDown className="ml-2 h-4 w-4" />
                        </>
                      )}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel>Update Status</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    
                    {availableTransitions.map((transition, index) => {
                      const isDestructive = transition.variant === "destructive"
                      const showSeparator = 
                        index === availableTransitions.length - 2 && 
                        isDestructive

                      return (
                        <div key={transition.status}>
                          {showSeparator && <DropdownMenuSeparator />}
                          <DropdownMenuItem 
                            onClick={() => handleStatusClick(transition.status, transition.label)}
                            disabled={updatingStatus}
                            className={isDestructive ? "text-destructive focus:text-destructive" : ""}
                          >
                            <div className="flex flex-col">
                              <div className="flex items-center">
                                {transition.icon}
                                {transition.label}
                              </div>
                              {transition.description && (
                                <span className="text-xs text-muted-foreground ml-6">
                                  {transition.description}
                                </span>
                              )}
                            </div>
                          </DropdownMenuItem>
                        </div>
                      )
                    })}
                  </DropdownMenuContent>
                </DropdownMenu>
              </PermissionGuard>
            )}

            {invoiceId && (
              <Button variant="outline" asChild>
                <Link href={`/dashboard/invoices/${invoiceId}`}>
                  <IconReceipt className="mr-2 h-4 w-4" />
                  View Invoice
                </Link>
              </Button>
            )}

            {canCreateInvoice && (
              <PermissionGuard moduleId="appointments" action="update">
                <Button
                  variant="default"
                  onClick={handleMarkAsDone}
                  disabled={markingDone}
                >
                  <IconReceipt className="mr-2 h-4 w-4" />
                  {markingDone ? "Creating Invoice..." : "Create Invoice & Mark Done"}
                </Button>
              </PermissionGuard>
            )}

            {appointment.status !== "COMPLETED" && 
             appointment.status !== "CANCELLED" &&
             appointment.status !== "NO_SHOW" && (
              <PermissionGuard moduleId="appointments" action="update">
                <Button asChild variant="outline">
                  <Link href={`/dashboard/appointments/${unwrappedParams.id}/edit`}>
                    <IconEdit className="mr-2 h-4 w-4" />
                    Edit
                  </Link>
                </Button>
              </PermissionGuard>
            )}
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Appointment Info */}
          <Card>
            <CardHeader>
              <CardTitle>Appointment Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Status</span>
                <Badge variant={getStatusBadgeVariant(appointment.status)} className="flex items-center gap-1">
                  {getStatusIcon(appointment.status)}
                  {getStatusLabel(appointment.status)}
                </Badge>
              </div>
              <Separator />
              <div className="flex items-start gap-3">
                <IconCalendar className="h-5 w-5 text-muted-foreground mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm font-medium">Date & Time</p>
                  <p className="text-sm text-muted-foreground">
                    {format(new Date(appointment.startTime), "EEEE, MMMM dd, yyyy")}
                  </p>
                  <div className="flex items-center gap-1 mt-1">
                    <IconClock className="h-3 w-3" />
                    <p className="text-sm text-muted-foreground">
                      {format(new Date(appointment.startTime), "HH:mm")} -{" "}
                      {format(new Date(appointment.endTime), "HH:mm")}
                    </p>
                  </div>
                </div>
              </div>
              <Separator />
              <div className="flex items-start gap-3">
                <IconBriefcase className="h-5 w-5 text-muted-foreground mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm font-medium mb-3">
                    {appointment.serviceItems && appointment.serviceItems.length > 0
                      ? "Services"
                      : "Service"}
                  </p>
                  
                  {/* Display service items if available */}
                  {appointment.serviceItems && appointment.serviceItems.length > 0 ? (
                    <div className="border rounded-lg overflow-hidden">
                      <table className="w-full text-sm">
                        <thead className="bg-muted">
                          <tr>
                            <th className="text-left p-2 font-medium">Service</th>
                            <th className="text-left p-2 font-medium">Resource</th>
                            <th className="text-center p-2 font-medium">Qty</th>
                            <th className="text-right p-2 font-medium">Unit Price</th>
                            <th className="text-right p-2 font-medium">Total</th>
                            <th className="text-center p-2 font-medium">Duration</th>
                          </tr>
                        </thead>
                        <tbody>
                          {appointment.serviceItems.map((item) => (
                            <tr key={item.id} className="border-t">
                              <td className="p-2">
                                {item.service.name}
                                {item.service.category && (
                                  <span className="text-muted-foreground text-xs block">
                                    {item.service.category}
                                  </span>
                                )}
                              </td>
                              <td className="p-2">
                                {item.resource ? (
                                  <>
                                    {item.resource.name}
                                    <span className="text-muted-foreground text-xs block">
                                      {item.resource.type}
                                    </span>
                                  </>
                                ) : (
                                  <span className="text-muted-foreground text-xs">N/A</span>
                                )}
                              </td>
                              <td className="p-2 text-center">{item.quantity}</td>
                              <td className="p-2 text-right">
                                {new Intl.NumberFormat("id-ID", {
                                  style: "currency",
                                  currency: "IDR",
                                  minimumFractionDigits: 0,
                                }).format(Number(item.unitPrice))}
                              </td>
                              <td className="p-2 text-right font-medium">
                                {new Intl.NumberFormat("id-ID", {
                                  style: "currency",
                                  currency: "IDR",
                                  minimumFractionDigits: 0,
                                }).format(Number(item.totalPrice))}
                              </td>
                              <td className="p-2 text-center">
                                {item.duration * item.quantity} min
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="bg-muted border-t">
                          <tr>
                            <td className="p-2 font-medium">Total</td>
                            <td className="p-2"></td>
                            <td className="p-2 text-center font-medium">
                              {appointment.serviceItems.reduce((sum, item) => sum + item.quantity, 0)}
                            </td>
                            <td className="p-2"></td>
                            <td className="p-2 text-right font-bold">
                              {new Intl.NumberFormat("id-ID", {
                                style: "currency",
                                currency: "IDR",
                                minimumFractionDigits: 0,
                              }).format(
                                appointment.serviceItems.reduce((sum, item) => sum + Number(item.totalPrice), 0)
                              )}
                            </td>
                            <td className="p-2 text-center font-medium">
                              {appointment.serviceItems.reduce(
                                (sum, item) => sum + item.duration * item.quantity,
                                0
                              )}{" "}
                              min
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">No services added</p>
                  )}
                </div>
              </div>

              {appointment.notes && (
                <>
                  <Separator />
                  <div>
                    <p className="text-sm font-medium mb-1">Notes</p>
                    <p className="text-sm text-muted-foreground">{appointment.notes}</p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Customer & Payment Info */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Customer Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-start gap-3">
                  <IconUser className="h-5 w-5 text-muted-foreground mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm font-medium">Name</p>
                    <p className="text-sm">{appointment.customerName}</p>
                  </div>
                </div>
                <Separator />
                <div className="flex items-start gap-3">
                  <IconPhone className="h-5 w-5 text-muted-foreground mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm font-medium">Phone</p>
                    <p className="text-sm">{appointment.customerPhone}</p>
                  </div>
                </div>
                {appointment.customerEmail && (
                  <>
                    <Separator />
                    <div className="flex items-start gap-3">
                      <IconMail className="h-5 w-5 text-muted-foreground mt-0.5" />
                      <div className="flex-1">
                        <p className="text-sm font-medium">Email</p>
                        <p className="text-sm">{appointment.customerEmail}</p>
                      </div>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Payment Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Payment Status</span>
                  <Badge variant={getPaymentStatusBadgeVariant(appointment.paymentStatus)}>
                    {getPaymentStatusLabel(appointment.paymentStatus)}
                  </Badge>
                </div>
                <Separator />
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Total Amount</span>
                    <span className="text-sm font-medium">
                      {new Intl.NumberFormat("id-ID", {
                        style: "currency",
                        currency: "IDR",
                        minimumFractionDigits: 0,
                      }).format(Number(appointment.price))}
                    </span>
                  </div>
                  {appointment.depositPaid && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Deposit Paid</span>
                      <span className="text-sm font-medium">
                        {new Intl.NumberFormat("id-ID", {
                          style: "currency",
                          currency: "IDR",
                          minimumFractionDigits: 0,
                        }).format(Number(appointment.depositPaid))}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Total Paid</span>
                    <span className="text-sm font-medium">
                      {new Intl.NumberFormat("id-ID", {
                        style: "currency",
                        currency: "IDR",
                        minimumFractionDigits: 0,
                      }).format(Number(appointment.totalPaid))}
                    </span>
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Remaining Balance</span>
                    <span className="text-sm font-medium">
                      {new Intl.NumberFormat("id-ID", {
                        style: "currency",
                        currency: "IDR",
                        minimumFractionDigits: 0,
                      }).format(Number(appointment.price) - Number(appointment.totalPaid))}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Confirmation Dialog for destructive actions */}
        <AlertDialog open={confirmDialog.open} onOpenChange={(open) => !open && setConfirmDialog({ open: false, status: "", title: "", description: "" })}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{confirmDialog.title}</AlertDialogTitle>
              <AlertDialogDescription>
                {confirmDialog.description}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={confirmStatusChange}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                Confirm
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </ModuleGuard>
  )
}
