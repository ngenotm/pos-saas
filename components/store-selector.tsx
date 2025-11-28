"use client"

import { useEffect, useState } from "react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { IconBuilding } from "@tabler/icons-react"
import { toast } from "sonner"

interface Store {
  id: string
  name: string
  city?: string
  isActive: boolean
}

export function StoreSelector() {
  const [stores, setStores] = useState<Store[]>([])
  const [selectedStore, setSelectedStore] = useState<string>("")
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchTenant = async () => {
      try {
        const response = await fetch("/api/tenant/current")
        if (response.ok) {
          const tenant = await response.json()
          setTenantId(tenant.id)
        }
      } catch (error) {
        console.error("Error loading tenant:", error)
      }
    }
    fetchTenant()
  }, [])

  useEffect(() => {
    const fetchStores = async () => {
      if (!tenantId) return

      try {
        const response = await fetch(`/api/tenant/stores?tenantId=${tenantId}&limit=100`)
        if (response.ok) {
          const data = await response.json()
          const activeStores = data.stores.filter((store: Store) => store.isActive)
          setStores(activeStores)
          
          // Get stored selection or use first store
          const storedStoreId = localStorage.getItem("selectedStoreId")
          if (storedStoreId && activeStores.find((s: Store) => s.id === storedStoreId)) {
            setSelectedStore(storedStoreId)
          } else if (activeStores.length > 0) {
            setSelectedStore(activeStores[0].id)
            localStorage.setItem("selectedStoreId", activeStores[0].id)
          }
        }
      } catch (error) {
        console.error("Error loading stores:", error)
      } finally {
        setLoading(false)
      }
    }
    
    fetchStores()
  }, [tenantId])

  const handleStoreChange = (storeId: string) => {
    setSelectedStore(storeId)
    localStorage.setItem("selectedStoreId", storeId)
    const store = stores.find(s => s.id === storeId)
    toast.success(`Switched to ${store?.name}`)
    
    // Trigger a custom event that other components can listen to
    window.dispatchEvent(new CustomEvent("storeChanged", { detail: { storeId } }))
  }

  if (loading || stores.length === 0) {
    return null
  }

  return (
    <Select value={selectedStore} onValueChange={handleStoreChange}>
      <SelectTrigger className="w-[200px] h-9">
        <div className="flex items-center gap-2">
          <IconBuilding className="h-4 w-4" />
          <SelectValue placeholder="Select store" />
        </div>
      </SelectTrigger>
      <SelectContent>
        {stores.map((store) => (
          <SelectItem key={store.id} value={store.id}>
            <div className="flex flex-col">
              <span className="font-medium">{store.name}</span>
              {store.city && (
                <span className="text-xs text-muted-foreground">{store.city}</span>
              )}
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
