import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import mainPrisma from "@/lib/prisma-main"

export default async function AdminDashboard() {
  const stats = await Promise.all([
    mainPrisma.tenant.count(),
    mainPrisma.tenant.count({ where: { status: "ACTIVE" } }),
    mainPrisma.user.count(),
    mainPrisma.subscription.count({ where: { status: "ACTIVE" } }),
  ])

  const [totalTenants, activeTenants, totalUsers, activeSubscriptions] = stats

  return (
    <div className="@container/main flex flex-1 flex-col gap-2">
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        {/* Header */}
        <div className="px-4 lg:px-6">
          <h1 className="text-3xl font-bold">Admin Dashboard</h1>
          <p className="text-muted-foreground">
            Overview of your SaaS platform
          </p>
        </div>

        {/* Stats Cards */}
        <div className="grid gap-4 px-4 md:grid-cols-2 lg:grid-cols-4 lg:px-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Total Tenants
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalTenants}</div>
              <p className="text-xs text-muted-foreground">
                {activeTenants} active
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Total Users
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalUsers}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Active Subscriptions
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{activeSubscriptions}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Revenue (MRR)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">$0</div>
              <p className="text-xs text-muted-foreground">
                Coming soon
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Quick Links */}
        <div className="grid gap-4 px-4 md:grid-cols-2 lg:px-6">
          <Card>
            <CardHeader>
              <CardTitle>Manage Tenants</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-4">
                View and manage all tenant organizations
              </p>
              <a
                href="/admin/tenants"
                className="text-sm font-medium text-primary hover:underline"
              >
                Go to Tenants →
              </a>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Manage Users</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-4">
                View and manage all platform users
              </p>
              <a
                href="/admin/users"
                className="text-sm font-medium text-primary hover:underline"
              >
                Go to Users →
              </a>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
