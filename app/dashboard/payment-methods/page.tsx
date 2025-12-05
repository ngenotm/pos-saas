"use client"

import { useEffect, useState } from "react"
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
  DialogTrigger,
} from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { 
  IconPlus, 
  IconSearch, 
  IconEdit, 
  IconTrash,
  IconChevronLeft,
  IconChevronRight,
  IconCash,
  IconCreditCard,
} from "@tabler/icons-react"
import { PaymentMethodForm } from "@/components/tenant/payment-methods/payment-method-form"

interface PaymentMethod {
  id: string
  name: string
  isCash: boolean
  isCashRounded: boolean
  cashRoundPrecision: number
  cashRoundMethod: string
  isVoucher: boolean
  isRounded: boolean
  isActive: boolean
  createdAt: string
  updatedAt: string
}

interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

export default function PaymentMethodsPage() {
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  })
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [editingPaymentMethod, setEditingPaymentMethod] = useState<PaymentMethod | null>(null)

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
              description: "Please create a store first to manage payment methods."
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

  const fetchPaymentMethods = async (page = 1, searchQuery = search) => {
    if (!tenantId) return
    
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: pagination.limit.toString(),
        search: searchQuery,
        tenantId: tenantId,
      })

      const response = await fetch(`/api/tenant/payment-methods?${params}`)
      const data = await response.json()

      if (response.ok) {
        console.log("Payment methods fetched:", data)
        setPaymentMethods(data.paymentMethods || [])
        setPagination(data.pagination || {
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 0,
        })
      } else {
        console.error("Failed to load payment methods:", data)
        toast.error("Failed to load payment methods", {
          description: data.error || "Unknown error",
        })
      }
    } catch (error) {
      console.error("Error loading payment methods:", error)
      toast.error("Error loading payment methods")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (tenantId) {
      fetchPaymentMethods()
    }
  }, [tenantId])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    fetchPaymentMethods(1, search)
  }

  const handleDelete = async (id: string) => {
    if (!tenantId) return
    
    if (!confirm("Are you sure you want to delete this payment method?")) {
      return
    }

    try {
      const response = await fetch(
        `/api/tenant/payment-methods/${id}?tenantId=${tenantId}`,
        {
          method: "DELETE",
        }
      )

      if (response.ok) {
        toast.success("Payment method deleted successfully")
        fetchPaymentMethods(pagination.page)
      } else {
        const data = await response.json()
        toast.error("Failed to delete payment method", {
          description: data.error,
        })
      }
    } catch (error) {
      toast.error("Error deleting payment method")
    }
  }

  const handlePaymentMethodSaved = () => {
    setIsCreateDialogOpen(false)
    setEditingPaymentMethod(null)
    fetchPaymentMethods(pagination.page)
  }

  const getPaymentMethodIcon = (paymentMethod: PaymentMethod) => {
    if (paymentMethod.isCash) {
      return <IconCash className="h-4 w-4 text-green-600" />
    }
    return <IconCreditCard className="h-4 w-4 text-blue-600" />
  }

  const getCashRoundingDisplay = (paymentMethod: PaymentMethod) => {
    if (!paymentMethod.isCash || !paymentMethod.isCashRounded) return null
    
    return (
      <div className="text-xs text-muted-foreground">
        Round to ${paymentMethod.cashRoundPrecision} ({paymentMethod.cashRoundMethod})
      </div>
    )
  }

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      {!tenantId ? (
        <div className="flex items-center justify-center h-[60vh]">
          <div className="text-center space-y-4">
            <div className="text-lg font-medium">Loading information...</div>
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-3xl font-bold tracking-tight">Payment Methods</h2>
              <p className="text-muted-foreground">
                Manage your store's payment methods
              </p>
            </div>
            <Dialog 
              open={isCreateDialogOpen} 
              onOpenChange={(open) => {
                setIsCreateDialogOpen(open)
                if (!open) {
                  // Reset editing payment method when dialog closes
                  setEditingPaymentMethod(null)
                }
              }}
            >
              <DialogTrigger asChild>
                <Button disabled={!tenantId}>
                  <IconPlus className="mr-2 h-4 w-4" />
                  Add Payment Method
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>
                    {editingPaymentMethod ? "Edit Payment Method" : "Create New Payment Method"}
                  </DialogTitle>
                  <DialogDescription>
                    {editingPaymentMethod 
                      ? "Update payment method settings"
                      : "Add a new payment method for your store"
                    }
                  </DialogDescription>
                </DialogHeader>
                {tenantId ? (
                  <PaymentMethodForm 
                    paymentMethod={editingPaymentMethod}
                    tenantId={tenantId} 
                    onSuccess={handlePaymentMethodSaved} 
                  />
                ) : (
                  <div className="py-8 text-center text-muted-foreground">
                    Loading tenant information...
                  </div>
                )}
              </DialogContent>
            </Dialog>
          </div>

          <div className="flex items-center gap-4">
            <form onSubmit={handleSearch} className="flex-1 flex gap-2">
              <div className="relative flex-1">
                <IconSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search payment methods by name..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Button type="submit">Search</Button>
            </form>
          </div>

          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Payment Method</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Cash Settings</TableHead>
                  <TableHead>Features</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8">
                      Loading...
                    </TableCell>
                  </TableRow>
                ) : paymentMethods.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8">
                      <div className="flex flex-col items-center gap-2">
                        <p className="text-muted-foreground">No payment methods found</p>
                        <Button
                          variant="outline"
                          onClick={() => setIsCreateDialogOpen(true)}
                        >
                          <IconPlus className="mr-2 h-4 w-4" />
                          Add Your First Payment Method
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  paymentMethods.map((paymentMethod) => (
                    <TableRow key={paymentMethod.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {getPaymentMethodIcon(paymentMethod)}
                          <div>
                            <div className="font-medium">{paymentMethod.name}</div>
                            {getCashRoundingDisplay(paymentMethod)}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={paymentMethod.isCash ? "default" : "secondary"}>
                          {paymentMethod.isCash ? "Cash" : "Non-Cash"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {paymentMethod.isCash ? (
                          <div className="space-y-1">
                            {paymentMethod.isCashRounded ? (
                              <Badge variant="outline" className="text-xs">
                                Rounded to ${paymentMethod.cashRoundPrecision}
                              </Badge>
                            ) : (
                              <span className="text-muted-foreground text-sm">No rounding</span>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-sm">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          {paymentMethod.isVoucher && (
                            <Badge variant="outline" className="text-xs">
                              Voucher
                            </Badge>
                          )}
                          {paymentMethod.isRounded && (
                            <Badge variant="outline" className="text-xs">
                              Rounded
                            </Badge>
                          )}
                          {!paymentMethod.isVoucher && !paymentMethod.isRounded && (
                            <span className="text-muted-foreground text-sm">-</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={paymentMethod.isActive ? "default" : "secondary"}>
                          {paymentMethod.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={!tenantId}
                            onClick={() => {
                              setEditingPaymentMethod(paymentMethod)
                              setIsCreateDialogOpen(true)
                            }}
                          >
                            <IconEdit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={!tenantId}
                            onClick={() => handleDelete(paymentMethod.id)}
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
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Showing {(pagination.page - 1) * pagination.limit + 1} to{" "}
                {Math.min(pagination.page * pagination.limit, pagination.total)} of{" "}
                {pagination.total} payment methods
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fetchPaymentMethods(pagination.page - 1)}
                  disabled={pagination.page === 1}
                >
                  <IconChevronLeft className="h-4 w-4 mr-1" />
                  Previous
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
                          <span className="px-2">...</span>
                        )}
                        <Button
                          variant={page === pagination.page ? "default" : "outline"}
                          size="sm"
                          onClick={() => fetchPaymentMethods(page)}
                        >
                          {page}
                        </Button>
                      </div>
                    ))}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fetchPaymentMethods(pagination.page + 1)}
                  disabled={pagination.page === pagination.totalPages}
                >
                  Next
                  <IconChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}