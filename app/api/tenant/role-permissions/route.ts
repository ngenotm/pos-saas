import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { getTenantClient } from '@/lib/tenant-context'

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const tenantId = searchParams.get('tenantId')
    const roleId = searchParams.get('roleId')
    
    if (!tenantId) {
      return NextResponse.json(
        { error: 'Tenant ID is required' },
        { status: 400 }
      )
    }

    // Get tenant database client
    const tenantDb = await getTenantClient(session.user.id, tenantId)
    
    // Get all role-module permissions, optionally filtered by roleId
    const where = roleId ? { roleId } : {}
    
    const permissions = await tenantDb.roleModule.findMany({
      where,
      include: {
        role: {
          select: {
            id: true,
            name: true,
            description: true
          }
        },
        module: {
          select: {
            id: true,
            name: true,
            displayName: true,
            category: true,
            sortOrder: true
          }
        }
      },
      orderBy: [
        { role: { name: 'asc' } },
        { module: { sortOrder: 'asc' } }
      ]
    })

    // Also get all roles and modules for creating new permissions
    const [roles, modules] = await Promise.all([
      tenantDb.role.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          description: true
        }
      }),
      tenantDb.module.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
        select: {
          id: true,
          name: true,
          displayName: true,
          category: true,
          sortOrder: true
        }
      })
    ])

    // Map database fields to frontend expected fields
    const mappedPermissions = permissions.map((perm: any) => ({
      ...perm,
      canView: perm.canRead,
      canCreate: perm.canWrite,
      canUpdate: perm.canWrite, // Map canWrite to both canCreate and canUpdate
      canDelete: perm.canDelete
      // Remove the database fields to avoid confusion
      // canRead, canWrite, canAdmin are kept internal
    }))

    return NextResponse.json({ 
      permissions: mappedPermissions, 
      roles, 
      modules 
    })
  } catch (error) {
    console.error('Error fetching role permissions:', error)
    return NextResponse.json(
      { error: 'Failed to fetch role permissions' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { roleId, moduleId, tenantId } = body
    
    // Map frontend field names to backend field names
    const canRead = body.canView || body.canRead || false
    const canWrite = body.canCreate || body.canUpdate || body.canWrite || false
    const canDelete = body.canDelete || false
    const canAdmin = body.canAdmin || false
    
    if (!tenantId || !roleId || !moduleId) {
      return NextResponse.json(
        { error: 'Tenant ID, role ID, and module ID are required' },
        { status: 400 }
      )
    }

    // Get tenant database client
    const tenantDb = await getTenantClient(session.user.id, tenantId)
    
    // Check if permission already exists
    const existingPermission = await tenantDb.roleModule.findFirst({
      where: { roleId, moduleId }
    })
    
    if (existingPermission) {
      return NextResponse.json(
        { error: 'Permission for this role-module combination already exists' },
        { status: 409 }
      )
    }

    const permission = await tenantDb.roleModule.create({
      data: {
        roleId,
        moduleId,
        canRead: canRead || false,
        canWrite: canWrite || false,
        canDelete: canDelete || false,
        canAdmin: canAdmin || false
      },
      include: {
        role: {
          select: {
            id: true,
            name: true,
            description: true
          }
        },
        module: {
          select: {
            id: true,
            name: true,
            displayName: true,
            category: true
          }
        }
      }
    })

    return NextResponse.json({ permission }, { status: 201 })
  } catch (error) {
    console.error('Error creating role permission:', error)
    return NextResponse.json(
      { error: 'Failed to create role permission' },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { id, tenantId } = body
    
    // Map frontend field names to backend field names
    const canRead = body.canView || body.canRead
    const canWrite = body.canCreate || body.canUpdate || body.canWrite
    const canDelete = body.canDelete
    const canAdmin = body.canAdmin
    
    if (!tenantId || !id) {
      return NextResponse.json(
        { error: 'Tenant ID and permission ID are required' },
        { status: 400 }
      )
    }

    // Get tenant database client
    const tenantDb = await getTenantClient(session.user.id, tenantId)

    const permission = await tenantDb.roleModule.update({
      where: { id },
      data: {
        canRead: canRead !== undefined ? canRead : undefined,
        canWrite: canWrite !== undefined ? canWrite : undefined,
        canDelete: canDelete !== undefined ? canDelete : undefined,
        canAdmin: canAdmin !== undefined ? canAdmin : undefined
      },
      include: {
        role: {
          select: {
            id: true,
            name: true,
            description: true
          }
        },
        module: {
          select: {
            id: true,
            name: true,
            displayName: true,
            category: true
          }
        }
      }
    })

    return NextResponse.json({ permission })
  } catch (error) {
    console.error('Error updating role permission:', error)
    return NextResponse.json(
      { error: 'Failed to update role permission' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const permissionId = searchParams.get('id')
    const tenantId = searchParams.get('tenantId')
    
    if (!tenantId || !permissionId) {
      return NextResponse.json(
        { error: 'Tenant ID and permission ID are required' },
        { status: 400 }
      )
    }

    // Get tenant database client
    const tenantDb = await getTenantClient(session.user.id, tenantId)

    await tenantDb.roleModule.delete({
      where: { id: permissionId }
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting role permission:', error)
    return NextResponse.json(
      { error: 'Failed to delete role permission' },
      { status: 500 }
    )
  }
}

// Bulk update permissions for multiple role-module combinations
export async function PATCH(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const { permissions, tenantId } = await request.json()
    
    if (!tenantId || !Array.isArray(permissions)) {
      return NextResponse.json(
        { error: 'Tenant ID and permissions array are required' },
        { status: 400 }
      )
    }

    // Get tenant database client
    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Map frontend field names to backend field names
    const mapPermissionFields = (perm: any) => ({
      canRead: perm.canView || perm.canRead || false,
      canWrite: perm.canCreate || perm.canUpdate || perm.canWrite || false, 
      canDelete: perm.canDelete || false,
      canAdmin: perm.canAdmin || false
    })

    // Update permissions in a transaction
    const updatedPermissions = await tenantDb.$transaction(
      permissions.map((perm: any) => {
        const mappedPerms = mapPermissionFields(perm)
        return tenantDb.roleModule.upsert({
          where: {
            roleId_moduleId: {
              roleId: perm.roleId,
              moduleId: perm.moduleId
            }
          },
          update: mappedPerms,
          create: {
            roleId: perm.roleId,
            moduleId: perm.moduleId,
            ...mappedPerms
          }
        })
      })
    )

    return NextResponse.json({ updatedPermissions })
  } catch (error) {
    console.error('Error bulk updating permissions:', error)
    return NextResponse.json(
      { error: 'Failed to bulk update permissions' },
      { status: 500 }
    )
  }
}