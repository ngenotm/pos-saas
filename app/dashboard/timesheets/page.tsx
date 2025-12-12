"use client"

import { useState, useEffect } from "react"
import { useSession } from "next-auth/react"
import { Plus, Calendar, Clock, DollarSign, CheckCircle, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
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
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

interface Timesheet {
  id: string
  date: string
  hours: number
  description?: string
  billable: boolean
  hourlyRate?: number
  status: string
  employee: {
    firstName: string
    lastName: string
  }
  project: {
    name: string
    code: string
  }
  task?: {
    title: string
  }
}

interface Project {
  id: string
  name: string
  code: string
}

interface Task {
  id: string
  title: string
  taskNumber: string
}

const STATUS_COLORS = {
  DRAFT: "bg-gray-100 text-gray-800",
  SUBMITTED: "bg-blue-100 text-blue-800",
  APPROVED: "bg-green-100 text-green-800",
  REJECTED: "bg-red-100 text-red-800",
}

export default function TimesheetsPage() {
  const { data: session } = useSession()
  const [timesheets, setTimesheets] = useState<Timesheet[]>([])
  const [projects, setProjects] = useState<Project[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [selectedProject, setSelectedProject] = useState<string>("")
  const [formData, setFormData] = useState({
    projectId: "",
    taskId: "",
    date: new Date().toISOString().split("T")[0],
    hours: "",
    description: "",
    billable: true,
    hourlyRate: "",
  })

  useEffect(() => {
    fetchTimesheets()
    fetchProjects()
  }, [])

  useEffect(() => {
    if (selectedProject) {
      fetchTasks(selectedProject)
    }
  }, [selectedProject])

  const fetchTimesheets = async () => {
    try {
      setLoading(true)
      const response = await fetch("/api/tenant/timesheets")
      
      if (!response.ok) throw new Error("Failed to fetch timesheets")
      
      const data = await response.json()
      setTimesheets(data.timesheets || [])
    } catch (error) {
      console.error("Error:", error)
    } finally {
      setLoading(false)
    }
  }

  const fetchProjects = async () => {
    try {
      const response = await fetch("/api/tenant/projects?status=IN_PROGRESS")
      if (response.ok) {
        const data = await response.json()
        setProjects(data.projects || [])
      }
    } catch (error) {
      console.error("Error fetching projects:", error)
    }
  }

  const fetchTasks = async (projectId: string) => {
    try {
      const response = await fetch(`/api/tenant/tasks?projectId=${projectId}`)
      if (response.ok) {
        const data = await response.json()
        setTasks(data.tasks || [])
      }
    } catch (error) {
      console.error("Error fetching tasks:", error)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    try {
      const payload = {
        ...formData,
        hours: parseFloat(formData.hours),
        hourlyRate: formData.hourlyRate ? parseFloat(formData.hourlyRate) : undefined,
        taskId: formData.taskId || undefined,
      }

      const response = await fetch("/api/tenant/timesheets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      if (!response.ok) throw new Error("Failed to create timesheet")

      setShowCreateDialog(false)
      setFormData({
        projectId: "",
        taskId: "",
        date: new Date().toISOString().split("T")[0],
        hours: "",
        description: "",
        billable: true,
        hourlyRate: "",
      })
      fetchTimesheets()
    } catch (error: any) {
      alert(error.message || "Failed to create timesheet")
    }
  }

  const handleApprove = async (id: string) => {
    try {
      const response = await fetch(`/api/tenant/timesheets/${id}/approve`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "approve" }),
      })

      if (!response.ok) throw new Error("Failed to approve timesheet")

      fetchTimesheets()
    } catch (error: any) {
      alert(error.message || "Failed to approve timesheet")
    }
  }

  const handleReject = async (id: string) => {
    try {
      const response = await fetch(`/api/tenant/timesheets/${id}/approve`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reject" }),
      })

      if (!response.ok) throw new Error("Failed to reject timesheet")

      fetchTimesheets()
    } catch (error: any) {
      alert(error.message || "Failed to reject timesheet")
    }
  }

  const formatCurrency = (amount?: number) => {
    if (!amount) return "-"
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(amount)
  }

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    })
  }

  const getTotalHours = () => {
    return timesheets.reduce((sum, t) => sum + t.hours, 0)
  }

  const getBillableHours = () => {
    return timesheets.filter((t) => t.billable).reduce((sum, t) => sum + t.hours, 0)
  }

  const getTotalRevenue = () => {
    return timesheets
      .filter((t) => t.billable)
      .reduce((sum, t) => sum + t.hours * (t.hourlyRate || 0), 0)
  }

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Timesheets</h1>
          {loading ? (
            <div className="h-4 w-64 bg-muted rounded animate-pulse mt-1" />
          ) : (
            <p className="text-muted-foreground">
              Track your time and submit for approval
            </p>
          )}
        </div>
        {loading ? (
          <div className="h-10 w-32 bg-muted rounded animate-pulse" />
        ) : (
          <Button onClick={() => setShowCreateDialog(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Log Time
          </Button>
        )}
      </div>

      {/* Stats Cards */}
      {loading ? (
        <div className="grid gap-4 md:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <div className="h-4 w-24 bg-muted rounded animate-pulse" />
                <div className="h-4 w-4 bg-muted rounded animate-pulse" />
              </CardHeader>
              <CardContent>
                <div className="h-8 w-16 bg-muted rounded animate-pulse mb-2" />
                <div className="h-3 w-20 bg-muted rounded animate-pulse" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Hours</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{getTotalHours()}h</div>
            <p className="text-xs text-muted-foreground">
              {timesheets.length} entries
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Billable Hours</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{getBillableHours()}h</div>
            <p className="text-xs text-muted-foreground">
              {formatCurrency(getTotalRevenue())} revenue
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Approved</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {timesheets.filter((t) => t.status === "APPROVED").length}
            </div>
            <p className="text-xs text-muted-foreground">Timesheets</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {timesheets.filter((t) => t.status === "SUBMITTED").length}
            </div>
            <p className="text-xs text-muted-foreground">Awaiting approval</p>
          </CardContent>
        </Card>
      </div>
      )}

      {/* Timesheets Table */}
      <Card>
        <CardHeader>
          <CardTitle>Time Entries</CardTitle>
          <CardDescription>View and manage your time entries</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-4">
              {/* Table Header Skeleton */}
              <div className="grid grid-cols-8 gap-4 pb-2 border-b">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                  <div key={i} className="h-4 bg-muted rounded animate-pulse" />
                ))}
              </div>
              {/* Table Rows Skeleton */}
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="grid grid-cols-8 gap-4 py-3">
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((j) => (
                    <div key={j} className="h-4 bg-muted rounded animate-pulse" />
                  ))}
                </div>
              ))}
            </div>
          ) : timesheets.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-muted-foreground mb-4">No time entries found</p>
              <Button onClick={() => setShowCreateDialog(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Log your first time entry
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Project</TableHead>
                  <TableHead>Task</TableHead>
                  <TableHead>Hours</TableHead>
                  <TableHead>Rate</TableHead>
                  <TableHead>Billable</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {timesheets.map((timesheet) => (
                  <TableRow key={timesheet.id}>
                    <TableCell>{formatDate(timesheet.date)}</TableCell>
                    <TableCell>
                      <div>
                        <div className="font-medium">{timesheet.project.name}</div>
                        <div className="text-sm text-muted-foreground">
                          {timesheet.project.code}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{timesheet.task?.title || "-"}</TableCell>
                    <TableCell>{timesheet.hours}h</TableCell>
                    <TableCell>{formatCurrency(timesheet.hourlyRate)}</TableCell>
                    <TableCell>
                      {timesheet.billable ? (
                        <Badge variant="outline" className="bg-green-50">
                          Yes
                        </Badge>
                      ) : (
                        <Badge variant="outline">No</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={
                          STATUS_COLORS[
                            timesheet.status as keyof typeof STATUS_COLORS
                          ]
                        }
                      >
                        {timesheet.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {timesheet.status === "SUBMITTED" && (
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleApprove(timesheet.id)}
                          >
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleReject(timesheet.id)}
                          >
                            Reject
                          </Button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Log Time Entry</DialogTitle>
            <DialogDescription>
              Record time spent on a project or task
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="projectId">Project *</Label>
              <Select
                value={formData.projectId}
                onValueChange={(value) => {
                  setFormData({ ...formData, projectId: value, taskId: "" })
                  setSelectedProject(value)
                }}
                required
              >
                <SelectTrigger id="projectId">
                  <SelectValue placeholder="Select project" />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((project) => (
                    <SelectItem key={project.id} value={project.id}>
                      {project.name} ({project.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {selectedProject && (
              <div className="space-y-2">
                <Label htmlFor="taskId">Task (Optional)</Label>
                <Select
                  value={formData.taskId}
                  onValueChange={(value) =>
                    setFormData({ ...formData, taskId: value })
                  }
                >
                  <SelectTrigger id="taskId">
                    <SelectValue placeholder="Select task" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">No specific task</SelectItem>
                    {tasks.map((task) => (
                      <SelectItem key={task.id} value={task.id}>
                        {task.title} ({task.taskNumber})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="date">Date *</Label>
                <Input
                  id="date"
                  type="date"
                  value={formData.date}
                  onChange={(e) =>
                    setFormData({ ...formData, date: e.target.value })
                  }
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="hours">Hours *</Label>
                <Input
                  id="hours"
                  type="number"
                  step="0.25"
                  min="0.25"
                  max="24"
                  placeholder="8.5"
                  value={formData.hours}
                  onChange={(e) =>
                    setFormData({ ...formData, hours: e.target.value })
                  }
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="What did you work on?"
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="hourlyRate">Hourly Rate (Optional)</Label>
              <Input
                id="hourlyRate"
                type="number"
                step="0.01"
                placeholder="75.00"
                value={formData.hourlyRate}
                onChange={(e) =>
                  setFormData({ ...formData, hourlyRate: e.target.value })
                }
              />
            </div>

            <div className="flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowCreateDialog(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Save Entry</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
