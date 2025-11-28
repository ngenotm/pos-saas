import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getUserTenants } from "@/lib/tenant-context"
import { redirect } from "next/navigation"
import Link from "next/link"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

export default async function SelectTenantPage() {
  const session = await getServerSession(authOptions)

  if (!session) {
    redirect("/login")
  }

  const tenants = await getUserTenants(session.user.id)

  if (tenants.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardHeader>
            <CardTitle>No Businesses Available</CardTitle>
            <CardDescription>
              You don&apos;t have access to any businesses yet.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Contact your administrator to get access or create a new business.
            </p>
            <div className="flex gap-2">
              <Link href="/" className="flex-1">
                <Button variant="outline" className="w-full">
                  Go Home
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-muted/50">
      <div className="max-w-4xl w-full">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold mb-2">Select Your Business</h1>
          <p className="text-muted-foreground">
            Choose which business you want to access
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {tenants.map((tenant) => {
            const memberRole = tenant.role || "MEMBER"
            const memberStatus = tenant.status || "PENDING"

            return (
              <Card key={tenant.id} className="hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <CardTitle className="text-lg">{tenant.name}</CardTitle>
                    <Badge variant={tenant.status === "ACTIVE" ? "default" : "secondary"}>
                      {tenant.status}
                    </Badge>
                  </div>
                  <CardDescription>
                    {tenant.subscription?.plan || 'FREE'} Plan
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Your Role:</span>
                      <Badge variant="outline">{memberRole}</Badge>
                    </div>

                    {memberStatus === "ACTIVE" ? (
                      <Link href={`/dashboard?tenant=${tenant.id}`}>
                        <Button className="w-full">
                          Access Dashboard
                        </Button>
                      </Link>
                    ) : (
                      <Button className="w-full" disabled>
                        Access Pending
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>

        <div className="text-center mt-8">
          <Link href="/">
            <Button variant="ghost">
              Back to Home
            </Button>
          </Link>
        </div>
      </div>
    </div>
  )
}
