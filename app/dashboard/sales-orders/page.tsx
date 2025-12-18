"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  IconPlus,
  IconEye,
  IconEdit,
  IconFileInvoice,
  IconSearch,
  IconChevronLeft,
  IconChevronRight,
  IconTruck,
} from "@tabler/icons-react"
import { format } from "date-fns"
import { toast } from "sonner"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"
import { useSelectedStore } from "@/hooks/use-selected-store"

interface SalesOrder {
  id: string
  soNumber: string
  customerId: string
  storeId: string
  orderDate: string
  deliveryDate: string | null
  expectedDeliveryDate: string | null
  reference: string | null
  subtotal: number
  taxAmount: number
  total: number
  status: string
  invoiceId: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
  customer: {
    id: string
    firstName: string
    lastName: string
    email: string | null
  }
  store: {
    id: string
    name: string
  }
  items: Array<{ id: string }>
  invoice?: {
    id: string
    invoiceNumber: string
  } | null
}

function getStatusBadgeVariant(status: string) {
  switch (status) {
    case "DRAFT":
      return "secondary"
    case "CONFIRMED":
      return "default"
    case "PROCESSING":
      return "default"
    case "PARTIALLY_DELIVERED":
      return "default"
    case "DELIVERED":
      return "default"
    case "INVOICED":
      return "default"
    case "CANCELLED":
      return "destructive"
    case "CLOSED":
      return "outline"
    default:
      return "secondary"
  }
}

function getStatusLabel(status: string) {
  switch (status) {
    case "DRAFT":
      return "Draft"
    case "CONFIRMED":
      return "Confirmed"
    case "PROCESSING":
      return "Processing"
    case "PARTIALLY_DELIVERED":
      return "Partially Delivered"
    case "DELIVERED":
      return "Delivered"
    case "INVOICED":
      return "Invoiced"
    case "CANCELLED":
      return "Cancelled"
    case "CLOSED":
      return "Closed"
    default:
      return status
  }
}

