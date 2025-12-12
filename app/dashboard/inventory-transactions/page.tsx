"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { IconChevronLeft, IconChevronRight, IconPackage } from "@tabler/icons-react"

interface InventoryTransaction {
  id: string
  productId: string
  storeId: string
  type: string
  quantity: number
  reason?: string
  reference?: string
  createdAt: string
  product?: {
    name: string
    sku: string
  }
  store?: {
    name: string
  }
}

export default function InventoryTransactionsPage() {
  const [transactions, setTransactions] = useState<InventoryTransaction[]>([])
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

  const fetchTransactions = async (page = 1) => {
    if (!tenantId) return
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: pagination.limit.toString(),
        tenantId,
      })
      const response = await fetch(`/api/tenant/inventory-transactions?${params}`)
      const data = await response.json()
      if (response.ok) {
        setTransactions(data.transactions || [])
        setPagination(data.pagination || { page: 1, limit: 10, total: 0, totalPages: 0 })
      } else {
        toast.error("Failed to load inventory transactions")
      }
    } catch (error) {
      toast.error("Error loading inventory transactions")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (tenantId) fetchTransactions()
  }, [tenantId])

  const getTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      IN: "default",
      OUT: "destructive",
      ADJUSTMENT: "secondary",
      TRANSFER: "default",
    }
    return colors[type] || "secondary"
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
              <h2 className="text-3xl font-bold tracking-tight">Inventory Transactions</h2>
              <p className="text-muted-foreground">
                View inventory movement history
                {pagination.total > 0 && <span className="ml-2">({pagination.total} total transactions)</span>}
              </p>
            </div>
          </div>

          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Store</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Quantity</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={7} className="text-center py-8">Loading...</TableCell></TableRow>
                ) : transactions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8">
                      <div className="flex flex-col items-center gap-2">
                        <IconPackage className="h-12 w-12 text-muted-foreground" />
                        <p className="text-muted-foreground">No inventory transactions found</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  transactions.map((transaction) => (
                    <TableRow key={transaction.id}>
                      <TableCell>
                        <div className="font-medium">{transaction.product?.name}</div>
                        <div className="text-sm text-muted-foreground">SKU: {transaction.product?.sku}</div>
                      </TableCell>
                      <TableCell>{transaction.store?.name}</TableCell>
                      <TableCell>
                        <Badge variant={getTypeColor(transaction.type) as any}>
                          {transaction.type}
                        </Badge>
                      </TableCell>
                      <TableCell className={`text-right font-medium ${
                        transaction.type === 'IN' ? 'text-green-600' : 
                        transaction.type === 'OUT' ? 'text-red-600' : ''
                      }`}>
                        {transaction.type === 'IN' ? '+' : transaction.type === 'OUT' ? '-' : ''}
                        {Math.abs(transaction.quantity)}
                      </TableCell>
                      <TableCell>{transaction.reason || <span className="text-muted-foreground">-</span>}</TableCell>
                      <TableCell className="font-mono text-sm">
                        {transaction.reference || <span className="text-muted-foreground">-</span>}
                      </TableCell>
                      <TableCell>{new Date(transaction.createdAt).toLocaleDateString()}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Showing {(pagination.page - 1) * pagination.limit + 1} to {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} transactions
              </p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => fetchTransactions(pagination.page - 1)} disabled={pagination.page === 1}>
                  <IconChevronLeft className="h-4 w-4 mr-1" />Previous
                </Button>
                <Button variant="outline" size="sm" onClick={() => fetchTransactions(pagination.page + 1)} disabled={pagination.page === pagination.totalPages}>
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
