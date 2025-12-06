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

    const tenantId = session.user.tenantId
    
    if (!tenantId) {
      return NextResponse.json(
        { error: 'No tenant selected' },
        { status: 400 }
      )
    }

    const searchParams = request.nextUrl.searchParams
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '10')
    const search = searchParams.get('search') || ''
    const isActive = searchParams.get('isActive')

    // Get tenant database client
    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Build where clause
    const where: any = {}
    
    if (search) {
      where.OR = [
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { role: { contains: search, mode: 'insensitive' } },
      ]
    }

    if (isActive !== null && isActive !== undefined && isActive !== '') {
      where.isActive = isActive === 'true'
    }

    // Get total count
    const total = await tenantDb.employee.count({ where })

    // Get employees with pagination
    const employees = await tenantDb.employee.findMany({
      where,
      include: {
        roleRef: {
          select: {
            id: true,
            name: true,
            description: true
          }
        }
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    })

    return NextResponse.json({
      employees,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    })
  } catch (error) {
    console.error('Error fetching employees:', error)
    return NextResponse.json(
      { error: 'Failed to fetch employees' },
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

    const tenantId = session.user.tenantId
    
    if (!tenantId) {
      return NextResponse.json(
        { error: 'No tenant selected' },
        { status: 400 }
      )
    }

    const body = await request.json()
    const { firstName, lastName, email, phone, role, hourlyRate, hiredAt, isActive } = body

    // Validate required fields (email is now optional)
    if (!firstName || !lastName || !role) {
      return NextResponse.json(
        { error: 'First name, last name, and role are required' },
        { status: 400 }
      )
    }

    // Get tenant database client
    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check if email already exists (if email is provided)
    if (email) {
      const existingEmployee = await tenantDb.employee.findUnique({
        where: { email },
      })

      if (existingEmployee) {
        return NextResponse.json(
          { error: 'An employee with this email already exists' },
          { status: 409 }
        )
      }
    }

    // Find or create role
    let roleRecord = null
    try {
      roleRecord = await tenantDb.role.findFirst({
        where: { name: role }
      })

      if (!roleRecord) {
        // Create role if it doesn't exist
        roleRecord = await tenantDb.role.create({
          data: {
            name: role,
            description: `Auto-created role for ${role}`,
            isActive: true,
            isDefault: role === 'Cashier' // Set Cashier as default for backward compatibility
          }
        })
      }
    } catch (error) {
      console.warn('Role table might not exist, proceeding without roleId:', error)
    }

    // Create employee
    const employee = await tenantDb.employee.create({
      data: {
        firstName,
        lastName,
        email: email || null,
        phone: phone || null,
        role, // Keep for backward compatibility
        roleId: roleRecord?.id, // Add the optional roleId
        hourlyRate: hourlyRate ? parseFloat(hourlyRate) : null,
        hiredAt: hiredAt ? new Date(hiredAt) : null,
        isActive: isActive !== undefined ? isActive : true,
      },
    })

    return NextResponse.json(employee, { status: 201 })
  } catch (error) {
    console.error('Error creating employee:', error)
    return NextResponse.json(
      { error: 'Failed to create employee' },
      { status: 500 }
    )
  }
}
