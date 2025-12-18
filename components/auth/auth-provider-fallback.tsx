"use client"

import { SessionProvider } from "next-auth/react"
import { ReactNode } from "react"

export function AuthProviderWithFallback({ children }: { children: ReactNode }) {
  return (
    <SessionProvider 
      refetchInterval={5 * 60} // Refetch session every 5 minutes
      refetchOnWindowFocus={true} // Refetch when window gets focus
      // Custom session fetch function with better error handling
      session={null} // Start with null to avoid initial fetch errors
    >
      {children}
    </SessionProvider>
  )
}