export default function SalesOrdersPage() {
  const router = useRouter()
  const selectedStoreId = useSelectedStore()
  const [salesOrders, setSalesOrders] = useState<SalesOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const pageSize = 20

  // Fetch sales orders
  useEffect(() => {
    const fetchSalesOrders = async () => {
      try {
        setLoading(true)
        const params = new URLSearchParams()
        if (selectedStoreId) params.append("storeId", selectedStoreId)
        if (searchTerm) params.append("search", searchTerm)
        if (statusFilter && statusFilter !== "all") params.append("status", statusFilter)
        params.append("page", currentPage.toString())
        params.append("limit", pageSize.toString())

        const response = await fetch(`/api/tenant/sales-orders?${params}`)
        const data = await response.json()

        if (response.ok) {
          setSalesOrders(data.salesOrders || [])
          setTotalPages(data.totalPages || 1)
        } else {
          toast.error(data.error || "Failed to fetch sales orders")
        }
      } catch (error) {
        console.error("Error fetching sales orders:", error)
        toast.error("Failed to fetch sales orders")
      } finally {
        setLoading(false)
      }
    }

    fetchSalesOrders()
  }, [selectedStoreId, searchTerm, statusFilter, currentPage])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setCurrentPage(1)
  }

  return (
    <ModuleGuard moduleId="sales-orders">
      <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Sales Orders</h1>
            <p className="text-muted-foreground">Manage customer orders and deliveries</p>
          </div>
          <PermissionGuard moduleId="sales-orders" action="create">
            <Button asChild>
              <Link href="/dashboard/sales-orders/new">
                <IconPlus className="mr-2 h-4 w-4" />
                New Sales Order
              </Link>
            </Button>
          </PermissionGuard>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Sales Orders</CardTitle>
          </CardHeader>
          <CardContent>
            {/* Filters */}
            <div className="mb-4 flex flex-col gap-4 md:flex-row md:items-end">
              <form onSubmit={handleSearch} className="flex-1">
                <Label htmlFor="search">Search</Label>
                <div className="relative">
                  <IconSearch className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="search"
                    type="text"
                    placeholder="Search by SO number, customer, reference..."
                    className="pl-8"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
              </form>

              <div className="w-full md:w-48">
                <Label htmlFor="status">Status</Label>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger id="status">
                    <SelectValue placeholder="All statuses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    <SelectItem value="DRAFT">Draft</SelectItem>
                    <SelectItem value="CONFIRMED">Confirmed</SelectItem>
                    <SelectItem value="PROCESSING">Processing</SelectItem>
                    <SelectItem value="PARTIALLY_DELIVERED">Partially Delivered</SelectItem>
                    <SelectItem value="DELIVERED">Delivered</SelectItem>
                    <SelectItem value="INVOICED">Invoiced</SelectItem>
                    <SelectItem value="CANCELLED">Cancelled</SelectItem>
                    <SelectItem value="CLOSED">Closed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Table */}
            {loading ? (
              <div className="py-8 text-center text-muted-foreground">Loading...</div>
            ) : salesOrders.length === 0 ? (
              <div className="py-8 text-center text-muted-foreground">
                No sales orders found
              </div>
            ) : (
              <>
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>SO Number</TableHead>
                        <TableHead>Customer</TableHead>
                        <TableHead>Order Date</TableHead>
                        <TableHead>Expected Delivery</TableHead>
                        <TableHead>Total</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Invoice</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {salesOrders.map((so) => (
                        <TableRow key={so.id}>
                          <TableCell className="font-medium">{so.soNumber}</TableCell>
                          <TableCell>
                            {so.customer.firstName} {so.customer.lastName}
                            {so.customer.email && (
                              <div className="text-xs text-muted-foreground">
                                {so.customer.email}
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            {format(new Date(so.orderDate), "MMM dd, yyyy")}
                          </TableCell>
                          <TableCell>
                            {so.expectedDeliveryDate
                              ? format(new Date(so.expectedDeliveryDate), "MMM dd, yyyy")
                              : "-"}
                          </TableCell>
                          <TableCell>${so.total}</TableCell>
                          <TableCell>
                            <Badge variant={getStatusBadgeVariant(so.status)}>
                              {getStatusLabel(so.status)}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {so.invoice ? (
                              <Link
                                href={`/dashboard/invoices/${so.invoice.id}`}
                                className="text-sm text-blue-600 hover:underline"
                              >
                                {so.invoice.invoiceNumber}
                              </Link>
                            ) : (
                              <span className="text-sm text-muted-foreground">-</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                asChild
                                title="View Details"
                              >
                                <Link href={`/dashboard/sales-orders/${so.id}`}>
                                  <IconEye className="h-4 w-4" />
                                </Link>
                              </Button>
                              <PermissionGuard
                                moduleId="sales-orders"
                                action="update"
                              >
                                {so.status === "DRAFT" && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    asChild
                                    title="Edit"
                                  >
                                    <Link href={`/dashboard/sales-orders/${so.id}/edit`}>
                                      <IconEdit className="h-4 w-4" />
                                    </Link>
                                  </Button>
                                )}
                                {(so.status === "CONFIRMED" || so.status === "PROCESSING" || so.status === "PARTIALLY_DELIVERED") && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    asChild
                                    title="Deliver Items"
                                  >
                                    <Link href={`/dashboard/sales-orders/${so.id}/deliver`}>
                                      <IconTruck className="h-4 w-4" />
                                    </Link>
                                  </Button>
                                )}
                                {so.status === "DELIVERED" && !so.invoiceId && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    asChild
                                    title="Generate Invoice"
                                  >
                                    <Link href={`/dashboard/sales-orders/${so.id}/generate-invoice`}>
                                      <IconFileInvoice className="h-4 w-4" />
                                    </Link>
                                  </Button>
                                )}
                              </PermissionGuard>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="mt-4 flex items-center justify-between">
                    <div className="text-sm text-muted-foreground">
                      Page {currentPage} of {totalPages}
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        disabled={currentPage === 1}
                      >
                        <IconChevronLeft className="h-4 w-4" />
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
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
          </CardContent>
        </Card>
      </div>
    </ModuleGuard>
  )
}
