"use client"

import { useState, useEffect } from "react"
import { useRouter, useParams } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { toast } from "sonner"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"

export default function EditAppointmentServicePage() {
  const router = useRouter()
  const params = useParams()
  const serviceId = params.id as string
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    category: "",
    duration: 30,
    bufferTime: 0,
    price: 0,
    deposit: 0,
    maxCapacity: 1,
    advanceBookingDays: 30,
    allowBooking: true,
    isActive: true,
  })

  useEffect(() => {
    const fetchService = async () => {
      try {
        const response = await fetch(`/api/tenant/appointment-services/${serviceId}`)
        const data = await response.json()

        if (response.ok && data.service) {
          const service = data.service
          setFormData({
            name: service.name,
            description: service.description || "",
            category: service.category || "",
            duration: service.duration,
            bufferTime: service.bufferTime || 0,
            price: Number(service.price),
            deposit: service.deposit ? Number(service.deposit) : 0,
            maxCapacity: service.maxCapacity,
            advanceBookingDays: service.advanceBookingDays || 30,
            allowBooking: service.allowBooking,
            isActive: service.isActive,
          })
        } else {
          toast.error("Service not found")
          router.push("/dashboard/appointment-services")
        }
      } catch (error) {
        console.error("Error fetching service:", error)
        toast.error("Failed to load service")
      } finally {
        setLoading(false)
      }
    }

    if (serviceId) {
      fetchService()
    }
  }, [serviceId, router])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.name || formData.price <= 0 || formData.duration <= 0) {
      toast.error("Please fill in all required fields")
      return
    }

    setSaving(true)

    try {
      const response = await fetch(`/api/tenant/appointment-services/${serviceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          price: Number(formData.price),
          deposit: formData.deposit > 0 ? Number(formData.deposit) : null,
          duration: Number(formData.duration),
          bufferTime: Number(formData.bufferTime),
          maxCapacity: Number(formData.maxCapacity),
          advanceBookingDays: formData.advanceBookingDays > 0 ? Number(formData.advanceBookingDays) : null,
        }),
      })

      const data = await response.json()

      if (response.ok) {
        toast.success("Service updated successfully")
        router.push("/dashboard/appointment-services")
      } else {
        toast.error(data.error || "Failed to update service")
      }
    } catch (error) {
      console.error("Error updating service:", error)
      toast.error("Failed to update service")
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <ModuleGuard moduleId="appointments">
        <div className="flex items-center justify-center h-96">
          <p className="text-muted-foreground">Loading service...</p>
        </div>
      </ModuleGuard>
    )
  }

  return (
    <ModuleGuard moduleId="appointments">
      <PermissionGuard moduleId="appointments" action="update">
        <div className="space-y-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Edit Service</h1>
            <p className="text-muted-foreground">Update appointment service details</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Basic Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="name">Service Name *</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g., Men's Haircut, 60-min Massage"
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Describe the service..."
                    rows={3}
                  />
                </div>

                <div>
                  <Label htmlFor="category">Category</Label>
                  <Input
                    id="category"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    placeholder="e.g., Haircut, Spa, Medical"
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Scheduling</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <Label htmlFor="duration">Duration (minutes) *</Label>
                    <Input
                      id="duration"
                      type="number"
                      min="1"
                      value={formData.duration}
                      onChange={(e) => setFormData({ ...formData, duration: parseInt(e.target.value) || 30 })}
                      required
                    />
                  </div>

                  <div>
                    <Label htmlFor="bufferTime">Buffer Time (minutes)</Label>
                    <Input
                      id="bufferTime"
                      type="number"
                      min="0"
                      value={formData.bufferTime}
                      onChange={(e) => setFormData({ ...formData, bufferTime: parseInt(e.target.value) || 0 })}
                    />
                    <p className="text-xs text-muted-foreground mt-1">Cleanup/prep time after service</p>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <Label htmlFor="maxCapacity">Max Capacity</Label>
                    <Input
                      id="maxCapacity"
                      type="number"
                      min="1"
                      value={formData.maxCapacity}
                      onChange={(e) => setFormData({ ...formData, maxCapacity: parseInt(e.target.value) || 1 })}
                    />
                    <p className="text-xs text-muted-foreground mt-1">Customers per time slot</p>
                  </div>

                  <div>
                    <Label htmlFor="advanceBookingDays">Advance Booking (days)</Label>
                    <Input
                      id="advanceBookingDays"
                      type="number"
                      min="0"
                      value={formData.advanceBookingDays}
                      onChange={(e) => setFormData({ ...formData, advanceBookingDays: parseInt(e.target.value) || 0 })}
                    />
                    <p className="text-xs text-muted-foreground mt-1">How far in advance (0 = unlimited)</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Pricing</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <Label htmlFor="price">Price (IDR) *</Label>
                    <Input
                      id="price"
                      type="number"
                      min="0"
                      step="1000"
                      value={formData.price}
                      onChange={(e) => setFormData({ ...formData, price: parseFloat(e.target.value) || 0 })}
                      required
                    />
                  </div>

                  <div>
                    <Label htmlFor="deposit">Deposit Required (IDR)</Label>
                    <Input
                      id="deposit"
                      type="number"
                      min="0"
                      step="1000"
                      value={formData.deposit}
                      onChange={(e) => setFormData({ ...formData, deposit: parseFloat(e.target.value) || 0 })}
                    />
                    <p className="text-xs text-muted-foreground mt-1">Leave 0 for no deposit</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Settings</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="allowBooking">Allow Online Booking</Label>
                    <p className="text-sm text-muted-foreground">Customers can book this service online</p>
                  </div>
                  <Switch
                    id="allowBooking"
                    checked={formData.allowBooking}
                    onCheckedChange={(checked) => setFormData({ ...formData, allowBooking: checked })}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="isActive">Active</Label>
                    <p className="text-sm text-muted-foreground">Service is available for booking</p>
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
                onClick={() => router.push("/dashboard/appointment-services")}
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
