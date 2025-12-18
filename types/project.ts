// types/project.ts
// TypeScript types for the Project Management Module

export enum ProjectStatus {
  PLANNING = "PLANNING",
  ACTIVE = "ACTIVE",
  ON_HOLD = "ON_HOLD",
  COMPLETED = "COMPLETED",
  CANCELLED = "CANCELLED",
  ARCHIVED = "ARCHIVED",
}

export enum ProjectPriority {
  LOW = "LOW",
  MEDIUM = "MEDIUM",
  HIGH = "HIGH",
  URGENT = "URGENT",
}

export enum ProjectMemberRole {
  OWNER = "OWNER",
  MANAGER = "MANAGER",
  MEMBER = "MEMBER",
  VIEWER = "VIEWER",
}

export enum TaskStatus {
  TODO = "TODO",
  IN_PROGRESS = "IN_PROGRESS",
  IN_REVIEW = "IN_REVIEW",
  BLOCKED = "BLOCKED",
  DONE = "DONE",
  CANCELLED = "CANCELLED",
}

export enum TaskPriority {
  LOW = "LOW",
  MEDIUM = "MEDIUM",
  HIGH = "HIGH",
  URGENT = "URGENT",
}

export enum TimesheetStatus {
  DRAFT = "DRAFT",
  SUBMITTED = "SUBMITTED",
  APPROVED = "APPROVED",
  REJECTED = "REJECTED",
  INVOICED = "INVOICED",
}

// Core Types

export interface Project {
  id: string
  name: string
  code: string
  description: string | null
  clientId: string | null
  managerId: string | null
  status: ProjectStatus
  priority: ProjectPriority
  startDate: string | null
  endDate: string | null
  actualStartDate: string | null
  actualEndDate: string | null
  budget: number | null
  actualCost: number
  currency: string
  progress: number
  isActive: boolean
  isArchived: boolean
  tags: string[]
  color: string | null
  customFields: Record<string, any> | null
  createdAt: string
  updatedAt: string
  
  // Relations
  client?: {
    id: string
    firstName: string
    lastName: string
    email: string | null
  }
  manager?: {
    id: string
    firstName: string
    lastName: string
    email: string | null
  }
  members?: ProjectMember[]
  _count?: {
    tasks: number
    members: number
    timesheets: number
    comments: number
  }
}

export interface ProjectMember {
  id: string
  projectId: string
  employeeId: string
  role: ProjectMemberRole
  hourlyRate: number | null
  joinedAt: string
  leftAt: string | null
  isActive: boolean
  createdAt: string
  updatedAt: string
  
  // Relations
  employee?: {
    id: string
    firstName: string
    lastName: string
    email: string | null
  }
}

export interface Task {
  id: string
  projectId: string
  parentTaskId: string | null
  title: string
  description: string | null
  taskNumber: string
  assigneeId: string | null
  reporterId: string | null
  status: TaskStatus
  priority: TaskPriority
  startDate: string | null
  dueDate: string | null
  completedAt: string | null
  estimatedHours: number | null
  actualHours: number
  progress: number
  sortOrder: number
  tags: string[]
  labels: string[]
  attachments: Record<string, any> | null
  customFields: Record<string, any> | null
  createdAt: string
  updatedAt: string
  
  // Relations
  project?: {
    id: string
    name: string
    code: string
  }
  assignee?: {
    id: string
    firstName: string
    lastName: string
    email: string | null
  }
  reporter?: {
    id: string
    firstName: string
    lastName: string
    email: string | null
  }
  parentTask?: {
    id: string
    title: string
    taskNumber: string
  }
  subTasks?: Task[]
  _count?: {
    subTasks: number
    timesheets: number
    comments: number
  }
}

export interface Timesheet {
  id: string
  projectId: string
  taskId: string | null
  employeeId: string
  date: string
  startTime: string | null
  endTime: string | null
  hours: number
  description: string | null
  notes: string | null
  status: TimesheetStatus
  billable: boolean
  hourlyRate: number | null
  totalAmount: number | null
  approvedBy: string | null
  approvedAt: string | null
  rejectedBy: string | null
  rejectedAt: string | null
  rejectionReason: string | null
  attachments: Record<string, any> | null
  createdAt: string
  updatedAt: string
  
  // Relations
  project?: {
    id: string
    name: string
    code: string
  }
  task?: {
    id: string
    title: string
    taskNumber: string
  }
  employee?: {
    id: string
    firstName: string
    lastName: string
    email: string | null
  }
  approver?: {
    id: string
    firstName: string
    lastName: string
  }
}

export interface ProjectComment {
  id: string
  projectId: string
  employeeId: string
  comment: string
  attachments: Record<string, any> | null
  createdAt: string
  updatedAt: string
  
  employee?: {
    id: string
    firstName: string
    lastName: string
    email: string | null
  }
}

export interface TaskComment {
  id: string
  taskId: string
  employeeId: string
  comment: string
  attachments: Record<string, any> | null
  createdAt: string
  updatedAt: string
  
  employee?: {
    id: string
    firstName: string
    lastName: string
    email: string | null
  }
}

export interface TaskHistory {
  id: string
  taskId: string
  employeeId: string | null
  action: string
  field: string | null
  oldValue: string | null
  newValue: string | null
  createdAt: string
  
  employee?: {
    id: string
    firstName: string
    lastName: string
  }
}

