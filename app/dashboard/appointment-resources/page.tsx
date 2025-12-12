"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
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
  IconEdit,
  IconSearch,
  IconUser,
  IconDoor,
  IconTool,
  IconCar,
} from "@tabler/icons-react"
import { toast } from "sonner"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"
import { useSelectedStore } from "@/hooks/use-selected-store"

interface Resource {
  id: string
  type: string
  name: string
  description: string | null
  employeeId: string | null
  isActive: boolean
  employee?: {
    firstName: string
    lastName: string
  } | null
}

const ResourceTypeIcons = {
  STAFF: IconUser,
  ROOM: IconDoor,
  EQUIPMENT: IconTool,
  VEHICLE: IconCar,
  OTHER: IconTool,
}

export default function AppointmentResourcesPage() {
  const selectedStoreId = useSelectedStore()
  const [resources, setResources] = useState<Resource[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [typeFilter, setTypeFilter] = useState<string>("ALL")

  useEffect(() => {
    const fetchResources = async () => {
      if (!selectedStoreId) return

      try {
        setLoading(true)
        const response = await fetch(`/api/tenant/appointment-resources?storeId=${selectedStoreId}`)
        const data = await response.json()

        if (response.ok) {
          setResources(data.resources || [])
        } else {
          toast.error(data.error || "Failed to fetch resources")
        }
      } catch (error) {
        console.error("Error fetching resources:", error)
        toast.error("Failed to fetch resources")
      } finally {
        setLoading(false)
      }
    }

    fetchResources()
  }, [selectedStoreId])

  const filteredResources = resources.filter((resource) => {
    const matchesSearch = resource.name.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesType = typeFilter === "ALL" || resource.type === typeFilter
    return matchesSearch && matchesType
  })

  if (!selectedStoreId) {
    return (
      <ModuleGuard moduleId="appointments">
        <div className="flex items-center justify-center h-96">
          <p className="text-muted-foreground">Please select a store to manage resources</p>
        </div>
      </ModuleGuard>
    )
  }

  return (
    <ModuleGuard moduleId="appointments">
      <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Appointment Resources</h1>
            <p className="text-muted-foreground">Manage staff, rooms, equipment, and vehicles</p>
          </div>
          <PermissionGuard moduleId="appointments" action="create">
            <Button asChild>
              <Link href="/dashboard/appointment-resources/new">
                <IconPlus className="mr-2 h-4 w-4" />
                New Resource
              </Link>
            </Button>
          </PermissionGuard>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Resources</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="mb-4 grid gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="search">Search</Label>
                <div className="relative">
                  <IconSearch className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="search"
                    type="text"
                    placeholder="Search by name..."
                    className="pl-8"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="typeFilter">Resource Type</Label>
                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger id="typeFilter">
                    <SelectValue placeholder="All types" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Types</SelectItem>
                    <SelectItem value="STAFF">Staff</SelectItem>
                    <SelectItem value="ROOM">Room</SelectItem>
                    <SelectItem value="EQUIPMENT">Equipment</SelectItem>
                    <SelectItem value="VEHICLE">Vehicle</SelectItem>
                    <SelectItem value="OTHER">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {loading ? (
              <div className="text-center py-8">Loading resources...</div>
            ) : filteredResources.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No resources found.
              </div>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Resource Name</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Linked Employee</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredResources.map((resource) => {
                      const Icon = ResourceTypeIcons[resource.type as keyof typeof ResourceTypeIcons] || IconTool
                      return (
                        <TableRow key={resource.id}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Icon className="h-4 w-4 text-muted-foreground" />
                              <span className="font-medium">{resource.name}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{resource.type}</Badge>
                          </TableCell>
                          <TableCell>
                            {resource.employee ? (
                              <span className="text-sm">
                                {resource.employee.firstName} {resource.employee.lastName}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </TableCell>
                          <TableCell>
                            {resource.description ? (
                              <span className="text-sm line-clamp-1">{resource.description}</span>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant={resource.isActive ? "default" : "secondary"}>
                              {resource.isActive ? "Active" : "Inactive"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <PermissionGuard moduleId="appointments" action="update">
                              <Button variant="ghost" size="sm" asChild>
                                <Link href={`/dashboard/appointment-resources/${resource.id}/edit`}>
                                  <IconEdit className="h-4 w-4" />
                                </Link>
                              </Button>
                            </PermissionGuard>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </ModuleGuard>
  )
}
