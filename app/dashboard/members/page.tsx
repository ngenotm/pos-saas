"use client"

import { useEffect, useState, useCallback } from "react"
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
  IconCrown,
  IconShield,
  IconUser,
  IconLock,
  IconUserOff,
  IconUserCheck,
  IconKey,
} from "@tabler/icons-react"

interface TenantMember {
  id: string
  tenantId: string
  userId: string
  role: string
  status: string
  invitedBy: string | null
  invitedAt: string
  joinedAt: string | null
  createdAt: string
  updatedAt: string
  inviterName: string | null
  user: {
    id: string
    email: string
    name: string | null
    role: string
    isActive: boolean
    createdAt: string
  }
  tenant: {
    id: string
    name: string
  }
}

interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

const TENANT_ROLES = [
  { value: "OWNER", label: "Owner", icon: IconCrown, color: "text-yellow-600" },
  { value: "ADMIN", label: "Admin", icon: IconShield, color: "text-blue-600" },
  { value: "MANAGER", label: "Manager", icon: IconUser, color: "text-green-600" },
  { value: "MEMBER", label: "Member", icon: IconUser, color: "text-gray-600" },
]

const MEMBER_STATUS = [
  { value: "PENDING", label: "Pending", variant: "secondary" as const },
  { value: "ACTIVE", label: "Active", variant: "default" as const },
  { value: "SUSPENDED", label: "Suspended", variant: "destructive" as const },
]

