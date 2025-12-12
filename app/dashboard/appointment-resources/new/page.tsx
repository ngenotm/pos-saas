"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { toast } from "sonner"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"
import { useSelectedStore } from "@/hooks/use-selected-store"

interface Employee {
  id: string
  firstName: string
  lastName: string
}

export default function NewAppointmentResourcePage() {
  const router = useRouter()
  const selectedStoreId = useSelectedStore()
  const [loading, setLoading] = useState(false)
  const [employees, setEmployees] = useState<Employee[]>([])
  const [formData, setFormData] = useState({
    type: "STAFF",
    name: "",
    description: "",
    employeeId: "",
    defaultStartTime: "09:00",
    defaultEndTime: "17:00",
    isActive: true,
  })

  useEffect(() => {
    const fetchEmployees = async () => {
      if (!selectedStoreId) return

      try {
        const response = await fetch(`/api/tenant/employees?storeId=${selectedStoreId}`)
        const data = await response.json()

        if (response.ok) {
          setEmployees(data.employees || [])
        }
      } catch (error) {
        console.error("Error fetching employees:", error)
      }
    }

    fetchEmployees()
  }, [selectedStoreId])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!selectedStoreId) {
      toast.error("Please select a store")
      return
    }

    if (!formData.name || !formData.type) {
      toast.error("Please fill in all required fields")
      return
    }

    setLoading(true)

    try {
      const response = await fetch("/api/tenant/appointment-resources", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          storeId: selectedStoreId,
          employeeId: formData.employeeId || null,
        }),
      })

      const data = await response.json()

      if (response.ok) {
        toast.success("Resource created successfully")
        router.push("/dashboard/appointment-resources")
      } else {
        toast.error(data.error || "Failed to create resource")
      }
    } catch (error) {
      console.error("Error creating resource:", error)
      toast.error("Failed to create resource")
    } finally {
      setLoading(false)
    }
  }

  if (!selectedStoreId) {
    return (
      <ModuleGuard moduleId="appointments">
        <div className="flex items-center justify-center h-96">
          <p className="text-muted-foreground">Please select a store</p>
        </div>
      </ModuleGuard>
    )
  }

  return (
    <ModuleGuard moduleId="appointments">
      <PermissionGuard moduleId="appointments" action="create">
        <div className="space-y-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">New Resource</h1>
            <p className="text-muted-foreground">Create a new appointment resource</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Basic Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="type">Resource Type *</Label>
                  <Select
                    value={formData.type}
                    onValueChange={(value) => setFormData({ ...formData, type: value })}
                  >
                    <SelectTrigger id="type">
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="STAFF">Staff</SelectItem>
                      <SelectItem value="ROOM">Room</SelectItem>
                      <SelectItem value="EQUIPMENT">Equipment</SelectItem>
                      <SelectItem value="VEHICLE">Vehicle</SelectItem>
                      <SelectItem value="OTHER">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="name">Resource Name *</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g., Dr. John Smith, Treatment Room 1"
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Describe the resource..."
                    rows={3}
                  />
                </div>

                {formData.type === "STAFF" && (
                  <div>
                    <Label htmlFor="employeeId">Link to Employee</Label>
                    <Select
                      value={formData.employeeId || undefined}
                      onValueChange={(value) => setFormData({ ...formData, employeeId: value })}
                    >
                      <SelectTrigger id="employeeId">
                        <SelectValue placeholder="Select employee (optional)" />
                      </SelectTrigger>
                      <SelectContent>
                        {employees.map((emp) => (
                          <SelectItem key={emp.id} value={emp.id}>
                            {emp.firstName} {emp.lastName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground mt-1">
                      Link this resource to an existing employee (leave blank for none)
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Availability Hours</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <Label htmlFor="defaultStartTime">Default Start Time</Label>
                    <Input
                      id="defaultStartTime"
                      type="time"
                      value={formData.defaultStartTime}
                      onChange={(e) => setFormData({ ...formData, defaultStartTime: e.target.value })}
                    />
                  </div>

                  <div>
                    <Label htmlFor="defaultEndTime">Default End Time</Label>
                    <Input
                      id="defaultEndTime"
                      type="time"
                      value={formData.defaultEndTime}
                      onChange={(e) => setFormData({ ...formData, defaultEndTime: e.target.value })}
                    />
                  </div>
                </div>
                <p className="text-sm text-muted-foreground">
                  Default working hours for this resource
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Settings</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="isActive">Active</Label>
                    <p className="text-sm text-muted-foreground">Resource is available for scheduling</p>
                  </div>
                  <Switch
                    id="isActive"
                    checked={formData.isActive}
                    onCheckedChange={(checked) => setFormData({ ...formData, isActive: checked })}
                  />
                </div>
              </CardContent>
            </Card>

            <div className="flex gap-2">
              <Button type="submit" disabled={loading}>
                {loading ? "Creating..." : "Create Resource"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push("/dashboard/appointment-resources")}
                disabled={loading}
              >
                Cancel
              </Button>
            </div>
          </form>
        </div>
      </PermissionGuard>
    </ModuleGuard>
  )
}
