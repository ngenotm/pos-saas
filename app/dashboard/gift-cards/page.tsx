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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"
import { 
  IconPlus, 
  IconSearch, 
  IconEdit, 
  IconTrash,
  IconChevronLeft,
  IconChevronRight,
  IconEye,
  IconX,
  IconGift,
} from "@tabler/icons-react"

interface GiftCard {
  id: string
  cardNumber: string
  pin?: string
  initialBalance: number
  currentBalance: number
  customerId?: string
  recipientName?: string
  recipientEmail?: string
  senderName?: string
  message?: string
  status: string
  issuedDate: string
  activatedDate?: string
  expiryDate?: string
  notes?: string
  customer?: {
    id: string
    firstName: string
    lastName: string
    email?: string
  }
  transactions?: any[]
}

interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

export default function GiftCardsPage() {
  const [giftCards, setGiftCards] = useState<GiftCard[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  })
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [editingGiftCard, setEditingGiftCard] = useState<GiftCard | null>(null)
  const [selectedGiftCard, setSelectedGiftCard] = useState<GiftCard | null>(null)
  const [isDetailsDialogOpen, setIsDetailsDialogOpen] = useState(false)

  // Form state
  const [formData, setFormData] = useState({
    recipientName: "",
    recipientEmail: "",
    senderName: "",
    initialBalance: "",
    expiryDate: "",
    message: "",
    notes: "",
  })

  // Fetch current tenant
  useEffect(() => {
    const fetchTenant = async () => {
      try {
        const response = await fetch("/api/tenant/current")
        if (response.ok) {
          const tenant = await response.json()
          setTenantId(tenant.id)
        } else if (response.status === 404) {
          toast.error("No Store Found", {
            description: "Please create a store first."
          })
          setTimeout(() => window.location.href = "/signup", 2000)
        }
      } catch (error) {
        console.error("Error loading tenant:", error)
        toast.error("Error loading tenant information")
      }
    }
    fetchTenant()
  }, [])

  const fetchGiftCards = async (page = 1, searchQuery = search) => {
    if (!tenantId) return
    
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: pagination.limit.toString(),
        search: searchQuery,
        tenantId: tenantId,
      })

      if (statusFilter) params.append("status", statusFilter)

      const response = await fetch(`/api/tenant/gift-cards?${params}`)
      const data = await response.json()

      if (response.ok) {
        setGiftCards(data.giftCards || [])
        setPagination(data.pagination || {
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 0,
        })
      } else {
        toast.error("Failed to load gift cards", {
          description: data.error || "Unknown error",
        })
      }
    } catch (error) {
      console.error("Error loading gift cards:", error)
      toast.error("Error loading gift cards")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (tenantId) {
      fetchGiftCards()
    }
  }, [tenantId, statusFilter])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    fetchGiftCards(1, search)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!tenantId) return

    try {
      const payload = {
        tenantId,
        recipientName: formData.recipientName,
        recipientEmail: formData.recipientEmail,
        senderName: formData.senderName,
        initialBalance: parseFloat(formData.initialBalance),
        expiryDate: formData.expiryDate ? new Date(formData.expiryDate).toISOString() : null,
        message: formData.message || null,
        notes: formData.notes || null,
        status: "INACTIVE",
      }

      const url = editingGiftCard
        ? `/api/tenant/gift-cards/${editingGiftCard.id}?tenantId=${tenantId}`
        : `/api/tenant/gift-cards`

      const response = await fetch(url, {
        method: editingGiftCard ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      if (response.ok) {
        toast.success(editingGiftCard ? "Gift card updated" : "Gift card created")
        setIsCreateDialogOpen(false)
        setEditingGiftCard(null)
        setFormData({
          recipientName: "",
          recipientEmail: "",
          senderName: "",
          initialBalance: "",
          expiryDate: "",
          message: "",
          notes: "",
        })
        fetchGiftCards(pagination.page)
      } else {
        const data = await response.json()
        toast.error("Failed to save gift card", {
          description: data.error,
        })
      }
    } catch (error) {
      toast.error("Error saving gift card")
    }
  }

  const handleDelete = async (id: string) => {
    if (!tenantId) return
    
    if (!confirm("Are you sure you want to delete this gift card?")) {
      return
    }

    try {
      const response = await fetch(
        `/api/tenant/gift-cards/${id}?tenantId=${tenantId}`,
        { method: "DELETE" }
      )

      if (response.ok) {
        toast.success("Gift card deleted successfully")
        fetchGiftCards(pagination.page)
      } else {
        const data = await response.json()
        toast.error("Failed to delete gift card", {
          description: data.error,
        })
      }
    } catch (error) {
      toast.error("Error deleting gift card")
    }
  }

  const handleEdit = (giftCard: GiftCard) => {
    setEditingGiftCard(giftCard)
    setFormData({
      recipientName: giftCard.recipientName || "",
      recipientEmail: giftCard.recipientEmail || "",
      senderName: giftCard.senderName || "",
      initialBalance: giftCard.initialBalance.toString(),
      expiryDate: giftCard.expiryDate ? new Date(giftCard.expiryDate).toISOString().split('T')[0] : "",
      message: giftCard.message || "",
      notes: giftCard.notes || "",
    })
    setIsCreateDialogOpen(true)
  }

  const viewDetails = async (giftCard: GiftCard) => {
    try {
      const response = await fetch(`/api/tenant/gift-cards/${giftCard.id}?tenantId=${tenantId}`)
      if (response.ok) {
        const fullGiftCard = await response.json()
        setSelectedGiftCard(fullGiftCard)
        setIsDetailsDialogOpen(true)
      } else {
        toast.error("Failed to load gift card details")
      }
    } catch (error) {
      toast.error("Error loading gift card details")
    }
  }

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      ACTIVE: "default",
      INACTIVE: "secondary",
      EXPIRED: "destructive",
      DEPLETED: "secondary",
      CANCELLED: "destructive",
    }
    return colors[status] || "secondary"
  }

  const clearFilters = () => {
    setSearch("")
    setStatusFilter("")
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
              <h2 className="text-3xl font-bold tracking-tight">Gift Cards</h2>
              <p className="text-muted-foreground">
                Manage your gift cards and balances
                {pagination.total > 0 && (
                  <span className="ml-2">
                    ({pagination.total} total cards)
                  </span>
                )}
              </p>
            </div>
            <Dialog 
              open={isCreateDialogOpen} 
              onOpenChange={(open) => {
                setIsCreateDialogOpen(open)
                if (!open) {
                  setEditingGiftCard(null)
                  setFormData({
                    recipientName: "",
                    recipientEmail: "",
                    senderName: "",
                    initialBalance: "",
                    expiryDate: "",
                    message: "",
                    notes: "",
                  })
                }
              }}
            >
              <DialogTrigger asChild>
                <Button disabled={!tenantId}>
                  <IconPlus className="mr-2 h-4 w-4" />
                  Add Gift Card
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>
                    {editingGiftCard ? "Edit Gift Card" : "Create New Gift Card"}
                  </DialogTitle>
                  <DialogDescription>
                    {editingGiftCard 
                      ? "Update gift card information"
                      : "Add a new gift card to your system"
                    }
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSave} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="recipientName">Recipient Name</Label>
                      <Input
                        id="recipientName"
                        value={formData.recipientName}
                        onChange={(e) => setFormData({ ...formData, recipientName: e.target.value })}
                        placeholder="Enter recipient name"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="recipientEmail">Recipient Email</Label>
                      <Input
                        id="recipientEmail"
                        type="email"
                        value={formData.recipientEmail}
                        onChange={(e) => setFormData({ ...formData, recipientEmail: e.target.value })}
                        placeholder="Enter recipient email"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="senderName">Sender Name</Label>
                      <Input
                        id="senderName"
                        value={formData.senderName}
                        onChange={(e) => setFormData({ ...formData, senderName: e.target.value })}
                        placeholder="Enter sender name"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="initialBalance">Initial Balance *</Label>
                      <Input
                        id="initialBalance"
                        type="number"
                        step="0.01"
                        value={formData.initialBalance}
                        onChange={(e) => setFormData({ ...formData, initialBalance: e.target.value })}
                        placeholder="0.00"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="expiryDate">Expiry Date</Label>
                    <Input
                      id="expiryDate"
                      type="date"
                      value={formData.expiryDate}
                      onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="message">Message</Label>
                    <Input
                      id="message"
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      placeholder="Enter a gift message"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="notes">Notes</Label>
                    <Input
                      id="notes"
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      placeholder="Internal notes"
                    />
                  </div>

                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsCreateDialogOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button type="submit">
                      {editingGiftCard ? "Update" : "Create"} Gift Card
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>

          <div className="flex items-center gap-2">
            <form onSubmit={handleSearch} className="flex gap-2 flex-1">
              <div className="relative flex-1 max-w-md">
                <IconSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search by card number, recipient..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
            </form>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value=" ">All Status</SelectItem>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="INACTIVE">Inactive</SelectItem>
                <SelectItem value="EXPIRED">Expired</SelectItem>
                <SelectItem value="DEPLETED">Depleted</SelectItem>
                <SelectItem value="CANCELLED">Cancelled</SelectItem>
              </SelectContent>
            </Select>

            {(search || statusFilter) && (
              <Button
                variant="ghost"
                size="icon"
                onClick={clearFilters}
                title="Clear all filters"
              >
                <IconX className="h-4 w-4" />
              </Button>
            )}
          </div>

          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Card Number</TableHead>
                  <TableHead>Recipient</TableHead>
                  <TableHead className="text-right">Initial Balance</TableHead>
                  <TableHead className="text-right">Current Balance</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Issued Date</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8">
                      Loading...
                    </TableCell>
                  </TableRow>
                ) : giftCards.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8">
                      <div className="flex flex-col items-center gap-2">
                        <IconGift className="h-12 w-12 text-muted-foreground" />
                        <p className="text-muted-foreground">No gift cards found</p>
                        <Button
                          variant="outline"
                          onClick={() => setIsCreateDialogOpen(true)}
                        >
                          <IconPlus className="mr-2 h-4 w-4" />
                          Add Your First Gift Card
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  giftCards.map((giftCard) => (
                    <TableRow key={giftCard.id}>
                      <TableCell className="font-mono text-sm">
                        {giftCard.cardNumber}
                      </TableCell>
                      <TableCell>
                        {giftCard.recipientName || (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        ${parseFloat(giftCard.initialBalance.toString()).toFixed(2)}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        ${parseFloat(giftCard.currentBalance.toString()).toFixed(2)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={getStatusColor(giftCard.status) as any}>
                          {giftCard.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {new Date(giftCard.issuedDate).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => viewDetails(giftCard)}
                            title="View Details"
                          >
                            <IconEye className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={!tenantId}
                            onClick={() => handleEdit(giftCard)}
                          >
                            <IconEdit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={!tenantId}
                            onClick={() => handleDelete(giftCard.id)}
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
                {pagination.total} gift cards
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fetchGiftCards(pagination.page - 1)}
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
                          onClick={() => fetchGiftCards(page)}
                        >
                          {page}
                        </Button>
                      </div>
                    ))}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fetchGiftCards(pagination.page + 1)}
                  disabled={pagination.page === pagination.totalPages}
                >
                  Next
                  <IconChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </div>
          )}

          {/* Details Dialog */}
          <Dialog open={isDetailsDialogOpen} onOpenChange={setIsDetailsDialogOpen}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Gift Card Details</DialogTitle>
                <DialogDescription>
                  Card #{selectedGiftCard?.cardNumber}
                </DialogDescription>
              </DialogHeader>
              {selectedGiftCard && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-muted-foreground">Card Number</p>
                      <p className="font-mono font-medium">{selectedGiftCard.cardNumber}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Status</p>
                      <Badge variant={getStatusColor(selectedGiftCard.status) as any}>
                        {selectedGiftCard.status}
                      </Badge>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Initial Balance</p>
                      <p className="font-medium">${parseFloat(selectedGiftCard.initialBalance.toString()).toFixed(2)}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Current Balance</p>
                      <p className="font-medium text-lg">${parseFloat(selectedGiftCard.currentBalance.toString()).toFixed(2)}</p>
                    </div>
                  </div>

                  {(selectedGiftCard.recipientName || selectedGiftCard.senderName) && (
                    <div className="border-t pt-4">
                      <h3 className="font-semibold mb-2">Gift Information</h3>
                      <div className="grid grid-cols-2 gap-4">
                        {selectedGiftCard.recipientName && (
                          <div>
                            <p className="text-sm text-muted-foreground">Recipient</p>
                            <p>{selectedGiftCard.recipientName}</p>
                          </div>
                        )}
                        {selectedGiftCard.senderName && (
                          <div>
                            <p className="text-sm text-muted-foreground">From</p>
                            <p>{selectedGiftCard.senderName}</p>
                          </div>
                        )}
                      </div>
                      {selectedGiftCard.message && (
                        <div className="mt-3">
                          <p className="text-sm text-muted-foreground">Message</p>
                          <p className="italic">{selectedGiftCard.message}</p>
                        </div>
                      )}
                    </div>
                  )}

                  {selectedGiftCard.transactions && selectedGiftCard.transactions.length > 0 && (
                    <div className="border-t pt-4">
                      <h3 className="font-semibold mb-2">Transaction History</h3>
                      <div className="space-y-2">
                        {selectedGiftCard.transactions.map((transaction: any) => (
                          <div key={transaction.id} className="flex justify-between items-center border-b pb-2">
                            <div>
                              <p className="font-medium">{transaction.type}</p>
                              <p className="text-sm text-muted-foreground">
                                {new Date(transaction.createdAt).toLocaleString()}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className={`font-medium ${
                                transaction.type === 'REDEEM' ? 'text-red-600' : 'text-green-600'
                              }`}>
                                {transaction.type === 'REDEEM' ? '-' : '+'}${Math.abs(parseFloat(transaction.amount.toString())).toFixed(2)}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                Balance: ${parseFloat(transaction.balanceAfter.toString()).toFixed(2)}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  )
}
