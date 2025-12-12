"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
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
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { toast } from "sonner"
import {
  IconPlus,
  IconTrash,
  IconCalendar,
  IconClock,
  IconLoader2,
} from "@tabler/icons-react"
import { format } from "date-fns"
import { cn } from "@/lib/utils"
import { useSelectedStore } from "@/hooks/use-selected-store"

interface Customer {
  id: string
  firstName: string
  lastName: string
  email: string | null
  phone: string
}

interface Service {
  id: string
  name: string
  category: string | null
  description: string | null
  price: number
  duration: number
}

interface Resource {
  id: string
  name: string
  type: string
  description: string | null
}

interface ServiceItem {
  id: string
  serviceId: string
  serviceName: string
  resourceId: string // Resource assigned to this service
  quantity: number
  unitPrice: number
  totalPrice: number
  duration: number
}

interface AppointmentFormData {
  customerId: string
  customerName: string
  customerPhone: string
  customerEmail: string
  appointmentDate: Date | undefined
  startTime: string
  endTime: string
  depositPaid: string
  notes: string
  status: string
  paymentStatus: string
  serviceItems: ServiceItem[]
}

interface AppointmentFormProps {
  appointment?: any
  onSubmit: (data: any) => Promise<void>
  onCancel: () => void
  tenantId: string
}

