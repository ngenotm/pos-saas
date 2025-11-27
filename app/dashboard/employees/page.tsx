"use client"

import { useEffect, useState } from "react"
import { useSession } from "next-auth/react"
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import {
  IconPlus,
  IconSearch,
  IconChevronLeft,
  IconChevronRight,
  IconPencil,
  IconTrash,
  IconUserPlus,
  IconKey,
  IconX,
} from "@tabler/icons-react"

interface Employee {
  id: string
  userId: string | null
  firstName: string
  lastName: string
  email: string | null
  phone: string | null
  role: string
  hourlyRate: number | null
  isActive: boolean
  hiredAt: string | null
  createdAt: string
  updatedAt: string
}

interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

const EMPLOYEE_ROLES = [
  "Cashier",
  "Sales Associate",
  "Store Manager",
  "Assistant Manager",
  "Inventory Manager",
  "Customer Service",
  "Security",
  "Maintenance",
  "Administrator",
]

export default function EmployeesPage() {  
  const [employees, setEmployees] = useState<Employee[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [isActiveFilter, setIsActiveFilter] = useState<string>("all")
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  })

  // Form states
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isEditMode, setIsEditMode] = useState(false)
  const [currentEmployeeId, setCurrentEmployeeId] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    role: "",
    hourlyRate: "",
    hiredAt: "",
    isActive: true,
  })
  const [submitting, setSubmitting] = useState(false)

  // Login credentials dialog
  const [showCredentials, setShowCredentials] = useState(false)
  const [loginCredentials, setLoginCredentials] = useState<{
    email: string
    pin: string
    employeeName: string
  } | null>(null)

  // Fetch current tenant (authentication already verified by layout)
  useEffect(() => {
    const fetchTenant = async () => {
      try {
        console.log("Fetching tenant information...")
        const response = await fetch("/api/tenant/current")
        console.log("Tenant API response status:", response.status)
        
        if (response.ok) {
          const tenant = await response.json()
          console.log("Tenant loaded:", tenant)
          setTenantId(tenant.id)
        } else {
          const error = await response.json()
          console.error("Failed to load tenant:", error)
          
          if (response.status === 404) {
            // No tenant found - show friendly message
            toast.error("No Store Found", {
              description: "Please create a store first to manage products."
            })
            // Redirect to tenant signup after 2 seconds
            setTimeout(() => {
              window.location.href = "/signup"
            }, 2000)
          } else if (response.status === 401) {
            // Not authenticated
            toast.error("Not authenticated", {
              description: "Please log in to continue"
            })
            setTimeout(() => {
              window.location.href = "/login"
            }, 1500)
          } else {
            toast.error("Failed to load tenant information", {
              description: error.error || "Please try refreshing the page"
            })
          }
        }
      } catch (error) {
        console.error("Error loading tenant:", error)
        toast.error("Error loading tenant information", {
          description: "Please check your connection and try again"
        })
      }
    }

    // Fetch tenant on component mount (layout already verified authentication)
    fetchTenant()
  }, [])


  // Fetch employees
  const fetchEmployees = async () => {
    
    if (!tenantId) {
      toast.error("No tenant ID found. Please log out and log back in.")
      setLoading(false)
      return
    }

    try {
      setLoading(true)
      const params = new URLSearchParams({
        page: pagination.page.toString(),
        limit: pagination.limit.toString(),
        search: search,
      })

      if (isActiveFilter !== "all") {
        params.append("isActive", isActiveFilter)
      }

      const response = await fetch(`/api/tenant/employees?${params}`)

      if (!response.ok) {
        throw new Error("Failed to fetch employees")
      }

      const data = await response.json()
      setEmployees(data.employees)
      setPagination(data.pagination)
    } catch (error) {
      console.error("Error fetching employees:", error)
      toast.error("Failed to load employees")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (tenantId) {
      fetchEmployees()
    }
  }, [tenantId, pagination.page, search, isActiveFilter])

  // Handle search
  const handleSearch = (value: string) => {
    setSearch(value)
    setPagination({ ...pagination, page: 1 })
  }

  // Handle filter
  const handleFilterChange = (value: string) => {
    setIsActiveFilter(value)
    setPagination({ ...pagination, page: 1 })
  }

  // Reset form
  const resetForm = () => {
    setFormData({
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      role: "",
      hourlyRate: "",
      hiredAt: "",
      isActive: true,
    })
    setIsEditMode(false)
    setCurrentEmployeeId(null)
  }

  // Open dialog for new employee
  const openCreateDialog = () => {
    resetForm()
    setIsDialogOpen(true)
  }

  // Open dialog for editing
  const openEditDialog = (employee: Employee) => {
    setFormData({
      firstName: employee.firstName,
      lastName: employee.lastName,
      email: employee.email || "",
      phone: employee.phone || "",
      role: employee.role,
      hourlyRate: employee.hourlyRate?.toString() || "",
      hiredAt: employee.hiredAt ? new Date(employee.hiredAt).toISOString().split('T')[0] : "",
      isActive: employee.isActive,
    })
    setCurrentEmployeeId(employee.id)
    setIsEditMode(true)
    setIsDialogOpen(true)
  }

  // Handle submit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.firstName || !formData.lastName || !formData.role) {
      toast.error("Please fill in all required fields")
      return
    }

    setSubmitting(true)

    try {
      const url = isEditMode
        ? `/api/tenant/employees/${currentEmployeeId}`
        : "/api/tenant/employees"

      const response = await fetch(url, {
        method: isEditMode ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to save employee")
      }

      toast.success(
        isEditMode ? "Employee updated successfully" : "Employee created successfully"
      )
      setIsDialogOpen(false)
      resetForm()
      fetchEmployees()
    } catch (error: any) {
      console.error("Error saving employee:", error)
      toast.error(error.message || "Failed to save employee")
    } finally {
      setSubmitting(false)
    }
  }

  // Handle delete
  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete ${name}?`)) {
      return
    }

    try {
      const response = await fetch(`/api/tenant/employees/${id}`, {
        method: "DELETE",
      })

      if (!response.ok) {
        throw new Error("Failed to delete employee")
      }

      toast.success("Employee deleted successfully")
      fetchEmployees()
    } catch (error) {
      console.error("Error deleting employee:", error)
      toast.error("Failed to delete employee")
    }
  }

  // Handle enable login
  const handleEnableLogin = async (employee: Employee) => {
    if (!confirm(`Enable login access for ${employee.firstName} ${employee.lastName}?\n\nThis will create a user account with auto-generated credentials.`)) {
      return
    }

    try {
      const response = await fetch(`/api/tenant/employees/${employee.id}/enable-login`, {
        method: "POST",
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to enable login")
      }

      const data = await response.json()
      
      // Show credentials dialog
      setLoginCredentials({
        email: data.credentials.email,
        pin: data.credentials.pin,
        employeeName: `${employee.firstName} ${employee.lastName}`,
      })
      setShowCredentials(true)

      toast.success("Login access enabled successfully")
      fetchEmployees()
    } catch (error: any) {
      console.error("Error enabling login:", error)
      toast.error(error.message || "Failed to enable login access")
    }
  }

  // Handle disable login
  const handleDisableLogin = async (employee: Employee) => {
    if (!confirm(`Disable login access for ${employee.firstName} ${employee.lastName}?\n\nThey will no longer be able to log into the system.`)) {
      return
    }

    try {
      const response = await fetch(`/api/tenant/employees/${employee.id}/enable-login`, {
        method: "DELETE",
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to disable login")
      }

      toast.success("Login access disabled successfully")
      fetchEmployees()
    } catch (error: any) {
      console.error("Error disabling login:", error)
      toast.error(error.message || "Failed to disable login access")
    }
  }

  // Pagination handlers
  const goToPage = (page: number) => {
    setPagination({ ...pagination, page })
  }

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold">Employees</h1>
          <p className="text-muted-foreground mt-1">
            Manage your team members and staff
          </p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={openCreateDialog}>
              <IconPlus className="h-4 w-4 mr-2" />
              Add Employee
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {isEditMode ? "Edit Employee" : "Add New Employee"}
              </DialogTitle>
              <DialogDescription>
                {isEditMode
                  ? "Update employee information"
                  : "Add a new team member to your organization"}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit}>
              <div className="grid gap-4 py-4">
                {/* First Name */}
                <div className="grid gap-2">
                  <Label htmlFor="firstName">
                    First Name <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="firstName"
                    value={formData.firstName}
                    onChange={(e) =>
                      setFormData({ ...formData, firstName: e.target.value })
                    }
                    placeholder="John"
                    required
                  />
                </div>

                {/* Last Name */}
                <div className="grid gap-2">
                  <Label htmlFor="lastName">
                    Last Name <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="lastName"
                    value={formData.lastName}
                    onChange={(e) =>
                      setFormData({ ...formData, lastName: e.target.value })
                    }
                    placeholder="Doe"
                    required
                  />
                </div>

                {/* Email */}
                <div className="grid gap-2">
                  <Label htmlFor="email">
                    Email
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) =>
                      setFormData({ ...formData, email: e.target.value })
                    }
                    placeholder="john.doe@example.com (optional)"
                  />
                  <p className="text-xs text-muted-foreground">
                    Optional. Leave empty if employee doesn't have email. You can enable login later.
                  </p>
                </div>

                {/* Phone */}
                <div className="grid gap-2">
                  <Label htmlFor="phone">Phone</Label>
                  <Input
                    id="phone"
                    type="tel"
                    value={formData.phone}
                    onChange={(e) =>
                      setFormData({ ...formData, phone: e.target.value })
                    }
                    placeholder="+1 (555) 123-4567"
                  />
                </div>

                {/* Role */}
                <div className="grid gap-2">
                  <Label htmlFor="role">
                    Role <span className="text-red-500">*</span>
                  </Label>
                  <Select
                    value={formData.role}
                    onValueChange={(value) =>
                      setFormData({ ...formData, role: value })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select a role" />
                    </SelectTrigger>
                    <SelectContent>
                      {EMPLOYEE_ROLES.map((role) => (
                        <SelectItem key={role} value={role}>
                          {role}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Hourly Rate */}
                <div className="grid gap-2">
                  <Label htmlFor="hourlyRate">Hourly Rate ($)</Label>
                  <Input
                    id="hourlyRate"
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.hourlyRate}
                    onChange={(e) =>
                      setFormData({ ...formData, hourlyRate: e.target.value })
                    }
                    placeholder="15.00"
                  />
                </div>

                {/* Hired At */}
                <div className="grid gap-2">
                  <Label htmlFor="hiredAt">Hire Date</Label>
                  <Input
                    id="hiredAt"
                    type="date"
                    value={formData.hiredAt}
                    onChange={(e) =>
                      setFormData({ ...formData, hiredAt: e.target.value })
                    }
                  />
                </div>

                {/* Status */}
                <div className="grid gap-2">
                  <Label htmlFor="isActive">Status</Label>
                  <Select
                    value={formData.isActive ? "active" : "inactive"}
                    onValueChange={(value) =>
                      setFormData({ ...formData, isActive: value === "active" })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setIsDialogOpen(false)
                    resetForm()
                  }}
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Saving..." : isEditMode ? "Update" : "Create"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <IconSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
          <Input
            placeholder="Search employees by name, email, or role..."
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={isActiveFilter} onValueChange={handleFilterChange}>
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="true">Active</SelectItem>
            <SelectItem value="false">Inactive</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Employees Table */}
      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Hourly Rate</TableHead>
              <TableHead>Hire Date</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8">
                  <div className="flex items-center justify-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                  </div>
                </TableCell>
              </TableRow>
            ) : employees.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8">
                  <div className="flex flex-col items-center gap-2">
                    <IconUserPlus className="h-12 w-12 text-muted-foreground" />
                    <p className="text-muted-foreground">
                      {search
                        ? "No employees found matching your search"
                        : "No employees yet. Add your first team member!"}
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              employees.map((employee) => (
                <TableRow key={employee.id}>
                  <TableCell className="font-medium">
                    {employee.firstName} {employee.lastName}
                  </TableCell>
                  <TableCell>{employee.email}</TableCell>
                  <TableCell>{employee.phone || "-"}</TableCell>
                  <TableCell>{employee.role}</TableCell>
                  <TableCell>
                    {employee.hourlyRate
                      ? `$${parseFloat(employee.hourlyRate.toString()).toFixed(2)}`
                      : "-"}
                  </TableCell>
                  <TableCell>
                    {employee.hiredAt
                      ? new Date(employee.hiredAt).toLocaleDateString()
                      : "-"}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={employee.isActive ? "default" : "secondary"}
                    >
                      {employee.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      {employee.userId ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDisableLogin(employee)}
                          title="Disable login access"
                        >
                          <IconX className="h-4 w-4 text-orange-500" />
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEnableLogin(employee)}
                          title="Enable login access"
                        >
                          <IconKey className="h-4 w-4 text-green-500" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openEditDialog(employee)}
                        title="Edit employee"
                      >
                        <IconPencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          handleDelete(
                            employee.id,
                            `${employee.firstName} ${employee.lastName}`
                          )
                        }
                        title="Delete employee"
                      >
                        <IconTrash className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Showing {(pagination.page - 1) * pagination.limit + 1} to{" "}
            {Math.min(pagination.page * pagination.limit, pagination.total)} of{" "}
            {pagination.total} employees
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => goToPage(pagination.page - 1)}
              disabled={pagination.page === 1}
            >
              <IconChevronLeft className="h-4 w-4" />
            </Button>
            <div className="flex items-center gap-1">
              {Array.from({ length: pagination.totalPages }, (_, i) => i + 1)
                .filter(
                  (page) =>
                    page === 1 ||
                    page === pagination.totalPages ||
                    Math.abs(page - pagination.page) <= 1
                )
                .map((page, index, array) => (
                  <div key={page} className="flex items-center">
                    {index > 0 && array[index - 1] !== page - 1 && (
                      <span className="px-2 text-muted-foreground">...</span>
                    )}
                    <Button
                      variant={
                        page === pagination.page ? "default" : "outline"
                      }
                      size="sm"
                      onClick={() => goToPage(page)}
                    >
                      {page}
                    </Button>
                  </div>
                ))}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => goToPage(pagination.page + 1)}
              disabled={pagination.page === pagination.totalPages}
            >
              <IconChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Login Credentials Dialog */}
      <Dialog open={showCredentials} onOpenChange={setShowCredentials}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Employee Login Credentials</DialogTitle>
            <DialogDescription>
              Share these credentials with {loginCredentials?.employeeName}. 
              Make sure they change their PIN after first login.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="rounded-lg bg-muted p-4 space-y-3">
              <div>
                <Label className="text-xs text-muted-foreground">Email / Username</Label>
                <div className="flex items-center gap-2 mt-1">
                  <Input 
                    value={loginCredentials?.email || ""} 
                    readOnly 
                    className="font-mono text-sm"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      navigator.clipboard.writeText(loginCredentials?.email || "")
                      toast.success("Email copied to clipboard")
                    }}
                  >
                    Copy
                  </Button>
                </div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Temporary PIN</Label>
                <div className="flex items-center gap-2 mt-1">
                  <Input 
                    value={loginCredentials?.pin || ""} 
                    readOnly 
                    className="font-mono text-2xl font-bold text-center tracking-widest"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      navigator.clipboard.writeText(loginCredentials?.pin || "")
                      toast.success("PIN copied to clipboard")
                    }}
                  >
                    Copy
                  </Button>
                </div>
              </div>
            </div>
            <div className="rounded-lg bg-orange-50 dark:bg-orange-950 p-4">
              <p className="text-sm text-orange-800 dark:text-orange-200">
                <strong>Important:</strong> The employee should change their PIN immediately after first login for security.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => setShowCredentials(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