export default function TenantMembersPage() {
  const { data: session } = useSession()
  const [members, setMembers] = useState<TenantMember[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [roleFilter, setRoleFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState("all")
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  })

  // Form states
  const [isInviteDialogOpen, setIsInviteDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [currentMemberId, setCurrentMemberId] = useState<string | null>(null)
  const [inviteEmail, setInviteEmail] = useState("")
  const [inviteRole, setInviteRole] = useState("MEMBER")
  const [editRole, setEditRole] = useState("")
  const [editStatus, setEditStatus] = useState("")
  const [submitting, setSubmitting] = useState(false)

  // Change password dialog states
  const [isChangePasswordDialogOpen, setIsChangePasswordDialogOpen] = useState(false)
  const [changePasswordUserId, setChangePasswordUserId] = useState<string | null>(null)
  const [changePasswordUserName, setChangePasswordUserName] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")

  // Current user role
  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null)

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

  // Fetch members
  const fetchMembers = useCallback(async () => {
    if (!tenantId) return
    
    try {
      setLoading(true)
      const params = new URLSearchParams({
        page: pagination.page.toString(),
        limit: pagination.limit.toString(),
        search: searchTerm,
      })

      if (roleFilter !== "all") {
        params.append("role", roleFilter)
      }

      if (statusFilter !== "all") {
        params.append("status", statusFilter)
      }

      const response = await fetch(`/api/tenant/members?${params}`)

      if (!response.ok) {
        throw new Error("Failed to fetch members")
      }

      const data = await response.json()
      setMembers(data.members)
      setPagination(data.pagination)

      // Set current user's role from API response
      if (data.currentUserRole) {
        console.log("Current user role set to:", data.currentUserRole)
        setCurrentUserRole(data.currentUserRole)
      } else {
        console.warn("No currentUserRole found in API response")
      }
    } catch (error) {
      console.error("Error fetching members:", error)
      toast.error("Failed to load members")
    } finally {
      setLoading(false)
    }
  }, [tenantId, pagination.page, searchTerm, roleFilter, statusFilter, session?.user?.id])

  useEffect(() => {
    fetchMembers()
  }, [fetchMembers])

  // Handle search
  const handleSearch = (value: string) => {
    setSearchTerm(value)
    setPagination({ ...pagination, page: 1 })
  }

  // Handle invite
  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!inviteEmail || !inviteRole) {
      toast.error("Please fill in all fields")
      return
    }

    setSubmitting(true)

    try {
      const response = await fetch("/api/tenant/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: inviteEmail,
          role: inviteRole,
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to invite member")
      }

      toast.success("Member invited successfully")
      setIsInviteDialogOpen(false)
      setInviteEmail("")
      setInviteRole("MEMBER")
      fetchMembers()
    } catch (error: any) {
      console.error("Error inviting member:", error)
      toast.error(error.message || "Failed to invite member")
    } finally {
      setSubmitting(false)
    }
  }

  // Open edit dialog
  const openEditDialog = (member: TenantMember) => {
    setCurrentMemberId(member.id)
    setEditRole(member.role)
    setEditStatus(member.status)
    setIsEditDialogOpen(true)
  }

  // Handle update
  const handleUpdate = async () => {
    if (!currentMemberId) return

    setSubmitting(true)

    try {
      const response = await fetch(`/api/tenant/members/${currentMemberId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: editRole,
          status: editStatus,
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to update member")
      }

      toast.success("Member updated successfully")
      setIsEditDialogOpen(false)
      setCurrentMemberId(null)
      fetchMembers()
    } catch (error: any) {
      console.error("Error updating member:", error)
      toast.error(error.message || "Failed to update member")
    } finally {
      setSubmitting(false)
    }
  }

  // Handle remove
  const handleRemove = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to remove ${name}?`)) {
      return
    }

    try {
      const response = await fetch(`/api/tenant/members/${id}`, {
        method: "DELETE",
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to remove member")
      }

      toast.success("Member removed successfully")
      fetchMembers()
    } catch (error: any) {
      console.error("Error removing member:", error)
      toast.error(error.message || "Failed to remove member")
    }
  }

  // Open change password dialog
  const openChangePasswordDialog = (userId: string, userName: string) => {
    setChangePasswordUserId(userId)
    setChangePasswordUserName(userName)
    setNewPassword("")
    setConfirmPassword("")
    setIsChangePasswordDialogOpen(true)
  }

  // Handle change password
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!changePasswordUserId) return

    if (!newPassword || !confirmPassword) {
      toast.error("Please fill in all fields")
      return
    }

    if (newPassword.length < 6) {
      toast.error("Password must be at least 6 characters")
      return
    }

    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match")
      return
    }

    setSubmitting(true)

    try {
      const response = await fetch(`/api/users/${changePasswordUserId}/change-password`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          newPassword,
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to change password")
      }

      toast.success("Password changed successfully")
      setIsChangePasswordDialogOpen(false)
      setChangePasswordUserId(null)
      setNewPassword("")
      setConfirmPassword("")
    } catch (error: any) {
      console.error("Error changing password:", error)
      toast.error(error.message || "Failed to change password")
    } finally {
      setSubmitting(false)
    }
  }

  // Handle toggle user active status (enable/disable)
  const handleToggleUserStatus = async (userId: string, userName: string, isActive: boolean) => {
    const action = isActive ? "disable" : "enable"
    
    if (!confirm(`Are you sure you want to ${action} ${userName}?`)) {
      return
    }

    try {
      const response = await fetch(`/api/users/${userId}/toggle-status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isActive: !isActive,
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || `Failed to ${action} user`)
      }

      toast.success(`User ${action}d successfully`)
      fetchMembers()
    } catch (error: any) {
      console.error(`Error ${action}ing user:`, error)
      toast.error(error.message || `Failed to ${action} user`)
    }
  }

  // Pagination
  const goToPage = (page: number) => {
    setPagination({ ...pagination, page })
  }

  const canManageMembers = currentUserRole === "OWNER" || currentUserRole === "ADMIN"
  
  // Debug log
  console.log("Current User Role:", currentUserRole)
  console.log("Can Manage Members:", canManageMembers)

  const getRoleIcon = (role: string) => {
    const roleConfig = TENANT_ROLES.find((r) => r.value === role)
    if (!roleConfig) return null
    const Icon = roleConfig.icon
    return <Icon className={`h-4 w-4 ${roleConfig.color}`} />
  }

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold">Team Members</h1>
          <p className="text-muted-foreground mt-1">
            Manage users who have access to your tenant
          </p>
        </div>
        {canManageMembers && (
          <Dialog open={isInviteDialogOpen} onOpenChange={setIsInviteDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <IconUserPlus className="h-4 w-4 mr-2" />
                Invite Member
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Invite Team Member</DialogTitle>
                <DialogDescription>
                  Add a new user to your tenant. They must already have an account.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleInvite}>
                <div className="grid gap-4 py-4">
                  <div className="grid gap-2">
                    <Label htmlFor="email">
                      Email Address <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="email"
                      type="email"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="user@example.com"
                      required
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="role">
                      Role <span className="text-red-500">*</span>
                    </Label>
                    <Select value={inviteRole} onValueChange={setInviteRole}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {TENANT_ROLES.map((role) => (
                          <SelectItem key={role.value} value={role.value}>
                            <div className="flex items-center gap-2">
                              {getRoleIcon(role.value)}
                              {role.label}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsInviteDialogOpen(false)}
                    disabled={submitting}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? "Inviting..." : "Send Invite"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <IconSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
          <Input
            placeholder="Search by name or email..."
            value={searchTerm}
            onChange={(e) => handleSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder="Filter by role" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Roles</SelectItem>
            {TENANT_ROLES.map((role) => (
              <SelectItem key={role.value} value={role.value}>
                {role.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            {MEMBER_STATUS.map((status) => (
              <SelectItem key={status.value} value={status.value}>
                {status.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Members Table */}
      <div className="border rounded-lg overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="min-w-[150px]">User</TableHead>
              <TableHead className="min-w-[200px]">Email</TableHead>
              <TableHead className="min-w-[120px]">Account Status</TableHead>
              <TableHead className="min-w-[100px]">Role</TableHead>
              <TableHead className="min-w-[120px]">Member Status</TableHead>
              <TableHead className="min-w-[120px]">Invited By</TableHead>
              <TableHead className="min-w-[100px]">Joined</TableHead>
              {canManageMembers && <TableHead className="text-right min-w-[180px]">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={canManageMembers ? 8 : 7} className="text-center py-8">
                  <div className="flex items-center justify-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                  </div>
                </TableCell>
              </TableRow>
            ) : members.length === 0 ? (
              <TableRow>
                <TableCell colSpan={canManageMembers ? 8 : 7} className="text-center py-8">
                  <div className="flex flex-col items-center gap-2">
                    <IconUserPlus className="h-12 w-12 text-muted-foreground" />
                    <p className="text-muted-foreground">
                      {searchTerm
                        ? "No members found matching your search"
                        : "No members yet. Invite your first team member!"}
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              members.map((member) => (
                <TableRow 
                  key={member.id}
                  className={!member.user.isActive ? "bg-red-50 opacity-75" : ""}
                >
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-2">
                      <span>{member.user.name || "N/A"}</span>
                      {member.userId === session?.user?.id && (
                        <Badge variant="secondary" className="text-xs">You</Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>{member.user.email}</TableCell>
                  <TableCell>
                    {member.user.isActive ? (
                      <Badge variant="default" className="bg-green-600">
                        <IconUserCheck className="h-3 w-3 mr-1" />
                        Active
                      </Badge>
                    ) : (
                      <Badge variant="destructive">
                        <IconUserOff className="h-3 w-3 mr-1" />
                        Disabled
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {getRoleIcon(member.role)}
                      <span>{TENANT_ROLES.find((r) => r.value === member.role)?.label || member.role}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={MEMBER_STATUS.find((s) => s.value === member.status)?.variant || "secondary"}>
                      {MEMBER_STATUS.find((s) => s.value === member.status)?.label || member.status}
                    </Badge>
                  </TableCell>
                  <TableCell>{member.inviterName || "-"}</TableCell>
                  <TableCell>
                    {member.joinedAt
                      ? new Date(member.joinedAt).toLocaleDateString()
                      : "-"}
                  </TableCell>
                  {canManageMembers && (
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1 flex-nowrap">
                        {member.userId !== session?.user?.id && (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              title={member.user.isActive ? "Disable User" : "Enable User"}
                              onClick={() =>
                                handleToggleUserStatus(
                                  member.user.id,
                                  member.user.name || member.user.email,
                                  member.user.isActive
                                )
                              }
                            >
                              {member.user.isActive ? (
                                <IconUserOff className="h-4 w-4 text-orange-600" />
                              ) : (
                                <IconUserCheck className="h-4 w-4 text-green-600" />
                              )}
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              title="Reset Password"
                              className="border-blue-200 hover:bg-blue-50"
                              onClick={() =>
                                openChangePasswordDialog(
                                  member.user.id,
                                  member.user.name || member.user.email
                                )
                              }
                            >
                              <IconKey className="h-4 w-4 text-blue-600" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              title="Edit Member"
                              onClick={() => openEditDialog(member)}
                            >
                              <IconPencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              title="Remove Member"
                              onClick={() =>
                                handleRemove(
                                  member.id,
                                  member.user.name || member.user.email
                                )
                              }
                            >
                              <IconTrash className="h-4 w-4 text-destructive" />
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Member</DialogTitle>
            <DialogDescription>
              Update member role and status
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="editRole">Role</Label>
              <Select value={editRole} onValueChange={setEditRole}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TENANT_ROLES.map((role) => (
                    <SelectItem key={role.value} value={role.value}>
                      <div className="flex items-center gap-2">
                        {getRoleIcon(role.value)}
                        {role.label}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="editStatus">Status</Label>
              <Select value={editStatus} onValueChange={setEditStatus}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MEMBER_STATUS.map((status) => (
                    <SelectItem key={status.value} value={status.value}>
                      {status.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsEditDialogOpen(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button onClick={handleUpdate} disabled={submitting}>
              {submitting ? "Updating..." : "Update"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Change Password Dialog */}
      <Dialog open={isChangePasswordDialogOpen} onOpenChange={setIsChangePasswordDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change Password</DialogTitle>
            <DialogDescription>
              Set a new password for {changePasswordUserName}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleChangePassword}>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="newPassword">
                  New Password <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="newPassword"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password (min 6 characters)"
                  minLength={6}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  Password must be at least 6 characters long
                </p>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="confirmPassword">
                  Confirm Password <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  minLength={6}
                  required
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsChangePasswordDialogOpen(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Changing..." : "Change Password"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Showing {(pagination.page - 1) * pagination.limit + 1} to{" "}
            {Math.min(pagination.page * pagination.limit, pagination.total)} of{" "}
            {pagination.total} members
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
    </div>
  )
}
