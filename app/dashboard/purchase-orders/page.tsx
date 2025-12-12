"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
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
} from "@tabler/icons-react"
import { format } from "date-fns"
import { toast } from "sonner"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"
import { useSelectedStore } from "@/hooks/use-selected-store"

interface PurchaseOrder {
  id: string
  poNumber: string
  supplierId: string
  storeId: string
  orderDate: string
  expectedDate: string | null
  receivedDate: string | null
  reference: string | null
  subtotal: number
  taxAmount: number
  total: number
  status: string
  notes: string | null
  createdAt: string
  updatedAt: string
  supplier: {
    id: string
    name: string
    email: string | null
  }
  store: {
    id: string
    name: string
  }
  items: Array<{ id: string }>
}

function getStatusBadgeVariant(status: string) {
  switch (status) {
    case "DRAFT":
      return "secondary"
    case "SUBMITTED":
      return "default"
    case "CONFIRMED":
      return "default"
    case "PARTIALLY_RECEIVED":
      return "default"
    case "RECEIVED":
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
    case "SUBMITTED":
      return "Submitted"
    case "CONFIRMED":
      return "Confirmed"
    case "PARTIALLY_RECEIVED":
      return "Partially Received"
    case "RECEIVED":
      return "Received"
    case "CANCELLED":
      return "Cancelled"
    case "CLOSED":
      return "Closed"
    default:
      return status
  }
}

export default function PurchaseOrdersPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const selectedStoreId = useSelectedStore()
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const pageSize = 20

  // Fetch purchase orders
  useEffect(() => {
    const fetchPurchaseOrders = async () => {
      try {
        setLoading(true)
        const params = new URLSearchParams()
        if (selectedStoreId) params.append("storeId", selectedStoreId)
        if (searchTerm) params.append("search", searchTerm)
        if (statusFilter && statusFilter !== "all") params.append("status", statusFilter)
        params.append("page", currentPage.toString())
        params.append("limit", pageSize.toString())

        const response = await fetch(`/api/tenant/purchase-orders?${params}`)
        const data = await response.json()

        if (response.ok) {
          setPurchaseOrders(data.purchaseOrders || [])
          setTotalPages(data.totalPages || 1)
        } else {
          toast.error(data.error || "Failed to fetch purchase orders")
        }
      } catch (error) {
        console.error("Error fetching purchase orders:", error)
        toast.error("Failed to fetch purchase orders")
      } finally {
        setLoading(false)
      }
    }

    fetchPurchaseOrders()
  }, [selectedStoreId, searchTerm, statusFilter, currentPage])

  const filteredPurchaseOrders = purchaseOrders

  return (
    <ModuleGuard moduleId="purchase-orders">
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold">Purchase Orders</h1>
            <p className="text-muted-foreground">
              Manage purchase orders and track inventory deliveries
            </p>
          </div>
          <PermissionGuard moduleId="purchase-orders" action="create">
            <Link href="/dashboard/purchase-orders/new">
              <Button>
                <IconPlus className="h-4 w-4 mr-2" />
                New Purchase Order
              </Button>
            </Link>
          </PermissionGuard>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>All Purchase Orders</CardTitle>
          </CardHeader>
          <CardContent>
            {/* Filters */}
            <div className="flex flex-col sm:flex-row gap-4 mb-6">
              <div className="flex-1">
                <div className="relative">
                  <IconSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
                  <Input
                    placeholder="Search by PO number, supplier..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-[200px]">
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="DRAFT">Draft</SelectItem>
                  <SelectItem value="SUBMITTED">Submitted</SelectItem>
                  <SelectItem value="CONFIRMED">Confirmed</SelectItem>
                  <SelectItem value="PARTIALLY_RECEIVED">Partially Received</SelectItem>
                  <SelectItem value="RECEIVED">Received</SelectItem>
                  <SelectItem value="CANCELLED">Cancelled</SelectItem>
                  <SelectItem value="CLOSED">Closed</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {loading ? (
              <div className="text-center py-12">
                <p className="text-muted-foreground">Loading purchase orders...</p>
              </div>
            ) : filteredPurchaseOrders.length === 0 ? (
              <div className="text-center py-12">
                <IconFileInvoice className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">No purchase orders found</h3>
                <p className="text-muted-foreground mb-4">
                  Create your first purchase order to start tracking orders
                </p>
                <PermissionGuard moduleId="purchase-orders" action="create">
                  <Link href="/dashboard/purchase-orders/new">
                    <Button>
                      <IconPlus className="h-4 w-4 mr-2" />
                      Create Purchase Order
                    </Button>
                  </Link>
                </PermissionGuard>
              </div>
            ) : (
              <>
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>PO Number</TableHead>
                        <TableHead>Supplier</TableHead>
                        <TableHead>Store</TableHead>
                        <TableHead>Order Date</TableHead>
                        <TableHead>Expected Date</TableHead>
                        <TableHead>Items</TableHead>
                        <TableHead>Total</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredPurchaseOrders.map((po: PurchaseOrder) => (
                        <TableRow key={po.id}>
                          <TableCell className="font-medium">
                            <Link
                              href={`/dashboard/purchase-orders/${po.id}`}
                              className="hover:underline"
                            >
                              {po.poNumber}
                            </Link>
                          </TableCell>
                          <TableCell>{po.supplier.name}</TableCell>
                          <TableCell>{po.store.name}</TableCell>
                          <TableCell>
                            {format(new Date(po.orderDate), "MMM dd, yyyy")}
                          </TableCell>
                          <TableCell>
                            {po.expectedDate
                              ? format(new Date(po.expectedDate), "MMM dd, yyyy")
                              : "—"}
                          </TableCell>
                          <TableCell>{po.items.length}</TableCell>
                          <TableCell>${parseFloat(po.total.toString()).toFixed(2)}</TableCell>
                          <TableCell>
                            <Badge variant={getStatusBadgeVariant(po.status)}>
                              {getStatusLabel(po.status)}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <PermissionGuard moduleId="purchase-orders" action="view">
                                <Link href={`/dashboard/purchase-orders/${po.id}`}>
                                  <Button variant="ghost" size="icon">
                                    <IconEye className="h-4 w-4" />
                                  </Button>
                                </Link>
                              </PermissionGuard>
                              {po.status === "DRAFT" && (
                                <PermissionGuard
                                  moduleId="purchase-orders"
                                  action="update"
                                >
                                  <Link href={`/dashboard/purchase-orders/${po.id}/edit`}>
                                    <Button variant="ghost" size="icon">
                                      <IconEdit className="h-4 w-4" />
                                    </Button>
                                  </Link>
                                </PermissionGuard>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-between mt-4">
                    <p className="text-sm text-muted-foreground">
                      Page {currentPage} of {totalPages}
                    </p>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        disabled={currentPage === 1}
                      >
                        <IconChevronLeft className="h-4 w-4 mr-2" />
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        disabled={currentPage === totalPages}
                      >
                        Next
                        <IconChevronRight className="h-4 w-4 ml-2" />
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
