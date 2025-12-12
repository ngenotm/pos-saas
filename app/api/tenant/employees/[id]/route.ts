import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { getTenantClient } from '@/lib/tenant-context'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const tenantId = session.user.tenantId
    
    if (!tenantId) {
      return NextResponse.json(
        { error: 'No tenant selected' },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    const employee = await tenantDb.employee.findUnique({
      where: { id: (await params).id },
      include: {
        roleRef: {
          select: {
            id: true,
            name: true,
            description: true,
          },
        },
      },
    })

    if (!employee) {
      return NextResponse.json(
        { error: 'Employee not found' },
        { status: 404 }
      )
    }

    // Fetch allowed stores if employee has any
    let allowedStores: { id: string; name: string; city: string | null }[] = []
    if (employee.allowedStoreIds && employee.allowedStoreIds.length > 0) {
      allowedStores = await tenantDb.store.findMany({
        where: {
          id: {
            in: employee.allowedStoreIds,
          },
        },
        select: {
          id: true,
          name: true,
          city: true,
        },
      })
    }

    return NextResponse.json({
      ...employee,
      allowedStores,
    })
  } catch (error) {
    console.error('Error fetching employee:', error)
    return NextResponse.json(
      { error: 'Failed to fetch employee' },
      { status: 500 }
    )
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const tenantId = session.user.tenantId
    
    if (!tenantId) {
      return NextResponse.json(
        { error: 'No tenant selected' },
        { status: 400 }
      )
    }

    const body = await request.json()
    const { firstName, lastName, email, phone, role, hourlyRate, hiredAt, isActive, allowedStoreIds } = body

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check if employee exists
    const existingEmployee = await tenantDb.employee.findUnique({
      where: { id: (await params).id },
    })

    if (!existingEmployee) {
      return NextResponse.json(
        { error: 'Employee not found' },
        { status: 404 }
      )
    }

    // Check if email is being changed and if it's already taken
    if (email && email !== existingEmployee.email) {
      const emailTaken = await tenantDb.employee.findUnique({
        where: { email },
      })

      if (emailTaken) {
        return NextResponse.json(
          { error: 'An employee with this email already exists' },
          { status: 409 }
        )
      }
    }

    // Update employee
    const employee = await tenantDb.employee.update({
      where: { id: (await params).id },
      data: {
        firstName: firstName || existingEmployee.firstName,
        lastName: lastName || existingEmployee.lastName,
        email: email || existingEmployee.email,
        phone: phone !== undefined ? phone : existingEmployee.phone,
        role: role || existingEmployee.role,
        hourlyRate: hourlyRate !== undefined ? (hourlyRate ? parseFloat(hourlyRate) : null) : existingEmployee.hourlyRate,
        hiredAt: hiredAt !== undefined ? (hiredAt ? new Date(hiredAt) : null) : existingEmployee.hiredAt,
        isActive: isActive !== undefined ? isActive : existingEmployee.isActive,
        allowedStoreIds: allowedStoreIds !== undefined ? allowedStoreIds : existingEmployee.allowedStoreIds,
      },
    })

    return NextResponse.json(employee)
  } catch (error) {
    console.error('Error updating employee:', error)
    return NextResponse.json(
      { error: 'Failed to update employee' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const tenantId = session.user.tenantId
    
    if (!tenantId) {
      return NextResponse.json(
        { error: 'No tenant selected' },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check if employee exists
    const existingEmployee = await tenantDb.employee.findUnique({
      where: { id: (await params).id },
    })

    if (!existingEmployee) {
      return NextResponse.json(
        { error: 'Employee not found' },
        { status: 404 }
      )
    }

    // Delete employee
    await tenantDb.employee.delete({
      where: { id: (await params).id },
    })

    return NextResponse.json({ message: 'Employee deleted successfully' })
  } catch (error) {
    console.error('Error deleting employee:', error)
    return NextResponse.json(
      { error: 'Failed to delete employee' },
      { status: 500 }
    )
  }
}
