import { AppSidebarFallback } from "@/components/app-sidebar-safe"
import { SiteHeader } from "@/components/site-header"
import { SubscriptionBanner } from "@/components/subscription-banner"
import {
  SidebarInset,
  SidebarProvider,
} from "@/components/ui/sidebar"
import { PermissionsProvider } from "@/components/auth/PermissionsProvider"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { redirect } from "next/navigation"

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await getServerSession(authOptions)
  
  if (!session) {
    redirect("/login")
  }

  return (
    <PermissionsProvider>
      <SidebarProvider
        style={
          {
            "--sidebar-width": "calc(var(--spacing) * 72)",
            "--header-height": "calc(var(--spacing) * 12)",
          } as React.CSSProperties
        }
      >
        <AppSidebarFallback variant="inset" user={session.user} />
        <SidebarInset>
          <SiteHeader />
          <SubscriptionBanner />
          <div className="flex flex-1 flex-col">
            {children}
          </div>
        </SidebarInset>
      </SidebarProvider>
    </PermissionsProvider>
  )
}
