"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { IconChevronLeft, IconChevronRight, IconRotateClockwise } from "@tabler/icons-react"

interface Refund {
  id: string
  orderNumber: string
  refundNumber: string
  reason: string
  totalAmount: number
  refundMethod: string
  status: string
  createdAt: string
  order?: {
    orderNumber: string
    customer?: {
      firstName: string
      lastName: string
    }
  }
  items: any[]
}

export default function RefundsPage() {
  const [refunds, setRefunds] = useState<Refund[]>([])
  const [loading, setLoading] = useState(true)
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 })

  useEffect(() => {
    const fetchTenant = async () => {
      try {
        const response = await fetch("/api/tenant/current")
        if (response.ok) {
          const tenant = await response.json()
          setTenantId(tenant.id)
        }
      } catch (error) {
        toast.error("Error loading tenant information")
      }
    }
    fetchTenant()
  }, [])

  const fetchRefunds = async (page = 1) => {
    if (!tenantId) return
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: pagination.limit.toString(),
        tenantId,
      })
      const response = await fetch(`/api/tenant/refunds?${params}`)
      const data = await response.json()
      if (response.ok) {
        setRefunds(data.refunds || [])
        setPagination(data.pagination || { page: 1, limit: 10, total: 0, totalPages: 0 })
      } else {
        toast.error("Failed to load refunds")
      }
    } catch (error) {
      toast.error("Error loading refunds")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (tenantId) fetchRefunds()
  }, [tenantId])

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      PENDING: "secondary",
      COMPLETED: "default",
      REJECTED: "destructive",
    }
    return colors[status] || "secondary"
  }

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      {!tenantId ? (
        <div className="flex items-center justify-center h-[60vh]">
          <div className="text-lg font-medium">Loading information...</div>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-3xl font-bold tracking-tight">Refunds</h2>
              <p className="text-muted-foreground">
                View refund transactions history
                {pagination.total > 0 && <span className="ml-2">({pagination.total} total refunds)</span>}
              </p>
            </div>
          </div>

          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Refund #</TableHead>
                  <TableHead>Order #</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={8} className="text-center py-8">Loading...</TableCell></TableRow>
                ) : refunds.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8">
                      <div className="flex flex-col items-center gap-2">
                        <IconRotateClockwise className="h-12 w-12 text-muted-foreground" />
                        <p className="text-muted-foreground">No refunds found</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  refunds.map((refund) => (
                    <TableRow key={refund.id}>
                      <TableCell className="font-mono text-sm">{refund.refundNumber}</TableCell>
                      <TableCell className="font-mono text-sm">
                        {refund.order?.orderNumber || refund.orderNumber}
                      </TableCell>
                      <TableCell>
                        {refund.order?.customer 
                          ? `${refund.order.customer.firstName} ${refund.order.customer.lastName}`
                          : <span className="text-muted-foreground">Walk-in</span>
                        }
                      </TableCell>
                      <TableCell>{refund.reason}</TableCell>
                      <TableCell className="text-right font-medium text-red-600">
                        ${parseFloat(refund.totalAmount.toString()).toFixed(2)}
                      </TableCell>
                      <TableCell>{refund.refundMethod}</TableCell>
                      <TableCell>
                        <Badge variant={getStatusColor(refund.status) as any}>
                          {refund.status}
                        </Badge>
                      </TableCell>
                      <TableCell>{new Date(refund.createdAt).toLocaleDateString()}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Showing {(pagination.page - 1) * pagination.limit + 1} to {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} refunds
              </p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => fetchRefunds(pagination.page - 1)} disabled={pagination.page === 1}>
                  <IconChevronLeft className="h-4 w-4 mr-1" />Previous
                </Button>
                <Button variant="outline" size="sm" onClick={() => fetchRefunds(pagination.page + 1)} disabled={pagination.page === pagination.totalPages}>
                  Next<IconChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
