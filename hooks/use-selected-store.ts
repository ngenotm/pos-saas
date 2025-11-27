"use client"

import { useState, useEffect } from "react"

export function useSelectedStore() {
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null)

  useEffect(() => {
    // Get initial value from localStorage
    const storedStoreId = localStorage.getItem("selectedStoreId")
    setSelectedStoreId(storedStoreId)

    // Listen for store changes
    const handleStoreChange = (event: CustomEvent<{ storeId: string }>) => {
      setSelectedStoreId(event.detail.storeId)
    }

    window.addEventListener("storeChanged", handleStoreChange as EventListener)

    return () => {
      window.removeEventListener("storeChanged", handleStoreChange as EventListener)
    }
  }, [])

  return selectedStoreId
}
