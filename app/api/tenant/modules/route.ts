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
    
    const modules = await tenantDb.module.findMany({
      orderBy: { sortOrder: 'asc' },
      include: {
        _count: {
          select: {
            roleModules: true
          }
        }
      }
    })

    return NextResponse.json({ modules })
  } catch (error) {
    console.error('Error fetching modules:', error)
    return NextResponse.json(
      { error: 'Failed to fetch modules' },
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

    const { name, displayName, description, category, sortOrder, tenantId } = await request.json()
    
    if (!tenantId || !name || !displayName) {
      return NextResponse.json(
        { error: 'Tenant ID, name, and displayName are required' },
        { status: 400 }
      )
    }

    // Get tenant database client
    const tenantDb = await getTenantClient(session.user.id, tenantId)
    
    // Check if module name already exists
    const existingModule = await tenantDb.module.findUnique({
      where: { name }
    })
    
    if (existingModule) {
      return NextResponse.json(
        { error: 'Module name already exists' },
        { status: 409 }
      )
    }

    const module = await tenantDb.module.create({
      data: {
        name,
        displayName,
        description: description || null,
        category: category || null,
        sortOrder: sortOrder || 0,
        isActive: true
      }
    })

    return NextResponse.json({ module }, { status: 201 })
  } catch (error) {
    console.error('Error creating module:', error)
    return NextResponse.json(
      { error: 'Failed to create module' },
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

    const { id, name, displayName, description, category, sortOrder, isActive, tenantId } = await request.json()
    
    if (!tenantId || !id) {
      return NextResponse.json(
        { error: 'Tenant ID and module ID are required' },
        { status: 400 }
      )
    }

    // Get tenant database client
    const tenantDb = await getTenantClient(session.user.id, tenantId)
    
    // Check if new name conflicts with existing module (except current one)
    if (name) {
      const existingModule = await tenantDb.module.findFirst({
        where: { 
          name,
          NOT: { id }
        }
      })
      
      if (existingModule) {
        return NextResponse.json(
          { error: 'Module name already exists' },
          { status: 409 }
        )
      }
    }

    const module = await tenantDb.module.update({
      where: { id },
      data: {
        ...(name && { name }),
        ...(displayName && { displayName }),
        description: description !== undefined ? description : undefined,
        category: category !== undefined ? category : undefined,
        sortOrder: sortOrder !== undefined ? sortOrder : undefined,
        isActive: isActive !== undefined ? isActive : undefined
      }
    })

    return NextResponse.json({ module })
  } catch (error) {
    console.error('Error updating module:', error)
    return NextResponse.json(
      { error: 'Failed to update module' },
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
    const moduleId = searchParams.get('id')
    const tenantId = searchParams.get('tenantId')
    
    if (!tenantId || !moduleId) {
      return NextResponse.json(
        { error: 'Tenant ID and module ID are required' },
        { status: 400 }
      )
    }

    // Get tenant database client
    const tenantDb = await getTenantClient(session.user.id, tenantId)
    
    // Check if module is used in role permissions
    const permissionCount = await tenantDb.roleModule.count({
      where: { moduleId }
    })
    
    if (permissionCount > 0) {
      return NextResponse.json(
        { error: `Cannot delete module. It is used in ${permissionCount} role permission(s).` }, 
        { status: 409 }
      )
    }

    await tenantDb.module.delete({
      where: { id: moduleId }
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting module:', error)
    return NextResponse.json(
      { error: 'Failed to delete module' },
      { status: 500 }
    )
  }
}