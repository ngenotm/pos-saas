"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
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
import { Checkbox } from "@/components/ui/checkbox"
import { toast } from "sonner"
import {
  IconPlus,
  IconEdit,
  IconTrash,
  IconDeviceDesktop,
  IconDeviceTablet,
  IconDeviceMobile,
  IconSearch,
  IconChevronRight,
  IconChevronLeft,
  IconChevronsRight,
  IconChevronsLeft,
} from "@tabler/icons-react"

interface Store {
  id: string
  name: string
}

interface Employee {
  id: string
  firstName: string
  lastName: string
  email?: string
  role: string
  isActive: boolean
}

interface PosDevice {
  id: string
  storeId: string
  deviceName: string
  deviceCode: string
  deviceType?: string
  macAddress?: string
  ipAddress?: string
  allowedUserIds: string[]
  allowPayment: boolean
  allowRefund: boolean
  allowDiscount: boolean
  allowVoid: boolean
  requirePin: boolean
  pin?: string
  isActive: boolean
  lastActiveAt?: string
  notes?: string
  createdAt: string
  store: {
    id: string
    name: string
  }
}

export default function PosDevicesPage() {
  const router = useRouter()
  const [devices, setDevices] = useState<PosDevice[]>([])
  const [stores, setStores] = useState<Store[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [loading, setLoading] = useState(true)
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [storeFilter, setStoreFilter] = useState("")

  // Dialog states
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [editingDevice, setEditingDevice] = useState<PosDevice | null>(null)
  const [deletingDevice, setDeleteingDevice] = useState<PosDevice | null>(null)

  // Form states
  const [formData, setFormData] = useState({
    storeId: "",
    deviceName: "",
    deviceCode: "",
    deviceType: "",
    macAddress: "",
    ipAddress: "",
    allowedUserIds: [] as string[],
    allowPayment: true,
    allowRefund: false,
    allowDiscount: true,
    allowVoid: false,
    requirePin: false,
    pin: "",
    notes: "",
  })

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

  // Fetch devices
  const fetchDevices = async () => {
    if (!tenantId) return

    setLoading(true)
    try {
      const params = new URLSearchParams({ tenantId })
      if (storeFilter) params.append("storeId", storeFilter)

      const response = await fetch(`/api/tenant/pos-devices?${params}`)
      const data = await response.json()

      if (response.ok) {
        setDevices(data.devices || [])
      } else {
        toast.error("Failed to load POS devices")
      }
    } catch (error) {
      console.error("Error loading devices:", error)
      toast.error("Error loading POS devices")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (tenantId) {
      fetchDevices()
    }
  }, [tenantId, storeFilter])

  const openCreateDialog = () => {
    setEditingDevice(null)
    setFormData({
      storeId: stores[0]?.id || "",
      deviceName: "",
      deviceCode: "",
      deviceType: "TABLET",
      macAddress: "",
      ipAddress: "",
      allowedUserIds: [],
      allowPayment: true,
      allowRefund: false,
      allowDiscount: true,
      allowVoid: false,
      requirePin: false,
      pin: "",
      notes: "",
    })
    setIsDialogOpen(true)
  }

  const openEditDialog = (device: PosDevice) => {
    setEditingDevice(device)
    setFormData({
      storeId: device.storeId,
      deviceName: device.deviceName,
      deviceCode: device.deviceCode,
      deviceType: device.deviceType || "",
      macAddress: device.macAddress || "",
      ipAddress: device.ipAddress || "",
      allowedUserIds: device.allowedUserIds || [],
      allowPayment: device.allowPayment,
      allowRefund: device.allowRefund,
      allowDiscount: device.allowDiscount,
      allowVoid: device.allowVoid,
      requirePin: device.requirePin,
      pin: device.pin || "",
      notes: device.notes || "",
    })
    setIsDialogOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.deviceName || !formData.deviceCode || !formData.storeId) {
      toast.error("Please fill in required fields")
      return
    }

    try {
      const url = editingDevice
        ? `/api/tenant/pos-devices/${editingDevice.id}?tenantId=${tenantId}`
        : `/api/tenant/pos-devices`

      const method = editingDevice ? "PATCH" : "POST"

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          ...formData,
        }),
      })

      const result = await response.json()

      if (response.ok) {
        toast.success(
          editingDevice
            ? "POS device updated successfully"
            : "POS device created successfully"
        )
        setIsDialogOpen(false)
        fetchDevices()
      } else {
        toast.error(result.error || "Failed to save POS device")
      }
    } catch (error) {
      console.error("Error saving device:", error)
      toast.error("Failed to save POS device")
    }
  }

  const handleDelete = async () => {
    if (!deletingDevice) return

    try {
      const response = await fetch(
        `/api/tenant/pos-devices/${deletingDevice.id}?tenantId=${tenantId}`,
        { method: "DELETE" }
      )

      if (response.ok) {
        toast.success("POS device deleted successfully")
        setIsDeleteDialogOpen(false)
        setDeleteingDevice(null)
        fetchDevices()
      } else {
        const result = await response.json()
        toast.error(result.error || "Failed to delete POS device")
      }
    } catch (error) {
      console.error("Error deleting device:", error)
      toast.error("Failed to delete POS device")
    }
  }

  const getDeviceIcon = (type?: string) => {
    switch (type?.toUpperCase()) {
      case "DESKTOP":
        return <IconDeviceDesktop className="h-4 w-4" />
      case "TABLET":
        return <IconDeviceTablet className="h-4 w-4" />
      case "MOBILE":
        return <IconDeviceMobile className="h-4 w-4" />
      default:
        return <IconDeviceDesktop className="h-4 w-4" />
    }
  }

  const filteredDevices = devices.filter((device) => {
    const matchesSearch =
      device.deviceName.toLowerCase().includes(search.toLowerCase()) ||
      device.deviceCode.toLowerCase().includes(search.toLowerCase())
    return matchesSearch
  })

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">POS Devices</h2>
          <p className="text-muted-foreground">
            Manage POS terminals and their permissions
          </p>
        </div>
        <Button disabled={!tenantId} onClick={openCreateDialog}>
          <IconPlus className="mr-2 h-4 w-4" />
          Add Device
        </Button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 max-w-sm">
          <IconSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search devices..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={storeFilter} onValueChange={setStoreFilter}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="All Stores" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value=" ">All Stores</SelectItem>
            {stores.map((store) => (
              <SelectItem key={store.id} value={store.id}>
                {store.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Devices Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Device</TableHead>
              <TableHead>Store</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Permissions</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Last Active</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center">
                  Loading...
                </TableCell>
              </TableRow>
            ) : filteredDevices.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center">
                  No POS devices found
                </TableCell>
              </TableRow>
            ) : (
              filteredDevices.map((device) => (
                <TableRow key={device.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {getDeviceIcon(device.deviceType)}
                      <div>
                        <div className="font-medium">{device.deviceName}</div>
                        <div className="text-xs text-muted-foreground">
                          {device.deviceCode}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>{device.store.name}</TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {device.deviceType || "Unknown"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {device.allowPayment && (
                        <Badge variant="secondary" className="text-xs">
                          Payment
                        </Badge>
                      )}
                      {device.allowRefund && (
                        <Badge variant="secondary" className="text-xs">
                          Refund
                        </Badge>
                      )}
                      {device.allowDiscount && (
                        <Badge variant="secondary" className="text-xs">
                          Discount
                        </Badge>
                      )}
                      {device.allowVoid && (
                        <Badge variant="secondary" className="text-xs">
                          Void
                        </Badge>
                      )}
                      {device.allowedUserIds && device.allowedUserIds.length > 0 && (
                        <Badge variant="outline" className="text-xs border-blue-500 text-blue-600">
                          🔒 {device.allowedUserIds.length} Employees
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    {device.isActive ? (
                      <Badge variant="default">Active</Badge>
                    ) : (
                      <Badge variant="secondary">Inactive</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {device.lastActiveAt
                      ? new Date(device.lastActiveAt).toLocaleDateString()
                      : "Never"}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEditDialog(device)}
                      >
                        <IconEdit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setDeleteingDevice(device)
                          setIsDeleteDialogOpen(true)
                        }}
                      >
                        <IconTrash className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Create/Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingDevice ? "Edit POS Device" : "Add POS Device"}
            </DialogTitle>
            <DialogDescription>
              Configure device settings and permissions
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Basic Info */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="deviceName">
                  Device Name <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="deviceName"
                  value={formData.deviceName}
                  onChange={(e) =>
                    setFormData({ ...formData, deviceName: e.target.value })
                  }
                  placeholder="Counter 1"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="deviceCode">
                  Device Code <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="deviceCode"
                  value={formData.deviceCode}
                  onChange={(e) =>
                    setFormData({ ...formData, deviceCode: e.target.value })
                  }
                  placeholder="POS-001"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="storeId">
                  Store <span className="text-red-500">*</span>
                </Label>
                <Select
                  value={formData.storeId}
                  onValueChange={(value) =>
                    setFormData({ ...formData, storeId: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select store" />
                  </SelectTrigger>
                  <SelectContent>
                    {stores.map((store) => (
                      <SelectItem key={store.id} value={store.id}>
                        {store.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="deviceType">Device Type</Label>
                <Select
                  value={formData.deviceType}
                  onValueChange={(value) =>
                    setFormData({ ...formData, deviceType: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TABLET">Tablet</SelectItem>
                    <SelectItem value="DESKTOP">Desktop</SelectItem>
                    <SelectItem value="MOBILE">Mobile</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Network Info */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="macAddress">MAC Address</Label>
                <Input
                  id="macAddress"
                  value={formData.macAddress}
                  onChange={(e) =>
                    setFormData({ ...formData, macAddress: e.target.value })
                  }
                  placeholder="00:00:00:00:00:00"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ipAddress">IP Address</Label>
                <Input
                  id="ipAddress"
                  value={formData.ipAddress}
                  onChange={(e) =>
                    setFormData({ ...formData, ipAddress: e.target.value })
                  }
                  placeholder="192.168.1.100"
                />
              </div>
            </div>

            {/* Allowed Employees */}
            <div className="space-y-3 p-4 border rounded-lg">
              <div className="space-y-2">
                <Label>Allowed Employees</Label>
                <p className="text-xs text-muted-foreground">
                  Select employees who can use this device. Leave empty to allow all employees.
                </p>
              </div>
              
              <div className="grid grid-cols-[1fr_auto_1fr] gap-3">
                {/* Available Employees (Left) */}
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Available ({employees.filter(e => !formData.allowedUserIds.includes(e.id) && e.isActive).length})</Label>
                  <div className="border rounded-lg h-[250px] overflow-y-auto">
                    {employees.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-8">
                        No employees found
                      </p>
                    ) : (
                      <div className="divide-y">
                        {employees
                          .filter((employee) => !formData.allowedUserIds.includes(employee.id))
                          .map((employee) => (
                            <div
                              key={employee.id}
                              onClick={() => {
                                if (employee.isActive) {
                                  setFormData({
                                    ...formData,
                                    allowedUserIds: [...formData.allowedUserIds, employee.id],
                                  })
                                }
                              }}
                              className={`p-3 hover:bg-accent cursor-pointer transition-colors ${
                                !employee.isActive ? "opacity-50 cursor-not-allowed" : ""
                              }`}
                            >
                              <div className="flex items-start justify-between">
                                <div className="flex-1 min-w-0">
                                  <p className={`text-sm font-medium truncate ${
                                    !employee.isActive ? "line-through" : ""
                                  }`}>
                                    {employee.firstName} {employee.lastName}
                                  </p>
                                  <p className="text-xs text-muted-foreground truncate">
                                    {employee.role}
                                  </p>
                                  {employee.email && (
                                    <p className="text-xs text-muted-foreground truncate">
                                      {employee.email}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Transfer Buttons (Center) */}
                <div className="flex flex-col items-center justify-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => {
                      const activeEmployees = employees.filter(e => e.isActive).map(e => e.id)
                      setFormData({
                        ...formData,
                        allowedUserIds: activeEmployees,
                      })
                    }}
                    title="Add all active employees"
                  >
                    <IconChevronsRight className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => {
                      setFormData({
                        ...formData,
                        allowedUserIds: [],
                      })
                    }}
                    title="Remove all employees"
                  >
                    <IconChevronsLeft className="h-4 w-4" />
                  </Button>
                </div>

                {/* Selected Employees (Right) */}
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Selected ({formData.allowedUserIds.length})</Label>
                  <div className="border rounded-lg h-[250px] overflow-y-auto bg-muted/20">
                    {formData.allowedUserIds.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-8">
                        No employees selected<br/>
                        <span className="text-xs">(All employees allowed)</span>
                      </p>
                    ) : (
                      <div className="divide-y">
                        {formData.allowedUserIds.map((userId) => {
                          const employee = employees.find((e) => e.id === userId)
                          if (!employee) return null
                          return (
                            <div
                              key={employee.id}
                              onClick={() => {
                                setFormData({
                                  ...formData,
                                  allowedUserIds: formData.allowedUserIds.filter(
                                    (id) => id !== employee.id
                                  ),
                                })
                              }}
                              className="p-3 hover:bg-destructive/10 cursor-pointer transition-colors"
                            >
                              <div className="flex items-start justify-between">
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium truncate">
                                    {employee.firstName} {employee.lastName}
                                  </p>
                                  <p className="text-xs text-muted-foreground truncate">
                                    {employee.role}
                                  </p>
                                  {employee.email && (
                                    <p className="text-xs text-muted-foreground truncate">
                                      {employee.email}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              
              {formData.allowedUserIds.length > 0 && (
                <p className="text-xs text-center text-muted-foreground pt-2 border-t">
                  ✓ {formData.allowedUserIds.length} employee(s) can access this device
                </p>
              )}
            </div>

            {/* Permissions */}
            <div className="space-y-3 p-4 border rounded-lg">
              <Label>Permissions</Label>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="allowPayment"
                    checked={formData.allowPayment}
                    onCheckedChange={(checked) =>
                      setFormData({
                        ...formData,
                        allowPayment: checked as boolean,
                      })
                    }
                  />
                  <label htmlFor="allowPayment" className="text-sm">
                    Allow Payment
                  </label>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="allowRefund"
                    checked={formData.allowRefund}
                    onCheckedChange={(checked) =>
                      setFormData({
                        ...formData,
                        allowRefund: checked as boolean,
                      })
                    }
                  />
                  <label htmlFor="allowRefund" className="text-sm">
                    Allow Refund
                  </label>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="allowDiscount"
                    checked={formData.allowDiscount}
                    onCheckedChange={(checked) =>
                      setFormData({
                        ...formData,
                        allowDiscount: checked as boolean,
                      })
                    }
                  />
                  <label htmlFor="allowDiscount" className="text-sm">
                    Allow Discount
                  </label>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="allowVoid"
                    checked={formData.allowVoid}
                    onCheckedChange={(checked) =>
                      setFormData({
                        ...formData,
                        allowVoid: checked as boolean,
                      })
                    }
                  />
                  <label htmlFor="allowVoid" className="text-sm">
                    Allow Void
                  </label>
                </div>
              </div>
            </div>

            {/* Security */}
            <div className="space-y-3 p-4 border rounded-lg">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="requirePin"
                  checked={formData.requirePin}
                  onCheckedChange={(checked) =>
                    setFormData({
                      ...formData,
                      requirePin: checked as boolean,
                    })
                  }
                />
                <Label htmlFor="requirePin">Require PIN</Label>
              </div>
              {formData.requirePin && (
                <div className="space-y-2">
                  <Label htmlFor="pin">PIN Code</Label>
                  <Input
                    id="pin"
                    type="password"
                    value={formData.pin}
                    onChange={(e) =>
                      setFormData({ ...formData, pin: e.target.value })
                    }
                    placeholder="Enter PIN"
                    maxLength={6}
                  />
                </div>
              )}
            </div>

            {/* Notes */}
            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Input
                id="notes"
                value={formData.notes}
                onChange={(e) =>
                  setFormData({ ...formData, notes: e.target.value })
                }
                placeholder="Additional notes..."
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit">
                {editingDevice ? "Update Device" : "Create Device"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete POS Device</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{deletingDevice?.deviceName}"?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setIsDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
