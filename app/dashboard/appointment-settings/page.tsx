"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { toast } from "sonner"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"
import { useSelectedStore } from "@/hooks/use-selected-store"

interface AppointmentSettings {
  id: string
  allowOnlineBooking: boolean
  advanceBookingDays: number
  minAdvanceBookingHours: number
  maxDailyAppointments: number | null
  slotInterval: number
  startTime: string
  endTime: string
  workingDays: string
  allowDoubleBooking: boolean
  autoConfirm: boolean
  sendReminderEmail: boolean
  sendReminderSMS: boolean
  reminderHoursBefore: number
  allowCancellation: boolean
  cancellationHoursBefore: number
  chargeNoShowFee: boolean
  noShowFeePercentage: number
}

const DAYS_OF_WEEK = [
  { value: "0", label: "Sunday" },
  { value: "1", label: "Monday" },
  { value: "2", label: "Tuesday" },
  { value: "3", label: "Wednesday" },
  { value: "4", label: "Thursday" },
  { value: "5", label: "Friday" },
  { value: "6", label: "Saturday" },
]

export default function AppointmentSettingsPage() {
  const selectedStoreId = useSelectedStore()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [settings, setSettings] = useState<AppointmentSettings | null>(null)
  const [selectedDays, setSelectedDays] = useState<string[]>([])

  useEffect(() => {
    const fetchSettings = async () => {
      if (!selectedStoreId) return

      try {
        setLoading(true)
        const response = await fetch(`/api/tenant/appointment-settings?storeId=${selectedStoreId}`)
        const data = await response.json()

        if (response.ok && data.settings) {
          setSettings(data.settings)
          setSelectedDays(data.settings.workingDays.split(","))
        } else if (response.status === 404) {
          // No settings yet, use defaults
          setSettings({
            id: "",
            allowOnlineBooking: true,
            advanceBookingDays: 30,
            minAdvanceBookingHours: 2,
            maxDailyAppointments: null,
            slotInterval: 30,
            startTime: "09:00",
            endTime: "17:00",
            workingDays: "1,2,3,4,5",
            allowDoubleBooking: false,
            autoConfirm: false,
            sendReminderEmail: true,
            sendReminderSMS: false,
            reminderHoursBefore: 24,
            allowCancellation: true,
            cancellationHoursBefore: 24,
            chargeNoShowFee: false,
            noShowFeePercentage: 0,
          })
          setSelectedDays(["1", "2", "3", "4", "5"])
        } else {
          toast.error(data.error || "Failed to fetch settings")
        }
      } catch (error) {
        console.error("Error fetching settings:", error)
        toast.error("Failed to fetch settings")
      } finally {
        setLoading(false)
      }
    }

    fetchSettings()
  }, [selectedStoreId])

  const handleDayToggle = (day: string) => {
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    )
  }

  const handleSave = async () => {
    if (!selectedStoreId || !settings) {
      toast.error("Invalid settings")
      return
    }

    if (selectedDays.length === 0) {
      toast.error("Please select at least one working day")
      return
    }

    setSaving(true)

    try {
      const method = settings.id ? "PATCH" : "POST"
      const response = await fetch("/api/tenant/appointment-settings", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...settings,
          storeId: selectedStoreId,
          workingDays: selectedDays.sort().join(","),
          maxDailyAppointments: settings.maxDailyAppointments || null,
        }),
      })

      const data = await response.json()

      if (response.ok) {
        toast.success("Settings saved successfully")
        setSettings(data.settings)
      } else {
        toast.error(data.error || "Failed to save settings")
      }
    } catch (error) {
      console.error("Error saving settings:", error)
      toast.error("Failed to save settings")
    } finally {
      setSaving(false)
    }
  }

  if (!selectedStoreId) {
    return (
      <ModuleGuard moduleId="appointments">
        <div className="flex items-center justify-center h-96">
          <p className="text-muted-foreground">Please select a store to manage settings</p>
        </div>
      </ModuleGuard>
    )
  }

  if (loading) {
    return (
      <ModuleGuard moduleId="appointments">
        <div className="flex items-center justify-center h-96">
          <p className="text-muted-foreground">Loading settings...</p>
        </div>
      </ModuleGuard>
    )
  }

  if (!settings) {
    return null
  }

  return (
    <ModuleGuard moduleId="appointments">
      <PermissionGuard moduleId="appointments" action="update">
        <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Appointment Settings</h1>
            <p className="text-muted-foreground">Configure appointment booking rules and preferences</p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Booking Rules</CardTitle>
              <CardDescription>Control how customers can book appointments</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Allow Online Booking</Label>
                  <p className="text-sm text-muted-foreground">Let customers book appointments online</p>
                </div>
                <Switch
                  checked={settings.allowOnlineBooking}
                  onCheckedChange={(checked) =>
                    setSettings({ ...settings, allowOnlineBooking: checked })
                  }
                />
              </div>

              <Separator />

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="advanceBookingDays">Advance Booking (days)</Label>
                  <Input
                    id="advanceBookingDays"
                    type="number"
                    min="1"
                    value={settings.advanceBookingDays}
                    onChange={(e) =>
                      setSettings({ ...settings, advanceBookingDays: parseInt(e.target.value) || 30 })
                    }
                  />
                  <p className="text-xs text-muted-foreground mt-1">How far in advance customers can book</p>
                </div>

                <div>
                  <Label htmlFor="minAdvanceBookingHours">Min. Advance Booking (hours)</Label>
                  <Input
                    id="minAdvanceBookingHours"
                    type="number"
                    min="0"
                    value={settings.minAdvanceBookingHours}
                    onChange={(e) =>
                      setSettings({ ...settings, minAdvanceBookingHours: parseInt(e.target.value) || 0 })
                    }
                  />
                  <p className="text-xs text-muted-foreground mt-1">Minimum hours before appointment</p>
                </div>
              </div>

              <div>
                <Label htmlFor="maxDailyAppointments">Max Daily Appointments (optional)</Label>
                <Input
                  id="maxDailyAppointments"
                  type="number"
                  min="1"
                  value={settings.maxDailyAppointments || ""}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      maxDailyAppointments: e.target.value ? parseInt(e.target.value) : null,
                    })
                  }
                  placeholder="No limit"
                />
                <p className="text-xs text-muted-foreground mt-1">Leave empty for unlimited</p>
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Allow Double Booking</Label>
                  <p className="text-sm text-muted-foreground">Allow same resource multiple appointments</p>
                </div>
                <Switch
                  checked={settings.allowDoubleBooking}
                  onCheckedChange={(checked) =>
                    setSettings({ ...settings, allowDoubleBooking: checked })
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Auto-Confirm Bookings</Label>
                  <p className="text-sm text-muted-foreground">Automatically confirm without staff approval</p>
                </div>
                <Switch
                  checked={settings.autoConfirm}
                  onCheckedChange={(checked) => setSettings({ ...settings, autoConfirm: checked })}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Schedule Configuration</CardTitle>
              <CardDescription>Set up working hours and time slots</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <Label htmlFor="slotInterval">Time Slot Interval (minutes)</Label>
                <Input
                  id="slotInterval"
                  type="number"
                  min="5"
                  step="5"
                  value={settings.slotInterval}
                  onChange={(e) => setSettings({ ...settings, slotInterval: parseInt(e.target.value) || 30 })}
                />
                <p className="text-xs text-muted-foreground mt-1">Duration of each time slot</p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="startTime">Start Time</Label>
                  <Input
                    id="startTime"
                    type="time"
                    value={settings.startTime}
                    onChange={(e) => setSettings({ ...settings, startTime: e.target.value })}
                  />
                </div>

                <div>
                  <Label htmlFor="endTime">End Time</Label>
                  <Input
                    id="endTime"
                    type="time"
                    value={settings.endTime}
                    onChange={(e) => setSettings({ ...settings, endTime: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <Label>Working Days</Label>
                <div className="grid grid-cols-7 gap-2 mt-2">
                  {DAYS_OF_WEEK.map((day) => (
                    <Button
                      key={day.value}
                      type="button"
                      variant={selectedDays.includes(day.value) ? "default" : "outline"}
                      className="text-xs"
                      onClick={() => handleDayToggle(day.value)}
                    >
                      {day.label.substring(0, 3)}
                    </Button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Reminders</CardTitle>
              <CardDescription>Configure appointment reminders</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Send Email Reminders</Label>
                  <p className="text-sm text-muted-foreground">Email customers before appointments</p>
                </div>
                <Switch
                  checked={settings.sendReminderEmail}
                  onCheckedChange={(checked) =>
                    setSettings({ ...settings, sendReminderEmail: checked })
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Send SMS Reminders</Label>
                  <p className="text-sm text-muted-foreground">Send SMS to customers before appointments</p>
                </div>
                <Switch
                  checked={settings.sendReminderSMS}
                  onCheckedChange={(checked) => setSettings({ ...settings, sendReminderSMS: checked })}
                />
              </div>

              <div>
                <Label htmlFor="reminderHoursBefore">Send Reminder (hours before)</Label>
                <Input
                  id="reminderHoursBefore"
                  type="number"
                  min="1"
                  value={settings.reminderHoursBefore}
                  onChange={(e) =>
                    setSettings({ ...settings, reminderHoursBefore: parseInt(e.target.value) || 24 })
                  }
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Cancellation Policy</CardTitle>
              <CardDescription>Set rules for appointment cancellations</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Allow Cancellation</Label>
                  <p className="text-sm text-muted-foreground">Let customers cancel appointments</p>
                </div>
                <Switch
                  checked={settings.allowCancellation}
                  onCheckedChange={(checked) => setSettings({ ...settings, allowCancellation: checked })}
                />
              </div>

              {settings.allowCancellation && (
                <div>
                  <Label htmlFor="cancellationHoursBefore">Cancellation Deadline (hours before)</Label>
                  <Input
                    id="cancellationHoursBefore"
                    type="number"
                    min="0"
                    value={settings.cancellationHoursBefore}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        cancellationHoursBefore: parseInt(e.target.value) || 0,
                      })
                    }
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Minimum hours before appointment to cancel
                  </p>
                </div>
              )}

              <Separator />

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Charge No-Show Fee</Label>
                  <p className="text-sm text-muted-foreground">Charge fee when customers don't show up</p>
                </div>
                <Switch
                  checked={settings.chargeNoShowFee}
                  onCheckedChange={(checked) => setSettings({ ...settings, chargeNoShowFee: checked })}
                />
              </div>

              {settings.chargeNoShowFee && (
                <div>
                  <Label htmlFor="noShowFeePercentage">No-Show Fee (%)</Label>
                  <Input
                    id="noShowFeePercentage"
                    type="number"
                    min="0"
                    max="100"
                    value={settings.noShowFeePercentage}
                    onChange={(e) =>
                      setSettings({ ...settings, noShowFeePercentage: parseFloat(e.target.value) || 0 })
                    }
                  />
                  <p className="text-xs text-muted-foreground mt-1">Percentage of appointment price</p>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="flex gap-2">
            <Button onClick={handleSave} disabled={saving}>
              {saving ? "Saving..." : "Save Settings"}
            </Button>
          </div>
        </div>
      </PermissionGuard>
    </ModuleGuard>
  )
}
