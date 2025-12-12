"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"
import { IconPlus, IconSearch, IconEdit, IconTrash, IconChevronLeft, IconChevronRight, IconX, IconStar } from "@tabler/icons-react"

interface LoyaltyTier {
  id: string
  name: string
  description?: string
  minPoints: number
  minSpent?: number
  minVisits?: number
  pointsMultiplier: number
  discountPercent: number
  color: string
  icon?: string
  sortOrder: number
  isActive: boolean
}

export default function LoyaltyTiersPage() {
  const [tiers, setTiers] = useState<LoyaltyTier[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 })
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [editingTier, setEditingTier] = useState<LoyaltyTier | null>(null)
  const [formData, setFormData] = useState({
    name: "", description: "", minPoints: "", minSpent: "", minVisits: "",
    pointsMultiplier: "1.0", discountPercent: "0", color: "#000000", sortOrder: "0", isActive: true,
  })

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

  const fetchTiers = async (page = 1) => {
    if (!tenantId) return
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: page.toString(), limit: pagination.limit.toString(), search, tenantId,
      })
      const response = await fetch(`/api/tenant/loyalty-tiers?${params}`)
      const data = await response.json()
      if (response.ok) {
        setTiers(data.tiers || [])
        setPagination(data.pagination || { page: 1, limit: 10, total: 0, totalPages: 0 })
      } else {
        toast.error("Failed to load loyalty tiers")
      }
    } catch (error) {
      toast.error("Error loading loyalty tiers")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (tenantId) fetchTiers()
  }, [tenantId])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!tenantId) return
    try {
      const payload = {
        tenantId,
        name: formData.name,
        description: formData.description || null,
        minPoints: parseInt(formData.minPoints) || 0,
        minSpent: formData.minSpent ? parseFloat(formData.minSpent) : null,
        minVisits: formData.minVisits ? parseInt(formData.minVisits) : null,
        pointsMultiplier: parseFloat(formData.pointsMultiplier),
        discountPercent: parseFloat(formData.discountPercent),
        color: formData.color,
        sortOrder: parseInt(formData.sortOrder),
        isActive: formData.isActive,
      }
      const url = editingTier
        ? `/api/tenant/loyalty-tiers/${editingTier.id}?tenantId=${tenantId}`
        : `/api/tenant/loyalty-tiers`
      const response = await fetch(url, {
        method: editingTier ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      if (response.ok) {
        toast.success(editingTier ? "Tier updated" : "Tier created")
        setIsCreateDialogOpen(false)
        setEditingTier(null)
        setFormData({ name: "", description: "", minPoints: "", minSpent: "", minVisits: "", pointsMultiplier: "1.0", discountPercent: "0", color: "#000000", sortOrder: "0", isActive: true })
        fetchTiers(pagination.page)
      } else {
        const data = await response.json()
        toast.error("Failed to save tier", { description: data.error })
      }
    } catch (error) {
      toast.error("Error saving tier")
    }
  }

  const handleDelete = async (id: string) => {
    if (!tenantId || !confirm("Are you sure?")) return
    try {
      const response = await fetch(`/api/tenant/loyalty-tiers/${id}?tenantId=${tenantId}`, { method: "DELETE" })
      if (response.ok) {
        toast.success("Tier deleted")
        fetchTiers(pagination.page)
      } else {
        toast.error("Failed to delete tier")
      }
    } catch (error) {
      toast.error("Error deleting tier")
    }
  }

  const handleEdit = (tier: LoyaltyTier) => {
    setEditingTier(tier)
    setFormData({
      name: tier.name, description: tier.description || "", minPoints: tier.minPoints.toString(),
      minSpent: tier.minSpent?.toString() || "", minVisits: tier.minVisits?.toString() || "",
      pointsMultiplier: tier.pointsMultiplier.toString(), discountPercent: tier.discountPercent.toString(),
      color: tier.color, sortOrder: tier.sortOrder.toString(), isActive: tier.isActive,
    })
    setIsCreateDialogOpen(true)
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
              <h2 className="text-3xl font-bold tracking-tight">Loyalty Tiers</h2>
              <p className="text-muted-foreground">
                Manage customer loyalty tiers and rewards
                {pagination.total > 0 && <span className="ml-2">({pagination.total} total tiers)</span>}
              </p>
            </div>
            <Dialog open={isCreateDialogOpen} onOpenChange={(open) => { setIsCreateDialogOpen(open); if (!open) { setEditingTier(null); setFormData({ name: "", description: "", minPoints: "", minSpent: "", minVisits: "", pointsMultiplier: "1.0", discountPercent: "0", color: "#000000", sortOrder: "0", isActive: true }) }}}>
              <DialogTrigger asChild>
                <Button disabled={!tenantId}>
                  <IconPlus className="mr-2 h-4 w-4" />Add Tier
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>{editingTier ? "Edit" : "Create"} Loyalty Tier</DialogTitle>
                  <DialogDescription>{editingTier ? "Update" : "Add new"} loyalty tier</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSave} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="name">Name *</Label>
                      <Input id="name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="color">Color</Label>
                      <Input id="color" type="color" value={formData.color} onChange={(e) => setFormData({ ...formData, color: e.target.value })} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="description">Description</Label>
                    <Input id="description" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} />
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="minPoints">Min Points *</Label>
                      <Input id="minPoints" type="number" value={formData.minPoints} onChange={(e) => setFormData({ ...formData, minPoints: e.target.value })} required />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="minSpent">Min Spent</Label>
                      <Input id="minSpent" type="number" step="0.01" value={formData.minSpent} onChange={(e) => setFormData({ ...formData, minSpent: e.target.value })} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="minVisits">Min Visits</Label>
                      <Input id="minVisits" type="number" value={formData.minVisits} onChange={(e) => setFormData({ ...formData, minVisits: e.target.value })} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="pointsMultiplier">Points Multiplier</Label>
                      <Input id="pointsMultiplier" type="number" step="0.01" value={formData.pointsMultiplier} onChange={(e) => setFormData({ ...formData, pointsMultiplier: e.target.value })} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="discountPercent">Discount %</Label>
                      <Input id="discountPercent" type="number" step="0.01" value={formData.discountPercent} onChange={(e) => setFormData({ ...formData, discountPercent: e.target.value })} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="sortOrder">Sort Order</Label>
                    <Input id="sortOrder" type="number" value={formData.sortOrder} onChange={(e) => setFormData({ ...formData, sortOrder: e.target.value })} />
                  </div>
                  <div className="flex items-center gap-2">
                    <input type="checkbox" id="isActive" checked={formData.isActive} onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })} />
                    <Label htmlFor="isActive">Active</Label>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setIsCreateDialogOpen(false)}>Cancel</Button>
                    <Button type="submit">{editingTier ? "Update" : "Create"} Tier</Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>

          <div className="flex items-center gap-2">
            <form onSubmit={(e) => { e.preventDefault(); fetchTiers(1) }} className="flex gap-2 flex-1">
              <div className="relative flex-1 max-w-md">
                <IconSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input placeholder="Search tiers..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
              </div>
            </form>
            {search && <Button variant="ghost" size="icon" onClick={() => setSearch("")} title="Clear"><IconX className="h-4 w-4" /></Button>}
          </div>

          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Min Points</TableHead>
                  <TableHead>Points Multiplier</TableHead>
                  <TableHead>Discount %</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-8">Loading...</TableCell></TableRow>
                ) : tiers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8">
                      <div className="flex flex-col items-center gap-2">
                        <IconStar className="h-12 w-12 text-muted-foreground" />
                        <p className="text-muted-foreground">No loyalty tiers found</p>
                        <Button variant="outline" onClick={() => setIsCreateDialogOpen(true)}>
                          <IconPlus className="mr-2 h-4 w-4" />Add Your First Tier
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  tiers.map((tier) => (
                    <TableRow key={tier.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="w-4 h-4 rounded" style={{ backgroundColor: tier.color }} />
                          <span className="font-medium">{tier.name}</span>
                        </div>
                      </TableCell>
                      <TableCell>{tier.minPoints}</TableCell>
                      <TableCell>{tier.pointsMultiplier}x</TableCell>
                      <TableCell>{tier.discountPercent}%</TableCell>
                      <TableCell>
                        <Badge variant={tier.isActive ? "default" : "secondary"}>
                          {tier.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="ghost" size="icon" onClick={() => handleEdit(tier)}>
                            <IconEdit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDelete(tier.id)}>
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

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Showing {(pagination.page - 1) * pagination.limit + 1} to {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} tiers
              </p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => fetchTiers(pagination.page - 1)} disabled={pagination.page === 1}>
                  <IconChevronLeft className="h-4 w-4 mr-1" />Previous
                </Button>
                <Button variant="outline" size="sm" onClick={() => fetchTiers(pagination.page + 1)} disabled={pagination.page === pagination.totalPages}>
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
