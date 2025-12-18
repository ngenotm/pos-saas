"use client"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import {
  ArrowLeft,
  Calendar,
  Clock,
  DollarSign,
  Edit,
  Plus,
  Users,
  FileText,
  CheckCircle,
  Circle,
  AlertCircle,
  Loader2,
  ChevronDown,
} from "lucide-react"
import { Button } from "@/components/ui/button"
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
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { toast } from "sonner"
import {
  getAvailableStatusTransitions,
  getStatusConfig,
  type ProjectStatus,
} from "@/lib/project-helpers"

interface Project {
  id: string
  name: string
  code: string
  description?: string
  status: string
  priority: string
  startDate?: string
  endDate?: string
  budget?: number
  actualCost?: number
  client?: {
    id: string
    firstName: string
    lastName: string
  }
  manager?: {
    id: string
    firstName: string
    lastName: string
  }
  tasks?: Task[]
  timesheets?: Timesheet[]
  members?: ProjectMember[]
  comments?: Comment[]
}

interface Task {
  id: string
  taskNumber: string
  title: string
  status: string
  priority: string
  assignee?: {
    firstName: string
    lastName: string
  }
  dueDate?: string
  estimatedHours?: number
  actualHours?: number
}

interface Timesheet {
  id: string
  date: string
  hours: number
  employee: {
    firstName: string
    lastName: string
  }
  task?: {
    title: string
  }
  status: string
}

interface ProjectMember {
  id: string
  role: string
  employee: {
    id: string
    firstName: string
    lastName: string
  }
}

interface ProjectHistory {
  id: string
  action: string
  field?: string
  oldValue?: string
  newValue?: string
  reason?: string
  createdAt: string
  employee?: {
    id: string
    firstName: string
    lastName: string
  }
}

const STATUS_COLORS = {
  PLANNING: "bg-blue-100 text-blue-800",
  ACTIVE: "bg-yellow-100 text-yellow-800",
  ON_HOLD: "bg-orange-100 text-orange-800",
  COMPLETED: "bg-green-100 text-green-800",
  CANCELLED: "bg-red-100 text-red-800",
  ARCHIVED: "bg-gray-100 text-gray-800",
}

const PRIORITY_COLORS = {
  LOW: "bg-gray-100 text-gray-800",
  MEDIUM: "bg-blue-100 text-blue-800",
  HIGH: "bg-orange-100 text-orange-800",
  URGENT: "bg-red-100 text-red-800",
}

