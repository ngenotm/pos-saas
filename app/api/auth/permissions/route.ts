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

    // Get current tenant using the tenant-context helper
    const { searchParams } = new URL(request.url)
    const tenantId = searchParams.get('tenantId')

    let currentTenantId = tenantId

    // If no tenantId provided, fetch from tenant/current endpoint
    if (!currentTenantId) {
      try {
        // Get tenant info from existing endpoint
        const tenantResponse = await fetch(`${request.nextUrl.origin}/api/tenant/current`, {
          headers: {
            'Cookie': request.headers.get('Cookie') || ''
          }
        })

        if (tenantResponse.ok) {
          const tenantData = await tenantResponse.json()
          currentTenantId = tenantData.id
        }
      } catch (error) {
        console.error('Error fetching current tenant:', error)
      }
    }

    if (!currentTenantId) {
      return NextResponse.json(
        { error: 'Tenant not found' },
        { status: 400 }
      )
    }

    // Get tenant database client
    const tenantDb = await getTenantClient(session.user.id, currentTenantId)
    
    if (!tenantDb) {
      return NextResponse.json(
        { error: 'Unable to connect to tenant database' },
        { status: 500 }
      )
    }

    // Get employee with role and permissions
    const employee = await tenantDb.employee.findFirst({
      where: {
        userId: session.user.id
      },
      include: {
        roleRef: {
          include: {
            roleModules: {
              include: {
                module: {
                  select: {
                    id: true,
                    name: true,
                    displayName: true,
                    category: true
                  }
                }
              }
            }
          }
        }
      }
    })

    if (!employee) {
      return NextResponse.json(
        { error: 'Employee not found' },
        { status: 404 }
      )
    }

    // Build permissions object using module NAME as key (not ID)
    const permissions: any = {}
    
    if (employee.roleRef && employee.roleRef.roleModules) {
      employee.roleRef.roleModules.forEach((roleModule: any) => {
        // Use module.name as the key instead of module.id
        permissions[roleModule.module.name] = {
          canView: roleModule.canRead,
          canCreate: roleModule.canWrite,
          canUpdate: roleModule.canWrite,
          canDelete: roleModule.canDelete
        }
      })
    } else {
      // If no role is assigned, provide basic view permissions for essential modules
      // This prevents the UI from completely breaking for users without roles
      console.warn('No role assigned to employee, using fallback permissions')
      permissions['dashboard'] = {
        canView: true,
        canCreate: false,
        canUpdate: false,
        canDelete: false
      }
      permissions['products'] = {
        canView: true,
        canCreate: true,
        canUpdate: true,
        canDelete: true
      }
      permissions['inventory'] = {
        canView: true,
        canCreate: true,
        canUpdate: true,
        canDelete: true
      }
      permissions['orders'] = {
        canView: true,
        canCreate: true,
        canUpdate: true,
        canDelete: true
      }
      permissions['customers'] = {
        canView: true,
        canCreate: true,
        canUpdate: true,
        canDelete: true
      }
      permissions['suppliers'] = {
        canView: true,
        canCreate: true,
        canUpdate: true,
        canDelete: false
      }
      permissions['reports'] = {
        canView: true,
        canCreate: false,
        canUpdate: false,
        canDelete: false
      }
      permissions['settings'] = {
        canView: true,
        canCreate: false,
        canUpdate: false,
        canDelete: false
      }
      permissions['user_management'] = {
        canView: true,
        canCreate: false,
        canUpdate: false,
        canDelete: false
      }
      permissions['employees'] = {
        canView: true,
        canCreate: true,
        canUpdate: true,
        canDelete: false
      }
      permissions['financial'] = {
        canView: true,
        canCreate: true,
        canUpdate: true,
        canDelete: false
      }
      permissions['promotions'] = {
        canView: true,
        canCreate: true,
        canUpdate: true,
        canDelete: true
      }
      permissions['sync'] = {
        canView: true,
        canCreate: false,
        canUpdate: false,
        canDelete: false
      }
      permissions['invoices'] = {
        canView: true,
        canCreate: true,
        canUpdate: true,
        canDelete: true
      }
    }

    // Build user permissions response
    const userPermissions = {
      roleId: employee.roleId || employee.roleRef?.id || 'no-role',
      roleName: employee.roleRef?.name || employee.role || 'No Role Assigned',
      permissions
    }

    console.log('User permissions fetched:', userPermissions)
    
    return NextResponse.json({
      success: true,
      permissions: userPermissions
    })

  } catch (error) {
    console.error('Error fetching user permissions:', error)
    return NextResponse.json(
      { error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}