export function AppointmentForm({
  appointment,
  onSubmit,
  onCancel,
  tenantId,
}: AppointmentFormProps) {
  const [loading, setLoading] = useState(false)
  const [customers, setCustomers] = useState<Customer[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [resources, setResources] = useState<Resource[]>([])
  const [selectedServiceId, setSelectedServiceId] = useState("")
  const selectedStoreId = useSelectedStore()

  const [formData, setFormData] = useState<AppointmentFormData>({
    customerId: appointment?.customerId || "",
    customerName: appointment?.customerName || "",
    customerPhone: appointment?.customerPhone || "",
    customerEmail: appointment?.customerEmail || "",
    appointmentDate: appointment?.startTime ? new Date(appointment.startTime) : undefined,
    startTime: appointment?.startTime ? format(new Date(appointment.startTime), "HH:mm") : "",
    endTime: appointment?.endTime ? format(new Date(appointment.endTime), "HH:mm") : "",
    depositPaid: appointment?.depositPaid?.toString() || "",
    notes: appointment?.notes || "",
    status: appointment?.status || "SCHEDULED",
    paymentStatus: appointment?.paymentStatus || "UNPAID",
    serviceItems: appointment?.serviceItems?.map((item: any) => ({
      id: item.id,
      serviceId: item.serviceId,
      serviceName: item.service.name,
      resourceId: item.resourceId || "", // Resource now on service item
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice),
      totalPrice: Number(item.totalPrice),
      duration: item.duration,
    })) || [],
  })

  // Fetch customers
  useEffect(() => {
    const fetchCustomers = async () => {
      if (!selectedStoreId) return
      
      try {
        const response = await fetch(`/api/tenant/customers?storeId=${selectedStoreId}&limit=100`)
        const data = await response.json()
        if (response.ok) {
          setCustomers(data.customers || [])
        }
      } catch (error) {
        console.error("Error fetching customers:", error)
      }
    }

    fetchCustomers()
  }, [selectedStoreId])

  // Fetch services
  useEffect(() => {
    const fetchServices = async () => {
      if (!selectedStoreId) return
      
      try {
        const response = await fetch(`/api/tenant/appointment-services?storeId=${selectedStoreId}`)
        const data = await response.json()
        if (response.ok) {
          setServices(data.services || [])
        }
      } catch (error) {
        console.error("Error fetching services:", error)
      }
    }

    fetchServices()
  }, [selectedStoreId])

  // Fetch resources
  useEffect(() => {
    const fetchResources = async () => {
      if (!selectedStoreId) return
      
      try {
        const response = await fetch(`/api/tenant/appointment-resources?storeId=${selectedStoreId}`)
        const data = await response.json()
        if (response.ok) {
          setResources(data.resources || [])
        }
      } catch (error) {
        console.error("Error fetching resources:", error)
      }
    }

    fetchResources()
  }, [selectedStoreId])

  // Update customer details when customer is selected
  const handleCustomerChange = (customerId: string) => {
    const customer = customers.find((c) => c.id === customerId)
    if (customer) {
      setFormData((prev) => ({
        ...prev,
        customerId,
        customerName: `${customer.firstName} ${customer.lastName}`,
        customerPhone: customer.phone,
        customerEmail: customer.email || "",
      }))
    }
  }

  // Add service to the list
  const handleAddService = () => {
    if (!selectedServiceId) {
      toast.error("Please select a service")
      return
    }

    const service = services.find((s) => s.id === selectedServiceId)
    if (!service) return

    // Check if service already exists
    if (formData.serviceItems.some((item) => item.serviceId === selectedServiceId)) {
      toast.error("Service already added")
      return
    }

    const newItem: ServiceItem = {
      id: `temp-${Date.now()}`,
      serviceId: service.id,
      serviceName: service.name,
      resourceId: "", // User will select resource in table
      quantity: 1,
      unitPrice: Number(service.price),
      totalPrice: Number(service.price),
      duration: service.duration,
    }

    setFormData((prev) => ({
      ...prev,
      serviceItems: [...prev.serviceItems, newItem],
    }))
    setSelectedServiceId("")
    toast.success("Service added")
  }

  // Remove service from the list
  const handleRemoveService = (id: string) => {
    setFormData((prev) => ({
      ...prev,
      serviceItems: prev.serviceItems.filter((item) => item.id !== id),
    }))
    toast.success("Service removed")
  }

  // Update service quantity
  const handleQuantityChange = (id: string, quantity: number) => {
    if (quantity < 1) return
    
    setFormData((prev) => ({
      ...prev,
      serviceItems: prev.serviceItems.map((item) =>
        item.id === id
          ? {
              ...item,
              quantity,
              totalPrice: item.unitPrice * quantity,
            }
          : item
      ),
    }))
  }

  // Auto-calculate end time when service items or start time changes
  useEffect(() => {
    const totalDuration = formData.serviceItems.reduce(
      (sum, item) => sum + item.duration * item.quantity,
      0
    )

    if (formData.startTime && formData.appointmentDate && totalDuration > 0) {
      const [hours, minutes] = formData.startTime.split(":").map(Number)
      const totalMinutes = hours * 60 + minutes + totalDuration
      const endHours = Math.floor(totalMinutes / 60)
      const endMinutes = totalMinutes % 60
      const endTime = `${String(endHours).padStart(2, "0")}:${String(endMinutes).padStart(2, "0")}`
      
      setFormData((prev) => ({
        ...prev,
        endTime,
      }))
    }
  }, [formData.serviceItems, formData.startTime, formData.appointmentDate])

  // Calculate totals
  const totalPrice = formData.serviceItems.reduce((sum, item) => sum + item.totalPrice, 0)
  const totalDuration = formData.serviceItems.reduce(
    (sum, item) => sum + item.duration * item.quantity,
    0
  )
  const remainingBalance = totalPrice - (parseFloat(formData.depositPaid) || 0)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // Validation
    if (!formData.customerId) {
      toast.error("Please select a customer")
      return
    }

    if (!formData.appointmentDate) {
      toast.error("Please select appointment date")
      return
    }

    if (!formData.startTime || !formData.endTime) {
      toast.error("Please set appointment time")
      return
    }

    if (formData.serviceItems.length === 0) {
      toast.error("Please add at least one service")
      return
    }

    // Validate each service item has a resource
    const itemsWithoutResource = formData.serviceItems.filter(
      (item) => !item.resourceId || item.resourceId.trim() === ""
    )
    if (itemsWithoutResource.length > 0) {
      const serviceNames = itemsWithoutResource.map(item => item.serviceName).join(", ")
      toast.error(`Please assign a resource to: ${serviceNames}`)
      return
    }

    try {
      setLoading(true)

      // Combine date and time into ISO datetime
      const startDateTime = new Date(
        `${format(formData.appointmentDate, "yyyy-MM-dd")}T${formData.startTime}:00`
      )
      const endDateTime = new Date(
        `${format(formData.appointmentDate, "yyyy-MM-dd")}T${formData.endTime}:00`
      )

      const payload = {
        storeId: selectedStoreId,
        customerId: formData.customerId,
        customerName: formData.customerName,
        customerPhone: formData.customerPhone,
        customerEmail: formData.customerEmail || null,
        startTime: startDateTime.toISOString(),
        endTime: endDateTime.toISOString(),
        depositPaid: formData.depositPaid ? parseFloat(formData.depositPaid) : null,
        notes: formData.notes || null,
        status: formData.status,
        paymentStatus: formData.paymentStatus,
        serviceItems: formData.serviceItems.map((item) => ({
          serviceId: item.serviceId,
          resourceId: item.resourceId, // Resource now on service item
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          totalPrice: item.totalPrice,
          duration: item.duration,
        })),
      }

      console.log('=== Submitting Appointment ===')
      console.log('Payload:', JSON.stringify(payload, null, 2))
      console.log('Service Items:', payload.serviceItems)
      payload.serviceItems.forEach((item, index) => {
        console.log(`Item ${index} resourceId:`, item.resourceId, 'type:', typeof item.resourceId, 'empty?', !item.resourceId || item.resourceId.trim() === '')
      })

      await onSubmit(payload)
    } catch (error) {
      console.error("Error submitting appointment:", error)
      toast.error("Failed to save appointment")
    } finally {
      setLoading(false)
    }
  }

  if (!selectedStoreId) {
    return (
      <div className="flex h-full items-center justify-center py-8">
        <div className="text-muted-foreground">Please select a store first</div>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Customer Information */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold">Customer Information</h3>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="customerId">
              Customer <span className="text-destructive">*</span>
            </Label>
            <Select
              value={formData.customerId}
              onValueChange={handleCustomerChange}
              required
            >
              <SelectTrigger id="customerId">
                <SelectValue placeholder="Choose a customer" />
              </SelectTrigger>
              <SelectContent>
                {customers.map((customer) => (
                  <SelectItem key={customer.id} value={customer.id}>
                    {customer.firstName} {customer.lastName} - {customer.phone}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="customerPhone">
              Phone <span className="text-destructive">*</span>
            </Label>
            <Input
              id="customerPhone"
              value={formData.customerPhone}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, customerPhone: e.target.value }))
              }
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="customerName">
              Name <span className="text-destructive">*</span>
            </Label>
            <Input
              id="customerName"
              value={formData.customerName}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, customerName: e.target.value }))
              }
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="customerEmail">Email</Label>
            <Input
              id="customerEmail"
              type="email"
              value={formData.customerEmail}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, customerEmail: e.target.value }))
              }
            />
          </div>
        </div>
      </div>

      {/* Services */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold">Services</h3>
        
        {/* Add Service */}
        <div className="flex gap-2">
          <div className="flex-1">
            <Select
              value={selectedServiceId}
              onValueChange={setSelectedServiceId}
            >
              <SelectTrigger>
                <SelectValue placeholder="Choose a service to add" />
              </SelectTrigger>
              <SelectContent>
                {services.map((service) => (
                  <SelectItem key={service.id} value={service.id}>
                    {service.name} - {service.duration} min - IDR{" "}
                    {new Intl.NumberFormat("id-ID").format(Number(service.price))}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            type="button"
            onClick={handleAddService}
            disabled={!selectedServiceId}
          >
            <IconPlus className="h-4 w-4 mr-2" />
            Add Service
          </Button>
        </div>

        {/* Service Items Table */}
        {formData.serviceItems.length > 0 ? (
          <div className="border rounded-lg overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Service</TableHead>
                  <TableHead className="w-48">Resource</TableHead>
                  <TableHead className="text-center w-28">Quantity</TableHead>
                  <TableHead className="text-right w-32">Unit Price</TableHead>
                  <TableHead className="text-right w-32">Total</TableHead>
                  <TableHead className="text-center w-24">Duration</TableHead>
                  <TableHead className="text-center w-20"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {formData.serviceItems.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.serviceName}</TableCell>
                    <TableCell>
                      <Select
                        value={item.resourceId}
                        onValueChange={(value) => {
                          setFormData((prev) => ({
                            ...prev,
                            serviceItems: prev.serviceItems.map((si) =>
                              si.id === item.id ? { ...si, resourceId: value } : si
                            ),
                          }))
                        }}
                        required
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select resource" />
                        </SelectTrigger>
                        <SelectContent>
                          {resources.map((resource) => (
                            <SelectItem key={resource.id} value={resource.id}>
                              {resource.name} ({resource.type})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell className="text-center">
                      <Input
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(e) =>
                          handleQuantityChange(item.id, parseInt(e.target.value) || 1)
                        }
                        className="w-20 text-center mx-auto"
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      {new Intl.NumberFormat("id-ID", {
                        style: "currency",
                        currency: "IDR",
                        minimumFractionDigits: 0,
                      }).format(item.unitPrice)}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {new Intl.NumberFormat("id-ID", {
                        style: "currency",
                        currency: "IDR",
                        minimumFractionDigits: 0,
                      }).format(item.totalPrice)}
                    </TableCell>
                    <TableCell className="text-center">
                      {item.duration * item.quantity} min
                    </TableCell>
                    <TableCell className="text-center">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemoveService(item.id)}
                      >
                        <IconTrash className="h-4 w-4 text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableRow>
                <TableCell className="font-bold">Total</TableCell>
                <TableCell></TableCell>
                <TableCell className="text-center font-medium">
                  {formData.serviceItems.reduce((sum, item) => sum + item.quantity, 0)}
                </TableCell>
                <TableCell></TableCell>
                <TableCell className="text-right font-bold">
                  {new Intl.NumberFormat("id-ID", {
                    style: "currency",
                    currency: "IDR",
                    minimumFractionDigits: 0,
                  }).format(totalPrice)}
                </TableCell>
                <TableCell className="text-center font-medium">
                  {totalDuration} min
                </TableCell>
                <TableCell></TableCell>
              </TableRow>
            </Table>
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground border rounded-lg border-dashed">
            No services added yet. Select a service above and click "Add Service".
          </div>
        )}
      </div>

      {/* Appointment Details */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold">Appointment Details</h3>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="appointmentDate">
              Date <span className="text-destructive">*</span>
            </Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  id="appointmentDate"
                  variant="outline"
                  className={cn(
                    "w-full justify-start text-left font-normal",
                    !formData.appointmentDate && "text-muted-foreground"
                  )}
                >
                  <IconCalendar className="mr-2 h-4 w-4" />
                  {formData.appointmentDate ? (
                    format(formData.appointmentDate, "PPP")
                  ) : (
                    <span>Pick a date</span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0">
                <Calendar
                  mode="single"
                  selected={formData.appointmentDate}
                  onSelect={(date) =>
                    setFormData((prev) => ({ ...prev, appointmentDate: date }))
                  }
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>

          <div className="space-y-2">
            <Label htmlFor="startTime">
              Start Time <span className="text-destructive">*</span>
            </Label>
            <div className="relative">
              <IconClock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                id="startTime"
                type="time"
                value={formData.startTime}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, startTime: e.target.value }))
                }
                className="pl-9"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="endTime">
              End Time <span className="text-destructive">*</span>
            </Label>
            <div className="relative">
              <IconClock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                id="endTime"
                type="time"
                value={formData.endTime}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, endTime: e.target.value }))
                }
                className="pl-9"
                required
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Auto-calculated based on total service duration
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="status">Status</Label>
            <Select
              value={formData.status}
              onValueChange={(value) =>
                setFormData((prev) => ({ ...prev, status: value }))
              }
            >
              <SelectTrigger id="status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="SCHEDULED">Scheduled</SelectItem>
                <SelectItem value="CONFIRMED">Confirmed</SelectItem>
                <SelectItem value="CHECKED_IN">Checked In</SelectItem>
                <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="paymentStatus">Payment Status</Label>
            <Select
              value={formData.paymentStatus}
              onValueChange={(value) =>
                setFormData((prev) => ({ ...prev, paymentStatus: value }))
              }
            >
              <SelectTrigger id="paymentStatus">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="UNPAID">Unpaid</SelectItem>
                <SelectItem value="DEPOSIT_PAID">Deposit Paid</SelectItem>
                <SelectItem value="PAID">Paid</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="notes">Notes</Label>
          <Textarea
            id="notes"
            value={formData.notes}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, notes: e.target.value }))
            }
            placeholder="Special requests, instructions, etc."
            rows={3}
          />
        </div>
      </div>

      {/* Payment Summary */}
      {formData.serviceItems.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-lg font-semibold">Payment Information</h3>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="depositPaid">Deposit Paid</Label>
              <Input
                id="depositPaid"
                type="number"
                step="0.01"
                value={formData.depositPaid}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, depositPaid: e.target.value }))
                }
                placeholder="0"
              />
            </div>

            <div className="rounded-lg bg-muted p-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Total Price:</span>
                <span className="font-medium">
                  {new Intl.NumberFormat("id-ID", {
                    style: "currency",
                    currency: "IDR",
                    minimumFractionDigits: 0,
                  }).format(totalPrice)}
                </span>
              </div>
              {formData.depositPaid && parseFloat(formData.depositPaid) > 0 && (
                <>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Deposit Paid:</span>
                    <span className="font-medium">
                      {new Intl.NumberFormat("id-ID", {
                        style: "currency",
                        currency: "IDR",
                        minimumFractionDigits: 0,
                      }).format(parseFloat(formData.depositPaid))}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm border-t pt-2">
                    <span className="font-medium">Remaining:</span>
                    <span className="font-medium">
                      {new Intl.NumberFormat("id-ID", {
                        style: "currency",
                        currency: "IDR",
                        minimumFractionDigits: 0,
                      }).format(remainingBalance)}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Form Actions */}
      <div className="flex justify-end gap-4 pt-4 border-t">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={loading}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={loading}>
          {loading ? (
            <>
              <IconLoader2 className="mr-2 h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : appointment ? (
            "Update Appointment"
          ) : (
            "Create Appointment"
          )}
        </Button>
      </div>
    </form>
  )
}
