"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { toast } from "sonner"
import {
  IconArrowLeft,
  IconEdit,
  IconTrash,
  IconCreditCard,
  IconFileText,
  IconCalendar,
} from "@tabler/icons-react"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"

interface Bill {
  id: string
  billNumber: string
  billDate: string
  dueDate?: string
  referenceNumber?: string
  subtotal: number
  taxAmount: number
  total: number
  amountPaid: number
  amountDue: number
  status: string
  paymentStatus: string
  notes?: string
  createdAt: string
  updatedAt: string
  supplier: {
    id: string
    name: string
    email?: string
    phone?: string
  }
  items: Array<{
    id: string
    productId?: string
    description: string
    quantity: number
    unitPrice: number
    subtotal: number
    taxAmount: number
    total: number
    product?: {
      id: string
      name: string
      sku?: string
    }
    taxes: Array<{
      id: string
      taxId: string
      taxName: string
      taxRate: number
      taxAmount: number
    }>
  }>
  payments: Array<{
    id: string
    amount: number
    paymentDate: string
    paymentMethod?: string
    referenceNumber?: string
    notes?: string
    createdAt: string
  }>
}

export default function BillDetailPage() {
  const params = useParams()
  const router = useRouter()
  const billId = params?.id as string
  const [bill, setBill] = useState<Bill | null>(null)
  const [loading, setLoading] = useState(true)
  const [tenantId, setTenantId] = useState<string | null>(null)

  // Fetch current tenant
  useEffect(() => {
    const fetchTenant = async () => {
      try {
        const response = await fetch("/api/tenant/current")
        if (response.ok) {
          const tenant = await response.json()
          setTenantId(tenant.id)
        } else {
          toast.error("Failed to load tenant information")
        }
      } catch (error) {
        console.error("Error loading tenant:", error)
        toast.error("Error loading tenant information")
      }
    }
    fetchTenant()
  }, [])

  const fetchBill = async () => {
    if (!tenantId || !billId) return

    setLoading(true)
    try {
      const response = await fetch(`/api/tenant/bills/${billId}?tenantId=${tenantId}`)
      const data = await response.json()

      if (response.ok) {
        setBill(data.bill)
      } else {
        toast.error("Failed to load bill", {
          description: data.error,
        })
        router.push("/dashboard/bills")
      }
    } catch (error) {
      console.error("Error loading bill:", error)
      toast.error("Error loading bill")
      router.push("/dashboard/bills")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (tenantId) {
      fetchBill()
    }
  }, [tenantId, billId])

  const handleDeleteBill = async () => {
    if (!bill) return
    if (bill.status !== "DRAFT") {
      toast.error("Only draft bills can be deleted")
      return
    }
    if (!confirm(`Are you sure you want to delete bill ${bill.billNumber}?`)) {
      return
    }

    try {
      const response = await fetch(`/api/tenant/bills/${bill.id}?tenantId=${tenantId}`, {
        method: "DELETE",
      })

      if (response.ok) {
        toast.success("Bill deleted successfully")
        router.push("/dashboard/bills")
      } else {
        const result = await response.json()
        toast.error("Failed to delete bill", {
          description: result.error,
        })
      }
    } catch (error) {
      console.error("Error deleting bill:", error)
      toast.error("Error deleting bill")
    }
  }

  const getStatusBadge = (status: string) => {
    const variants: Record<string, any> = {
      DRAFT: "secondary",
      RECEIVED: "default",
      PARTIALLY_PAID: "warning",
      PAID: "success",
      OVERDUE: "destructive",
      VOID: "secondary",
      DISPUTED: "destructive",
    }
    return <Badge variant={variants[status] || "secondary"}>{status.replace(/_/g, " ")}</Badge>
  }

  const getPaymentStatusBadge = (status: string) => {
    const variants: Record<string, any> = {
      UNPAID: "secondary",
      PARTIALLY_PAID: "warning",
      PAID: "success",
      OVERDUE: "destructive",
    }
    return <Badge variant={variants[status] || "secondary"}>{status.replace(/_/g, " ")}</Badge>
  }

  if (loading) {
    return (
      <div className="container mx-auto py-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/4"></div>
          <div className="h-64 bg-gray-200 rounded"></div>
        </div>
      </div>
    )
  }

  if (!bill) {
    return null
  }

  return (
    <ModuleGuard moduleId="bills">
      <div className="container mx-auto py-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="outline" size="icon" onClick={() => router.back()}>
              <IconArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-3xl font-bold flex items-center gap-2">
                {bill.billNumber}
                {getStatusBadge(bill.status)}
                {getPaymentStatusBadge(bill.paymentStatus)}
              </h1>
              <p className="text-muted-foreground">Bill Details</p>
            </div>
          </div>
          <div className="flex gap-2">
            {bill.amountDue > 0 && bill.status !== "VOID" && (
              <PermissionGuard moduleId="bills" action="update">
                <Button onClick={() => router.push(`/dashboard/bills/${bill.id}/payment`)}>
                  <IconCreditCard className="h-4 w-4 mr-2" />
                  Record Payment
                </Button>
              </PermissionGuard>
            )}
            {bill.status === "DRAFT" && (
              <>
                <PermissionGuard moduleId="bills" action="update">
                  <Button variant="outline" onClick={() => router.push(`/dashboard/bills/${bill.id}/edit`)}>
                    <IconEdit className="h-4 w-4 mr-2" />
                    Edit
                  </Button>
                </PermissionGuard>
                <PermissionGuard moduleId="bills" action="delete">
                  <Button variant="destructive" onClick={handleDeleteBill}>
                    <IconTrash className="h-4 w-4 mr-2" />
                    Delete
                  </Button>
                </PermissionGuard>
              </>
            )}
          </div>
        </div>

        {/* Bill Information Cards */}
        <div className="grid gap-6 md:grid-cols-2">
          {/* Supplier Information */}
          <Card>
            <CardHeader>
              <CardTitle>Supplier Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div>
                <p className="text-sm font-medium">Supplier Name</p>
                <p className="text-sm text-muted-foreground">{bill.supplier.name}</p>
              </div>
              {bill.supplier.email && (
                <div>
                  <p className="text-sm font-medium">Email</p>
                  <p className="text-sm text-muted-foreground">{bill.supplier.email}</p>
                </div>
              )}
              {bill.supplier.phone && (
                <div>
                  <p className="text-sm font-medium">Phone</p>
                  <p className="text-sm text-muted-foreground">{bill.supplier.phone}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Bill Details */}
          <Card>
            <CardHeader>
              <CardTitle>Bill Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <p className="text-sm font-medium">Bill Number</p>
                  <p className="text-sm text-muted-foreground">{bill.billNumber}</p>
                </div>
                {bill.referenceNumber && (
                  <div>
                    <p className="text-sm font-medium">Reference</p>
                    <p className="text-sm text-muted-foreground">{bill.referenceNumber}</p>
                  </div>
                )}
                <div>
                  <p className="text-sm font-medium">Bill Date</p>
                  <p className="text-sm text-muted-foreground">
                    {new Date(bill.billDate).toLocaleDateString()}
                  </p>
                </div>
                {bill.dueDate && (
                  <div>
                    <p className="text-sm font-medium">Due Date</p>
                    <p className="text-sm text-muted-foreground">
                      {new Date(bill.dueDate).toLocaleDateString()}
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Line Items */}
        <Card>
          <CardHeader>
            <CardTitle>Line Items</CardTitle>
            <CardDescription>{bill.items.length} item(s)</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Quantity</TableHead>
                  <TableHead className="text-right">Unit Price</TableHead>
                  <TableHead className="text-right">Subtotal</TableHead>
                  <TableHead className="text-right">Tax</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bill.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium">{item.description}</p>
                        {item.product && (
                          <p className="text-sm text-muted-foreground">
                            {item.product.name} {item.product.sku && `(${item.product.sku})`}
                          </p>
                        )}
                        {item.taxes.length > 0 && (
                          <p className="text-xs text-muted-foreground">
                            Taxes: {item.taxes.map(t => `${t.taxName} (${t.taxRate}%)`).join(", ")}
                          </p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">{item.quantity}</TableCell>
                    <TableCell className="text-right">${parseFloat(item.unitPrice.toString()).toFixed(2)}</TableCell>
                    <TableCell className="text-right">${parseFloat(item.subtotal.toString()).toFixed(2)}</TableCell>
                    <TableCell className="text-right">${parseFloat(item.taxAmount.toString()).toFixed(2)}</TableCell>
                    <TableCell className="text-right font-medium">${parseFloat(item.total.toString()).toFixed(2)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {/* Totals */}
            <Separator className="my-4" />
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="font-medium">${parseFloat(bill.subtotal.toString()).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Tax</span>
                <span className="font-medium">${parseFloat(bill.taxAmount.toString()).toFixed(2)}</span>
              </div>
              <Separator />
              <div className="flex justify-between text-lg font-bold">
                <span>Total</span>
                <span>${parseFloat(bill.total.toString()).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Amount Paid</span>
                <span className="text-green-600 font-medium">${bill.amountPaid}</span>
              </div>
              <div className="flex justify-between text-lg font-bold">
                <span>Amount Due</span>
                <span className={bill.amountDue > 0 ? "text-destructive" : "text-green-600"}>
                  ${bill.amountDue}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Payment History */}
        {bill.payments.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Payment History</CardTitle>
              <CardDescription>{bill.payments.length} payment(s)</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead>Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {bill.payments.map((payment) => (
                    <TableRow key={payment.id}>
                      <TableCell>{new Date(payment.paymentDate).toLocaleDateString()}</TableCell>
                      <TableCell className="font-medium">${parseFloat(payment.amount.toString()).toFixed(2)}</TableCell>
                      <TableCell>{payment.paymentMethod || "-"}</TableCell>
                      <TableCell>{payment.referenceNumber || "-"}</TableCell>
                      <TableCell>{payment.notes || "-"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* Notes */}
        {bill.notes && (
          <Card>
            <CardHeader>
              <CardTitle>Notes</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{bill.notes}</p>
            </CardContent>
          </Card>
        )}
      </div>
    </ModuleGuard>
  )
}
