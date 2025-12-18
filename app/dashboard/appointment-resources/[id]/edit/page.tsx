"use client"

import { useState, useEffect } from "react"
import { useRouter, useParams } from "next/navigation"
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

export default function EditAppointmentResourcePage() {
  const router = useRouter()
  const params = useParams()
  const resourceId = params.id as string
  const selectedStoreId = useSelectedStore()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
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
    const fetchData = async () => {
      try {
        // Fetch resource
        const resourceResponse = await fetch(`/api/tenant/appointment-resources/${resourceId}`)
        const resourceData = await resourceResponse.json()

        if (resourceResponse.ok && resourceData.resource) {
          const resource = resourceData.resource
          setFormData({
            type: resource.type,
            name: resource.name,
            description: resource.description || "",
            employeeId: resource.employeeId || "",
            defaultStartTime: resource.defaultStartTime || "09:00",
            defaultEndTime: resource.defaultEndTime || "17:00",
            isActive: resource.isActive,
          })
        } else {
          toast.error("Resource not found")
          router.push("/dashboard/appointment-resources")
        }

        // Fetch employees
        if (selectedStoreId) {
          const empResponse = await fetch(`/api/tenant/employees?storeId=${selectedStoreId}`)
          const empData = await empResponse.json()
          if (empResponse.ok) {
            setEmployees(empData.employees || [])
          }
        }
      } catch (error) {
        console.error("Error fetching data:", error)
        toast.error("Failed to load resource")
      } finally {
        setLoading(false)
      }
    }

    if (resourceId) {
      fetchData()
    }
  }, [resourceId, selectedStoreId, router])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.name || !formData.type) {
      toast.error("Please fill in all required fields")
      return
    }

    setSaving(true)

    try {
      const response = await fetch(`/api/tenant/appointment-resources/${resourceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          employeeId: formData.employeeId || null,
        }),
      })

      const data = await response.json()

      if (response.ok) {
        toast.success("Resource updated successfully")
        router.push("/dashboard/appointment-resources")
      } else {
        toast.error(data.error || "Failed to update resource")
      }
    } catch (error) {
      console.error("Error updating resource:", error)
      toast.error("Failed to update resource")
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <ModuleGuard moduleId="appointments">
        <div className="flex items-center justify-center h-96">
          <p className="text-muted-foreground">Loading resource...</p>
        </div>
      </ModuleGuard>
    )
  }

  return (
    <ModuleGuard moduleId="appointments">
      <PermissionGuard moduleId="appointments" action="update">
        <div className="space-y-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Edit Resource</h1>
            <p className="text-muted-foreground">Update appointment resource details</p>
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
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save Changes"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push("/dashboard/appointment-resources")}
                disabled={saving}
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