// API Response Types

export interface ProjectsResponse {
  projects: Project[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface TasksResponse {
  tasks: Task[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface TimesheetsResponse {
  timesheets: Timesheet[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
  summary: {
    totalHours: number
    totalAmount: number
  }
}

// Form Data Types

export interface CreateProjectData {
  name: string
  code: string
  description?: string
  clientId?: string
  managerId?: string
  status?: ProjectStatus
  priority?: ProjectPriority
  startDate?: string
  endDate?: string
  budget?: number
  currency?: string
  tags?: string[]
  color?: string
  customFields?: Record<string, any>
}

export interface UpdateProjectData extends Partial<CreateProjectData> {
  actualStartDate?: string
  actualEndDate?: string
  progress?: number
  isActive?: boolean
  isArchived?: boolean
}

export interface CreateTaskData {
  projectId: string
  parentTaskId?: string
  title: string
  description?: string
  taskNumber: string
  assigneeId?: string
  reporterId?: string
  status?: TaskStatus
  priority?: TaskPriority
  startDate?: string
  dueDate?: string
  estimatedHours?: number
  tags?: string[]
  labels?: string[]
  customFields?: Record<string, any>
}

export interface UpdateTaskData extends Partial<CreateTaskData> {
  completedAt?: string
  progress?: number
}

export interface CreateTimesheetData {
  projectId: string
  taskId?: string
  employeeId: string
  date: string
  startTime?: string
  endTime?: string
  hours: number
  description?: string
  notes?: string
  billable?: boolean
  hourlyRate?: number
  status?: TimesheetStatus
}

export interface UpdateTimesheetData extends Partial<CreateTimesheetData> {}

// Helper Types

export interface ProjectFilters {
  search?: string
  status?: ProjectStatus
  priority?: ProjectPriority
  managerId?: string
  clientId?: string
  isArchived?: boolean
  page?: number
  limit?: number
}

export interface TaskFilters {
  projectId?: string
  search?: string
  status?: TaskStatus
  priority?: TaskPriority
  assigneeId?: string
  reporterId?: string
  page?: number
  limit?: number
}

export interface TimesheetFilters {
  projectId?: string
  taskId?: string
  employeeId?: string
  status?: TimesheetStatus
  startDate?: string
  endDate?: string
  billable?: boolean
  page?: number
  limit?: number
}

// Utility Functions

export function getProjectStatusLabel(status: ProjectStatus): string {
  const labels: Record<ProjectStatus, string> = {
    PLANNING: "Planning",
    ACTIVE: "Active",
    ON_HOLD: "On Hold",
    COMPLETED: "Completed",
    CANCELLED: "Cancelled",
    ARCHIVED: "Archived",
  }
  return labels[status]
}

export function getProjectStatusColor(status: ProjectStatus): string {
  const colors: Record<ProjectStatus, string> = {
    PLANNING: "blue",
    ACTIVE: "green",
    ON_HOLD: "yellow",
    COMPLETED: "purple",
    CANCELLED: "red",
    ARCHIVED: "gray",
  }
  return colors[status]
}

export function getPriorityLabel(priority: ProjectPriority | TaskPriority): string {
  const labels = {
    LOW: "Low",
    MEDIUM: "Medium",
    HIGH: "High",
    URGENT: "Urgent",
  }
  return labels[priority]
}

export function getPriorityColor(priority: ProjectPriority | TaskPriority): string {
  const colors = {
    LOW: "gray",
    MEDIUM: "blue",
    HIGH: "orange",
    URGENT: "red",
  }
  return colors[priority]
}

export function getTaskStatusLabel(status: TaskStatus): string {
  const labels: Record<TaskStatus, string> = {
    TODO: "To Do",
    IN_PROGRESS: "In Progress",
    IN_REVIEW: "In Review",
    BLOCKED: "Blocked",
    DONE: "Done",
    CANCELLED: "Cancelled",
  }
  return labels[status]
}

export function getTaskStatusColor(status: TaskStatus): string {
  const colors: Record<TaskStatus, string> = {
    TODO: "gray",
    IN_PROGRESS: "blue",
    IN_REVIEW: "yellow",
    BLOCKED: "red",
    DONE: "green",
    CANCELLED: "gray",
  }
  return colors[status]
}

export function getTimesheetStatusLabel(status: TimesheetStatus): string {
  const labels: Record<TimesheetStatus, string> = {
    DRAFT: "Draft",
    SUBMITTED: "Submitted",
    APPROVED: "Approved",
    REJECTED: "Rejected",
    INVOICED: "Invoiced",
  }
  return labels[status]
}

export function getTimesheetStatusColor(status: TimesheetStatus): string {
  const colors: Record<TimesheetStatus, string> = {
    DRAFT: "gray",
    SUBMITTED: "blue",
    APPROVED: "green",
    REJECTED: "red",
    INVOICED: "purple",
  }
  return colors[status]
}

export function formatCurrency(amount: number, currency: string = "IDR"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency,
  }).format(amount)
}

export function formatHours(hours: number): string {
  const h = Math.floor(hours)
  const m = Math.round((hours - h) * 60)
  return m > 0 ? `${h}h ${m}m` : `${h}h`
}

export function calculateProgress(completedTasks: number, totalTasks: number): number {
  if (totalTasks === 0) return 0
  return Math.round((completedTasks / totalTasks) * 100)
}