export default function ProjectDetailPage() {
  const params = useParams()
  const router = useRouter()
  const projectId = params.id as string

  const [project, setProject] = useState<Project | null>(null)
  const [loading, setLoading] = useState(true)
  const [employees, setEmployees] = useState<any[]>([])
  const [history, setHistory] = useState<ProjectHistory[]>([])
  const [loadingHistory, setLoadingHistory] = useState(false)
  
  // Modal states
  const [taskModalOpen, setTaskModalOpen] = useState(false)
  const [timesheetModalOpen, setTimesheetModalOpen] = useState(false)
  const [memberModalOpen, setMemberModalOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [updatingStatus, setUpdatingStatus] = useState(false)
  const [confirmDialog, setConfirmDialog] = useState({
    open: false,
    status: "",
    title: "",
    description: "",
  })
  
  // Form states
  const [taskForm, setTaskForm] = useState({
    title: "",
    description: "",
    status: "TODO",
    priority: "MEDIUM",
    assigneeId: "",
    dueDate: "",
    estimatedHours: "",
  })
  
  const [timesheetForm, setTimesheetForm] = useState({
    date: new Date().toISOString().split('T')[0],
    hours: "",
    description: "",
    employeeId: "",
    taskId: "",
    isBillable: true,
  })
  
  const [memberForm, setMemberForm] = useState({
    employeeId: "",
    role: "",
    hourlyRate: "",
  })

  useEffect(() => {
    if (projectId) {
      fetchProject()
      fetchEmployees()
      fetchHistory()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId])

  const fetchProject = async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/tenant/projects/${projectId}`)
      
      if (!response.ok) throw new Error("Failed to fetch project")
      
      const data = await response.json()
      setProject(data)
    } catch (error) {
      console.error("Error fetching project:", error)
      toast.error("Failed to fetch project")
    } finally {
      setLoading(false)
    }
  }

  const fetchEmployees = async () => {
    try {
      const response = await fetch("/api/tenant/employees")
      if (!response.ok) throw new Error("Failed to fetch employees")
      const data = await response.json()
      setEmployees(data.employees || [])
    } catch (error) {
      console.error("Error fetching employees:", error)
    }
  }

  const fetchHistory = async () => {
    try {
      setLoadingHistory(true)
      console.log('Fetching history for project:', projectId)
      const response = await fetch(`/api/tenant/projects/${projectId}/history`)
      console.log('History response status:', response.status)
      if (!response.ok) {
        const error = await response.json()
        console.error('History fetch error:', error)
        throw new Error("Failed to fetch history")
      }
      const data = await response.json()
      console.log('History data received:', data)
      setHistory(data)
    } catch (error) {
      console.error("Error fetching history:", error)
      toast.error("Failed to load project history")
    } finally {
      setLoadingHistory(false)
    }
  }

  const handleCreateTask = async () => {
    if (!taskForm.title.trim()) {
      toast.error("Task title is required")
      return
    }

    try {
      setSubmitting(true)
      const response = await fetch(`/api/tenant/projects/${projectId}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...taskForm,
          assigneeId: taskForm.assigneeId || undefined,
          dueDate: taskForm.dueDate || undefined,
          estimatedHours: taskForm.estimatedHours ? parseFloat(taskForm.estimatedHours) : undefined,
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to create task")
      }

      toast.success("Task created successfully")
      setTaskModalOpen(false)
      setTaskForm({
        title: "",
        description: "",
        status: "TODO",
        priority: "MEDIUM",
        assigneeId: "",
        dueDate: "",
        estimatedHours: "",
      })
      fetchProject()
    } catch (error: any) {
      toast.error(error.message || "Failed to create task")
    } finally {
      setSubmitting(false)
    }
  }

  const handleCreateTimesheet = async () => {
    if (!timesheetForm.hours || !timesheetForm.employeeId) {
      toast.error("Hours and employee are required")
      return
    }

    try {
      setSubmitting(true)
      const response = await fetch(`/api/tenant/projects/${projectId}/timesheets`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...timesheetForm,
          hours: parseFloat(timesheetForm.hours),
          taskId: timesheetForm.taskId || undefined,
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to log time")
      }

      toast.success("Time logged successfully")
      setTimesheetModalOpen(false)
      setTimesheetForm({
        date: new Date().toISOString().split('T')[0],
        hours: "",
        description: "",
        employeeId: "",
        taskId: "",
        isBillable: true,
      })
      fetchProject()
    } catch (error: any) {
      toast.error(error.message || "Failed to log time")
    } finally {
      setSubmitting(false)
    }
  }

  const handleAddMember = async () => {
    if (!memberForm.employeeId || !memberForm.role) {
      toast.error("Employee and role are required")
      return
    }

    try {
      setSubmitting(true)
      const response = await fetch(`/api/tenant/projects/${projectId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...memberForm,
          hourlyRate: memberForm.hourlyRate ? parseFloat(memberForm.hourlyRate) : undefined,
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to add member")
      }

      toast.success("Member added successfully")
      setMemberModalOpen(false)
      setMemberForm({
        employeeId: "",
        role: "",
        hourlyRate: "",
      })
      fetchProject()
    } catch (error: any) {
      toast.error(error.message || "Failed to add member")
    } finally {
      setSubmitting(false)
    }
  }

  const handleRemoveMember = async (memberId: string) => {
    if (!confirm("Are you sure you want to remove this member?")) return

    try {
      const response = await fetch(
        `/api/tenant/projects/${projectId}/members?memberId=${memberId}`,
        { method: "DELETE" }
      )

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to remove member")
      }

      toast.success("Member removed successfully")
      fetchProject()
    } catch (error: any) {
      toast.error(error.message || "Failed to remove member")
    }
  }

  const handleStatusChange = async (newStatus: string) => {
    try {
      setUpdatingStatus(true)
      const response = await fetch(`/api/tenant/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to update status")
      }

      toast.success("Project status updated successfully")
      fetchProject()
      fetchHistory() // Reload history to show the new change
    } catch (error: any) {
      toast.error(error.message || "Failed to update status")
    } finally {
      setUpdatingStatus(false)
    }
  }

  const handleStatusClick = (newStatus: string, label: string) => {
    // Show confirmation for destructive actions
    if (newStatus === "CANCELLED") {
      setConfirmDialog({
        open: true,
        status: newStatus,
        title: `${label}?`,
        description: "Are you sure you want to cancel this project? This action cannot be undone.",
      })
    } else {
      handleStatusChange(newStatus)
    }
  }

  const confirmStatusChange = () => {
    handleStatusChange(confirmDialog.status)
    setConfirmDialog({ open: false, status: "", title: "", description: "" })
  }

  const formatCurrency = (amount?: number) => {
    if (!amount) return "$0.00"
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(amount)
  }

  const formatDate = (date?: string) => {
    if (!date) return "-"
    return new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    })
  }

  const calculateProgress = () => {
    if (!project?.tasks || project.tasks.length === 0) return 0
    const completed = project.tasks.filter((t) => t.status === "DONE").length
    return (completed / project.tasks.length) * 100
  }

  const getTotalHours = () => {
    if (!project?.timesheets) return 0
    return project.timesheets.reduce((sum, t) => sum + Number(t.hours), 0)
  }

  if (loading) {
    return (
      <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
        {/* Header Skeleton */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="h-10 w-10 bg-muted rounded animate-pulse" />
            <div className="space-y-2">
              <div className="h-8 w-64 bg-muted rounded animate-pulse" />
              <div className="h-4 w-32 bg-muted rounded animate-pulse" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-6 w-24 bg-muted rounded-full animate-pulse" />
            <div className="h-6 w-20 bg-muted rounded-full animate-pulse" />
            <div className="h-10 w-32 bg-muted rounded animate-pulse" />
          </div>
        </div>

        {/* Stats Cards Skeleton */}
        <div className="grid gap-4 md:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <div className="h-4 w-20 bg-muted rounded animate-pulse" />
                <div className="h-4 w-4 bg-muted rounded animate-pulse" />
              </CardHeader>
              <CardContent>
                <div className="h-8 w-16 bg-muted rounded animate-pulse mb-2" />
                <div className="h-3 w-24 bg-muted rounded animate-pulse" />
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Tabs Skeleton */}
        <Card>
          <CardHeader>
            <div className="flex gap-2">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-10 w-24 bg-muted rounded animate-pulse" />
              ))}
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 bg-muted rounded animate-pulse" />
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Loading indicator */}
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          <span className="ml-2 text-muted-foreground">Loading project details...</span>
        </div>
      </div>
    )
  }

  if (!project) {
    return (
      <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
        <div className="text-center">
          <h2 className="text-2xl font-bold mb-2">Project Not Found</h2>
          <p className="text-muted-foreground mb-4">
            The project you're looking for doesn't exist or has been deleted.
          </p>
          <Button onClick={() => router.push("/dashboard/projects")}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Projects
          </Button>
        </div>
      </div>
    )
  }

  const availableTransitions = project 
    ? getAvailableStatusTransitions(project.status as ProjectStatus)
    : []

  const statusConfig = project 
    ? getStatusConfig(project.status as ProjectStatus)
    : null

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => router.push("/dashboard/projects")}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{project.name}</h1>
            <p className="text-muted-foreground">{project.code}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Current Status Badge */}
          {statusConfig && (
            <Badge className={statusConfig.color}>
              {statusConfig.icon}
              <span className="ml-1">{statusConfig.label}</span>
            </Badge>
          )}
          
          {/* Status Change Dropdown */}
          {availableTransitions.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" disabled={updatingStatus}>
                  {updatingStatus ? (
                    "Updating..."
                  ) : (
                    <>
                      Change Status
                      <ChevronDown className="ml-2 h-4 w-4" />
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
          )}
          
          <Badge
            className={PRIORITY_COLORS[project.priority as keyof typeof PRIORITY_COLORS]}
          >
            {project.priority}
          </Badge>
          <Button>
            <Edit className="mr-2 h-4 w-4" />
            Edit Project
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Progress</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{Math.round(calculateProgress())}%</div>
            <Progress value={calculateProgress()} className="mt-2" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Tasks</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{project.tasks?.length || 0}</div>
            <p className="text-xs text-muted-foreground">
              {project.tasks?.filter((t) => t.status === "DONE").length || 0} completed
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Hours Logged</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{getTotalHours().toFixed(2)}h</div>
            <p className="text-xs text-muted-foreground">
              {project.timesheets?.length || 0} entries
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Budget</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(project.budget)}</div>
            <p className="text-xs text-muted-foreground">
              {formatCurrency(project.actualCost)} spent
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="tasks">
            Tasks ({project.tasks?.length || 0})
          </TabsTrigger>
          <TabsTrigger value="timesheets">
            Timesheets ({project.timesheets?.length || 0})
          </TabsTrigger>
          <TabsTrigger value="team">
            Team ({project.members?.length || 0})
          </TabsTrigger>
          <TabsTrigger value="history">
            History ({history.length})
          </TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Project Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {project.description && (
                  <div>
                    <h4 className="text-sm font-medium mb-1">Description</h4>
                    <p className="text-sm text-muted-foreground">
                      {project.description}
                    </p>
                  </div>
                )}

                <div>
                  <h4 className="text-sm font-medium mb-1">Client</h4>
                  <p className="text-sm">
                    {project.client
                      ? `${project.client.firstName} ${project.client.lastName}`
                      : "Not assigned"}
                  </p>
                </div>

                <div>
                  <h4 className="text-sm font-medium mb-1">Project Manager</h4>
                  <p className="text-sm">
                    {project.manager
                      ? `${project.manager.firstName} ${project.manager.lastName}`
                      : "Not assigned"}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <h4 className="text-sm font-medium mb-1">Start Date</h4>
                    <p className="text-sm">{formatDate(project.startDate)}</p>
                  </div>
                  <div>
                    <h4 className="text-sm font-medium mb-1">End Date</h4>
                    <p className="text-sm">{formatDate(project.endDate)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Budget & Costs</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm">Total Budget</span>
                    <span className="font-medium">{formatCurrency(project.budget)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm">Actual Cost</span>
                    <span className="font-medium">
                      {formatCurrency(project.actualCost)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t">
                    <span className="text-sm font-medium">Remaining</span>
                    <span className="font-bold">
                      {formatCurrency(
                        (project.budget || 0) - (project.actualCost || 0)
                      )}
                    </span>
                  </div>
                </div>

                <Progress
                  value={
                    project.budget
                      ? ((project.actualCost || 0) / project.budget) * 100
                      : 0
                  }
                  className="mt-4"
                />
              </CardContent>
            </Card>
          </div>

          {/* Recent Activity */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>Latest updates and changes</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                No recent activity to display
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tasks Tab */}
        <TabsContent value="tasks" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Tasks</CardTitle>
                <CardDescription>Manage project tasks and assignments</CardDescription>
              </div>
              <Button onClick={() => setTaskModalOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Add Task
              </Button>
            </CardHeader>
            <CardContent>
              {!project.tasks || project.tasks.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No tasks yet. Create your first task to get started.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Task</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Priority</TableHead>
                      <TableHead>Assignee</TableHead>
                      <TableHead>Due Date</TableHead>
                      <TableHead>Hours</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {project.tasks.map((task) => (
                      <TableRow key={task.id}>
                        <TableCell>
                          <div>
                            <div className="font-medium">{task.title}</div>
                            <div className="text-sm text-muted-foreground">
                              {task.taskNumber}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{task.status}</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge
                            className={
                              PRIORITY_COLORS[
                                task.priority as keyof typeof PRIORITY_COLORS
                              ]
                            }
                          >
                            {task.priority}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {task.assignee
                            ? `${task.assignee.firstName} ${task.assignee.lastName}`
                            : "Unassigned"}
                        </TableCell>
                        <TableCell>{formatDate(task.dueDate)}</TableCell>
                        <TableCell>
                          {task.actualHours || 0} / {task.estimatedHours || 0}h
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Timesheets Tab */}
        <TabsContent value="timesheets" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Time Tracking</CardTitle>
                <CardDescription>View and manage time entries</CardDescription>
              </div>
              <Button onClick={() => setTimesheetModalOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Log Time
              </Button>
            </CardHeader>
            <CardContent>
              {!project.timesheets || project.timesheets.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No time entries yet. Start tracking time on tasks.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Employee</TableHead>
                      <TableHead>Task</TableHead>
                      <TableHead>Hours</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {project.timesheets.map((timesheet) => (
                      <TableRow key={timesheet.id}>
                        <TableCell>{formatDate(timesheet.date)}</TableCell>
                        <TableCell>
                          {timesheet.employee.firstName}{" "}
                          {timesheet.employee.lastName}
                        </TableCell>
                        <TableCell>{timesheet.task?.title || "-"}</TableCell>
                        <TableCell>{timesheet.hours}h</TableCell>
                        <TableCell>
                          <Badge variant="outline">{timesheet.status}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Team Tab */}
        <TabsContent value="team" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Team Members</CardTitle>
                <CardDescription>Manage project team and roles</CardDescription>
              </div>
              <Button onClick={() => setMemberModalOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Add Member
              </Button>
            </CardHeader>
            <CardContent>
              {!project.members || project.members.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No team members assigned yet.
                </div>
              ) : (
                <div className="space-y-4">
                  {project.members.map((member) => (
                    <div
                      key={member.id}
                      className="flex items-center justify-between p-4 border rounded-lg"
                    >
                      <div className="flex items-center gap-3">
                        <Avatar>
                          <AvatarFallback>
                            {member.employee.firstName[0]}
                            {member.employee.lastName[0]}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="font-medium">
                            {member.employee.firstName} {member.employee.lastName}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {member.role}
                          </div>
                        </div>
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => handleRemoveMember(member.id)}>
                        Remove
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* History Tab */}
        <TabsContent value="history" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Activity History</CardTitle>
              <CardDescription>
                Track all changes made to this project
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loadingHistory ? (
                <div className="space-y-4">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex gap-4 animate-pulse">
                      <div className="h-10 w-10 bg-muted rounded-full" />
                      <div className="flex-1 space-y-2">
                        <div className="h-4 bg-muted rounded w-1/3" />
                        <div className="h-3 bg-muted rounded w-2/3" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : history.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <FileText className="mx-auto h-12 w-12 mb-2 opacity-50" />
                  <p>No activity history yet</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {history.map((item) => (
                    <div key={item.id} className="flex gap-4 pb-4 border-b last:border-0">
                      <div className="shrink-0">
                        <Avatar className="h-10 w-10">
                          <AvatarFallback className="bg-primary/10 text-primary">
                            {item.employee
                              ? `${item.employee.firstName[0]}${item.employee.lastName[0]}`
                              : "SY"}
                          </AvatarFallback>
                        </Avatar>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium">
                              {item.employee
                                ? `${item.employee.firstName} ${item.employee.lastName}`
                                : "System"}
                            </p>
                            <p className="text-sm text-muted-foreground mt-1">
                              {item.action === "STATUS_CHANGED" && (
                                <>
                                  Changed status from{" "}
                                  <Badge variant="outline" className="mx-1">
                                    {item.oldValue}
                                  </Badge>
                                  to{" "}
                                  <Badge variant="outline" className="mx-1">
                                    {item.newValue}
                                  </Badge>
                                </>
                              )}
                              {item.action === "PRIORITY_CHANGED" && (
                                <>
                                  Changed priority from{" "}
                                  <Badge variant="outline" className="mx-1">
                                    {item.oldValue}
                                  </Badge>
                                  to{" "}
                                  <Badge variant="outline" className="mx-1">
                                    {item.newValue}
                                  </Badge>
                                </>
                              )}
                              {item.action === "ARCHIVED" && (
                                <>Archived this project</>
                              )}
                              {item.action === "UNARCHIVED" && (
                                <>Unarchived this project</>
                              )}
                              {item.action === "UPDATED" && (
                                <>Updated {item.field}</>
                              )}
                            </p>
                            {item.reason && (
                              <p className="text-xs text-muted-foreground mt-1 italic">
                                Reason: {item.reason}
                              </p>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground shrink-0">
                            {new Date(item.createdAt).toLocaleString("en-US", {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Create Task Modal */}
      <Dialog open={taskModalOpen} onOpenChange={setTaskModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create New Task</DialogTitle>
            <DialogDescription>
              Add a new task to {project.name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="task-title">Title *</Label>
              <Input
                id="task-title"
                placeholder="Task title"
                value={taskForm.title}
                onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="task-description">Description</Label>
              <Textarea
                id="task-description"
                placeholder="Task description"
                value={taskForm.description}
                onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
                className="min-h-[100px]"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="task-status">Status</Label>
                <Select
                  value={taskForm.status}
                  onValueChange={(value) => setTaskForm({ ...taskForm, status: value })}
                >
                  <SelectTrigger id="task-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TODO">To Do</SelectItem>
                    <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                    <SelectItem value="IN_REVIEW">In Review</SelectItem>
                    <SelectItem value="DONE">Done</SelectItem>
                    <SelectItem value="BLOCKED">Blocked</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="task-priority">Priority</Label>
                <Select
                  value={taskForm.priority}
                  onValueChange={(value) => setTaskForm({ ...taskForm, priority: value })}
                >
                  <SelectTrigger id="task-priority">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="LOW">Low</SelectItem>
                    <SelectItem value="MEDIUM">Medium</SelectItem>
                    <SelectItem value="HIGH">High</SelectItem>
                    <SelectItem value="URGENT">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="task-assignee">Assignee</Label>
                <Select
                  value={taskForm.assigneeId || "none"}
                  onValueChange={(value) => setTaskForm({ ...taskForm, assigneeId: value === "none" ? "" : value })}
                >
                  <SelectTrigger id="task-assignee">
                    <SelectValue placeholder="Select assignee" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Unassigned</SelectItem>
                    {(project?.members || []).map((member) => (
                      <SelectItem key={member.employee.id} value={member.employee.id}>
                        {member.employee.firstName} {member.employee.lastName} ({member.role})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="task-due-date">Due Date</Label>
                <Input
                  id="task-due-date"
                  type="date"
                  value={taskForm.dueDate}
                  onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="task-hours">Estimated Hours</Label>
              <Input
                id="task-hours"
                type="number"
                step="0.5"
                placeholder="8.0"
                value={taskForm.estimatedHours}
                onChange={(e) => setTaskForm({ ...taskForm, estimatedHours: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTaskModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateTask} disabled={submitting}>
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create Task
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Log Time Modal */}
      <Dialog open={timesheetModalOpen} onOpenChange={setTimesheetModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log Time</DialogTitle>
            <DialogDescription>
              Record time spent on {project.name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="time-date">Date *</Label>
              <Input
                id="time-date"
                type="date"
                value={timesheetForm.date}
                onChange={(e) => setTimesheetForm({ ...timesheetForm, date: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="time-employee">Employee *</Label>
              <Select
                value={timesheetForm.employeeId}
                onValueChange={(value) => setTimesheetForm({ ...timesheetForm, employeeId: value })}
              >
                <SelectTrigger id="time-employee">
                  <SelectValue placeholder="Select employee" />
                </SelectTrigger>
                <SelectContent>
                  {(project?.members || []).map((member) => (
                    <SelectItem key={member.employee.id} value={member.employee.id}>
                      {member.employee.firstName} {member.employee.lastName} ({member.role})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="time-task">Task (Optional)</Label>
              <Select
                value={timesheetForm.taskId || "none"}
                onValueChange={(value) => setTimesheetForm({ ...timesheetForm, taskId: value === "none" ? "" : value })}
              >
                <SelectTrigger id="time-task">
                  <SelectValue placeholder="Select task" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No specific task</SelectItem>
                  {project?.tasks?.map((task) => (
                    <SelectItem key={task.id} value={task.id}>
                      {task.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="time-hours">Hours *</Label>
              <Input
                id="time-hours"
                type="number"
                step="0.25"
                placeholder="8.0"
                value={timesheetForm.hours}
                onChange={(e) => setTimesheetForm({ ...timesheetForm, hours: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="time-description">Description</Label>
              <Textarea
                id="time-description"
                placeholder="What did you work on?"
                value={timesheetForm.description}
                onChange={(e) => setTimesheetForm({ ...timesheetForm, description: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTimesheetModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateTimesheet} disabled={submitting}>
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Log Time
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Member Modal */}
      <Dialog open={memberModalOpen} onOpenChange={setMemberModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Team Member</DialogTitle>
            <DialogDescription>
              Add a new member to {project.name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="member-employee">Employee *</Label>
              <Select
                value={memberForm.employeeId}
                onValueChange={(value) => setMemberForm({ ...memberForm, employeeId: value })}
              >
                <SelectTrigger id="member-employee">
                  <SelectValue placeholder="Select employee" />
                </SelectTrigger>
                <SelectContent>
                  {(employees || [])
                    .filter(emp => !project?.members?.some(m => m.employee.id === emp.id))
                    .map((emp) => (
                      <SelectItem key={emp.id} value={emp.id}>
                        {emp.firstName} {emp.lastName}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="member-role">Role *</Label>
              <Select
                value={memberForm.role}
                onValueChange={(value) => setMemberForm({ ...memberForm, role: value })}
              >
                <SelectTrigger id="member-role">
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="OWNER">Owner - Full control</SelectItem>
                  <SelectItem value="MANAGER">Manager - Manage tasks and members</SelectItem>
                  <SelectItem value="MEMBER">Member - Regular team member</SelectItem>
                  <SelectItem value="VIEWER">Viewer - Read-only access</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="member-rate">Hourly Rate (Optional)</Label>
              <Input
                id="member-rate"
                type="number"
                step="0.01"
                placeholder="75.00"
                value={memberForm.hourlyRate}
                onChange={(e) => setMemberForm({ ...memberForm, hourlyRate: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMemberModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddMember} disabled={submitting}>
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Add Member
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Status Change Confirmation Dialog */}
      <AlertDialog open={confirmDialog.open} onOpenChange={(open) => setConfirmDialog({ ...confirmDialog, open })}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmDialog.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmDialog.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmStatusChange}>
              Continue
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
