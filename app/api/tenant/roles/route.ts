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
    
    if (!tenantId) {
      return NextResponse.json(
        { error: 'Tenant ID is required' },
        { status: 400 }
      )
    }

    // Get tenant database client
    const tenantDb = await getTenantClient(session.user.id, tenantId)
    
    const roles = await tenantDb.role.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: {
            roleModules: true,
            employees: true
          }
        }
      }
    })

    return NextResponse.json({ roles })
  } catch (error) {
    console.error('Error fetching roles:', error)
    return NextResponse.json(
      { error: 'Failed to fetch roles' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { name, description, isDefault, tenantId } = await request.json()
    
    if (!tenantId || !name) {
      return NextResponse.json({ error: 'Tenant ID and name required' }, { status: 400 })
    }

    // Get tenant info to get database URL
    const { mainPrisma } = await import('@/lib/prisma-main')
    const tenant = await mainPrisma.tenant.findUnique({
      where: { id: tenantId },
      select: { databaseUrl: true }
    })

    if (!tenant?.databaseUrl) {
      return NextResponse.json({ error: 'Tenant database not found' }, { status: 404 })
    }

    const prisma = await getTenantClient(tenant.databaseUrl, tenantId)
    
    // Check if role already exists
    const existingRole = await prisma.role.findUnique({
      where: { name }
    })
    
    if (existingRole) {
      return NextResponse.json({ error: 'Role name already exists' }, { status: 409 })
    }

    const role = await prisma.role.create({
      data: {
        name,
        description: description || null,
        isDefault: isDefault || false,
        isActive: true
      }
    })

    return NextResponse.json({ role }, { status: 201 })
  } catch (error) {
    console.error('Error creating role:', error)
    return NextResponse.json(
      { error: 'Failed to create role' },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id, name, description, isDefault, isActive, tenantId } = await request.json()
    
    if (!tenantId || !id) {
      return NextResponse.json({ error: 'Tenant ID and role ID required' }, { status: 400 })
    }

    // Get tenant info to get database URL
    const { mainPrisma } = await import('@/lib/prisma-main')
    const tenant = await mainPrisma.tenant.findUnique({
      where: { id: tenantId },
      select: { databaseUrl: true }
    })

    if (!tenant?.databaseUrl) {
      return NextResponse.json({ error: 'Tenant database not found' }, { status: 404 })
    }

    const prisma = await getTenantClient(tenant.databaseUrl, tenantId)
    
    // Check if new name conflicts with existing role (except current one)
    if (name) {
      const existingRole = await prisma.role.findFirst({
        where: { 
          name,
          NOT: { id }
        }
      })
      
      if (existingRole) {
        return NextResponse.json({ error: 'Role name already exists' }, { status: 409 })
      }
    }

    const role = await prisma.role.update({
      where: { id },
      data: {
        ...(name && { name }),
        description: description !== undefined ? description : undefined,
        isDefault: isDefault !== undefined ? isDefault : undefined,
        isActive: isActive !== undefined ? isActive : undefined
      }
    })

    return NextResponse.json({ role })
  } catch (error) {
    console.error('Error updating role:', error)
    return NextResponse.json(
      { error: 'Failed to update role' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const roleId = searchParams.get('id')
    const tenantId = searchParams.get('tenantId')
    
    if (!tenantId || !roleId) {
      return NextResponse.json({ error: 'Tenant ID and role ID required' }, { status: 400 })
    }

    // Get tenant info to get database URL
    const { mainPrisma } = await import('@/lib/prisma-main')
    const tenant = await mainPrisma.tenant.findUnique({
      where: { id: tenantId },
      select: { databaseUrl: true }
    })

    if (!tenant?.databaseUrl) {
      return NextResponse.json({ error: 'Tenant database not found' }, { status: 404 })
    }

    const prisma = await getTenantClient(tenant.databaseUrl, tenantId)
    
    // Check if role is used by employees  
    const role = await prisma.role.findUnique({
      where: { id: roleId },
      select: { name: true }
    })
    
    if (!role) {
      return NextResponse.json({ error: 'Role not found' }, { status: 404 })
    }

    const employeeCount = await prisma.employee.count({
      where: { role: role.name }
    })
    
    if (employeeCount > 0) {
      return NextResponse.json(
        { error: `Cannot delete role. It is assigned to ${employeeCount} employee(s).` }, 
        { status: 409 }
      )
    }

    // Delete role and its permissions
    await prisma.roleModule.deleteMany({
      where: { roleId }
    })
    
    await prisma.role.delete({
      where: { id: roleId }
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting role:', error)
    return NextResponse.json(
      { error: 'Failed to delete role' },
      { status: 500 }
    )
  }
}