"use client"

import { useEffect, useState } from "react"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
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
import { Badge } from "@/components/ui/badge"
import { CustomerForm } from "@/components/customer-form"
import { 
  IconPlus, 
  IconSearch, 
  IconEdit, 
  IconTrash,
  IconChevronLeft,
  IconChevronRight,
} from "@tabler/icons-react"
import { toast } from "sonner"

export default function CustomersPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [customers, setCustomers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalCustomers, setTotalCustomers] = useState(0)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isViewOpen, setIsViewOpen] = useState(false)
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null)
  const [tenantId, setTenantId] = useState<string | null>(null)

  // Redirect to login if not authenticated
  // useEffect(() => {
  //   if (status === "unauthenticated") {
  //     console.log("🚫 Not authenticated, redirecting to login")
  //     router.push("/login")
  //   }
  // }, [status, router])

  // Fetch current tenant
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


  const fetchCustomers = async (page = 1, searchQuery = search) => {
    if (!tenantId) {
      console.log("⚠️ No tenantId, skipping fetch")
      return
    }

    console.log("🔄 Fetching customers for tenant:", tenantId)
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "10",
        search: searchQuery,
        tenantId: tenantId,
      })

      const url = `/api/tenant/customers?${params}`
      console.log("📡 Calling:", url)
      const response = await fetch(url)
      const data = await response.json()

      console.log("📦 API Response:", response.status, data)

      if (response.ok) {
        setCustomers(data.customers)
        setTotalPages(data.pagination.totalPages)
        setTotalCustomers(data.pagination.total)
        setCurrentPage(page)
        console.log(`✅ Loaded ${data.customers.length} customers`)
      } else {
        console.error("❌ API Error:", data)
        toast.error(data.error || "Failed to fetch customers")
      }
    } catch (error) {
      console.error("💥 Error fetching customers:", error)
      toast.error("Failed to fetch customers")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (tenantId) {
      fetchCustomers()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    fetchCustomers(1, search)
  }

  const handleCreate = async (data: any) => {
    if (!tenantId) return

    try {
      const response = await fetch("/api/tenant/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data,
          tenantId: tenantId,
        }),
      })

      const result = await response.json()

      if (response.ok) {
        toast.success("Customer created successfully")
        setIsCreateOpen(false)
        fetchCustomers()
      } else {
        toast.error(result.error || "Failed to create customer")
      }
    } catch (error) {
      console.error("Error creating customer:", error)
      toast.error("Failed to create customer")
    }
  }

  const handleUpdate = async (data: any) => {
    if (!selectedCustomer || !tenantId) return

    try {
      const response = await fetch(`/api/tenant/customers/${selectedCustomer.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data,
          tenantId: tenantId,
        }),
      })

      const result = await response.json()

      if (response.ok) {
        toast.success("Customer updated successfully")
        setIsEditOpen(false)
        setSelectedCustomer(null)
        fetchCustomers()
      } else {
        toast.error(result.error || "Failed to update customer")
      }
    } catch (error) {
      console.error("Error updating customer:", error)
      toast.error("Failed to update customer")
    }
  }

  const handleDelete = async (customerId: string) => {
    if (!confirm("Are you sure you want to delete this customer?") || !tenantId) return

    try {
      const response = await fetch(
        `/api/tenant/customers/${customerId}?tenantId=${tenantId}`,
        { method: "DELETE" }
      )

      const result = await response.json()

      if (response.ok) {
        toast.success("Customer deleted successfully")
        fetchCustomers()
      } else {
        toast.error(result.error || "Failed to delete customer")
      }
    } catch (error) {
      console.error("Error deleting customer:", error)
      toast.error("Failed to delete customer")
    }
  }

  const handleViewDetails = async (customerId: string) => {
    if (!tenantId) return

    try {
      const response = await fetch(
        `/api/tenant/customers/${customerId}?tenantId=${tenantId}`
      )
      const data = await response.json()

      if (response.ok) {
        setSelectedCustomer(data)
        setIsViewOpen(true)
      } else {
        toast.error(data.error || "Failed to fetch customer details")
      }
    } catch (error) {
      console.error("Error fetching customer details:", error)
      toast.error("Failed to fetch customer details")
    }
  }

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      {!tenantId ? (
        <div className="flex items-center justify-center h-[60vh]">
          <div className="text-center space-y-4">
            <div className="text-lg font-medium">Loading information...</div>
            {/* <p className="text-sm text-muted-foreground">
              Please wait while we set up your workspace
            </p>
            <p className="text-xs text-muted-foreground">
              Check the browser console (F12) for more details
            </p> */}
          </div>
        </div>
      ) : (
        <>
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Customers</h2>
          <p className="text-muted-foreground">
            Manage your customer database
          </p>
        </div>
        <Button onClick={() => setIsCreateOpen(true)} disabled={!tenantId}>
          <IconPlus className="mr-2 h-4 w-4" />
          Add Customer
        </Button>
      </div>

      {/* Search */}
      <div className="flex items-center gap-4">
        <form onSubmit={handleSearch} className="flex-1 flex gap-2">
          <div className="relative flex-1">
            <IconSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search by name, email, or phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </form>
      </div>

      {/* Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead className="text-right">Loyalty Points</TableHead>
              <TableHead className="text-right">Total Spent</TableHead>
              <TableHead>Status</TableHead>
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
            ) : customers.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-muted-foreground">
                  No customers found
                </TableCell>
              </TableRow>
            ) : (
              customers.map((customer) => (
                <TableRow key={customer.id}>
                  <TableCell className="font-medium">
                    <button
                      onClick={() => handleViewDetails(customer.id)}
                      className="hover:underline text-left"
                    >
                      {customer.firstName} {customer.lastName}
                    </button>
                  </TableCell>
                  <TableCell>{customer.email || "-"}</TableCell>
                  <TableCell>{customer.phone || "-"}</TableCell>
                  <TableCell className="text-right">
                    {customer.loyaltyPoints || 0}
                  </TableCell>
                  <TableCell className="text-right">
                    ${Number(customer.totalSpent || 0).toFixed(2)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={customer.isActive ? "default" : "secondary"}>
                      {customer.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end space-x-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setSelectedCustomer(customer)
                          setIsEditOpen(true)
                        }}
                      >
                        <IconEdit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(customer.id)}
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

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-2">
          <div className="text-sm text-muted-foreground">
            Showing {((currentPage - 1) * 10) + 1} to {Math.min(currentPage * 10, totalCustomers)} of {totalCustomers} customers
          </div>
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchCustomers(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
            >
              <IconChevronLeft className="h-4 w-4" />
              Previous
            </Button>
            <div className="text-sm font-medium">
              Page {currentPage} of {totalPages}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchCustomers(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages}
            >
              Next
              <IconChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
        </>
      )}

      {/* Create Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add New Customer</DialogTitle>
            <DialogDescription>
              Create a new customer profile
            </DialogDescription>
          </DialogHeader>
          <CustomerForm
            onSubmit={handleCreate}
            onCancel={() => setIsCreateOpen(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Customer</DialogTitle>
            <DialogDescription>
              Update customer information
            </DialogDescription>
          </DialogHeader>
          <CustomerForm
            customer={selectedCustomer}
            onSubmit={handleUpdate}
            onCancel={() => {
              setIsEditOpen(false)
              setSelectedCustomer(null)
            }}
          />
        </DialogContent>
      </Dialog>

      {/* View Details Dialog */}
      <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Customer Details</DialogTitle>
            <DialogDescription>
              View customer information and order history
            </DialogDescription>
          </DialogHeader>
          {selectedCustomer && (
            <div className="space-y-6">
              {/* Customer Info */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground">Name</h3>
                  <p className="text-lg font-semibold">
                    {selectedCustomer.firstName} {selectedCustomer.lastName}
                  </p>
                </div>
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground">Status</h3>
                  <Badge variant={selectedCustomer.isActive ? "default" : "secondary"}>
                    {selectedCustomer.isActive ? "Active" : "Inactive"}
                  </Badge>
                </div>
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground">Email</h3>
                  <p>{selectedCustomer.email || "-"}</p>
                </div>
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground">Phone</h3>
                  <p>{selectedCustomer.phone || "-"}</p>
                </div>
              </div>

              {/* Address */}
              {(selectedCustomer.address || selectedCustomer.city) && (
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground mb-2">Address</h3>
                  <p className="text-sm">
                    {selectedCustomer.address && <span>{selectedCustomer.address}<br /></span>}
                    {selectedCustomer.city && <span>{selectedCustomer.city}</span>}
                    {selectedCustomer.state && <span>, {selectedCustomer.state}</span>}
                    {selectedCustomer.zipCode && <span> {selectedCustomer.zipCode}</span>}
                    {selectedCustomer.country && <><br />{selectedCustomer.country}</>}
                  </p>
                </div>
              )}

              {/* Loyalty Stats */}
              <div className="grid grid-cols-3 gap-4 p-4 bg-muted rounded-lg">
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground">Loyalty Points</h3>
                  <p className="text-2xl font-bold">{selectedCustomer.loyaltyPoints || 0}</p>
                </div>
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground">Total Spent</h3>
                  <p className="text-2xl font-bold">
                    ${Number(selectedCustomer.totalSpent || 0).toFixed(2)}
                  </p>
                </div>
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground">Visit Count</h3>
                  <p className="text-2xl font-bold">{selectedCustomer.visitCount || 0}</p>
                </div>
              </div>

              {/* Notes */}
              {selectedCustomer.notes && (
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground mb-2">Notes</h3>
                  <p className="text-sm whitespace-pre-wrap">{selectedCustomer.notes}</p>
                </div>
              )}

              {/* Recent Orders */}
              {selectedCustomer.orders && selectedCustomer.orders.length > 0 && (
                <div>
                  <h3 className="text-lg font-semibold mb-4">Recent Orders</h3>
                  <div className="rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Order Number</TableHead>
                          <TableHead>Date</TableHead>
                          <TableHead className="text-right">Total</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {selectedCustomer.orders.map((order: any) => (
                          <TableRow key={order.id}>
                            <TableCell className="font-medium">{order.orderNumber}</TableCell>
                            <TableCell>
                              {new Date(order.createdAt).toLocaleDateString()}
                            </TableCell>
                            <TableCell className="text-right">
                              ${order.total.toFixed(2)}
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline">{order.status}</Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}

              <div className="flex justify-end space-x-2 pt-4 border-t">
                <Button variant="outline" onClick={() => setIsViewOpen(false)}>
                  Close
                </Button>
                <Button
                  onClick={() => {
                    setIsViewOpen(false)
                    setIsEditOpen(true)
                  }}
                >
                  <IconEdit className="mr-2 h-4 w-4" />
                  Edit Customer
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}