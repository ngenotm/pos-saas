import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { getTenantClient } from '@/lib/tenant-context'

export async function POST(request: NextRequest) {
  try {
    // Check authentication
    const session = await getServerSession(authOptions)
    if (!session?.user?.email) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { roleId, tenantId } = body

    if (!roleId || !tenantId) {
      return NextResponse.json(
        { error: 'Missing required fields: roleId and tenantId' },
        { status: 400 }
      )
    }

    // Get tenant database client
    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Verify role exists
    const role = await tenantDb.role.findUnique({
      where: { id: roleId }
    })

    if (!role) {
      return NextResponse.json(
        { error: 'Role not found' },
        { status: 404 }
      )
    }

    // Delete all existing permissions for this role
    await tenantDb.roleModule.deleteMany({
      where: { roleId }
    })

    // Get all active modules
    const modules = await tenantDb.module.findMany({
      where: { isActive: true }
    })

    // Create new permissions with all access set to false
    const newPermissions = await tenantDb.roleModule.createMany({
      data: modules.map((module: { id: string }) => ({
        roleId,
        moduleId: module.id,
        canRead: false,
        canWrite: false,
        canDelete: false
      }))
    })

    return NextResponse.json({
      success: true,
      message: `Reset ${newPermissions.count} permissions for role ${role.name}`,
      count: newPermissions.count
    })
  } catch (error) {
    console.error('Error resetting role permissions:', error)
    return NextResponse.json(
      { 
        error: 'Failed to reset permissions',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
