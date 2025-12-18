import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { getTenantClient } from '@/lib/tenant-context'
import mainPrisma from '@/lib/prisma-main'
import bcrypt from 'bcryptjs'
import { canAddUser } from '@/lib/plan-limits'

/**
 * Enable login for an employee by creating a User account
 * Generates internal email and PIN for authentication
 */
export async function POST(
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

    // Check if user has permission (should be owner or admin)
    if (session.user.tenantRole !== 'OWNER' && session.user.tenantRole !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Only tenant owners and admins can enable employee login' },
        { status: 403 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Get employee
    const employee = await tenantDb.employee.findUnique({
      where: { id: (await params).id },
    })

    if (!employee) {
      return NextResponse.json(
        { error: 'Employee not found' },
        { status: 404 }
      )
    }

    // Check if employee already has login
    if (employee.userId) {
      return NextResponse.json(
        { error: 'Employee already has login access' },
        { status: 400 }
      )
    }

    // Get tenant info for generating internal email and checking plan limits
    const tenant = await mainPrisma.tenant.findUnique({
      where: { id: tenantId },
      select: { slug: true, name: true, plan: true },
    })

    if (!tenant) {
      return NextResponse.json(
        { error: 'Tenant not found' },
        { status: 404 }
      )
    }

    // Check current user count (employees with userId - those who have login access)
    const employeesWithLogin = await tenantDb.employee.count({
      where: {
        userId: { not: null }
      }
    })

    // Check if tenant can add more users
    const limitCheck = canAddUser(tenant.plan, employeesWithLogin)
    if (!limitCheck.allowed) {
      return NextResponse.json(
        { 
          error: limitCheck.message,
          limit: limitCheck.limit,
          current: limitCheck.current,
        },
        { status: 403 }
      )
    }

    // Generate internal email
    const firstName = employee.firstName.toLowerCase().replace(/[^a-z0-9]/g, '')
    const lastName = employee.lastName.toLowerCase().replace(/[^a-z0-9]/g, '')
    const employeeNumber = (await params).id.slice(-6) // Last 6 chars of ID
    const internalEmail = `${firstName}.${lastName}.${employeeNumber}@${tenant.slug}.internal`

    // Generate a 6-digit PIN
    const pin = Math.floor(100000 + Math.random() * 900000).toString()
    const hashedPassword = await bcrypt.hash(pin, 10)

    // Check if email already exists in main database
    const existingUser = await mainPrisma.user.findUnique({
      where: { email: internalEmail },
    })

    if (existingUser) {
      return NextResponse.json(
        { error: 'Internal email already exists. Please contact support.' },
        { status: 409 }
      )
    }

    // Create User account in main database
    const user = await mainPrisma.user.create({
      data: {
        email: internalEmail,
        password: hashedPassword,
        name: `${employee.firstName} ${employee.lastName}`,
        role: 'USER',
        isActive: true,
      },
    })

    // Create TenantMember link
    await mainPrisma.tenantMember.create({
      data: {
        tenantId: tenantId,
        userId: user.id,
        role: 'MEMBER', // Default role, can be upgraded later
        status: 'ACTIVE',
        invitedBy: session.user.id,
        joinedAt: new Date(),
      },
    })

    // Update employee with userId and internal email
    const updatedEmployee = await tenantDb.employee.update({
      where: { id: (await params).id },
      data: {
        userId: user.id,
        email: employee.email || internalEmail, // Keep existing email if they have one, otherwise use internal
      },
    })

    return NextResponse.json({
      success: true,
      employee: updatedEmployee,
      credentials: {
        email: internalEmail,
        pin: pin,
        message: 'Share these credentials with the employee. They should change their PIN after first login.',
      },
    })
  } catch (error) {
    console.error('Error enabling employee login:', error)
    return NextResponse.json(
      { error: 'Failed to enable employee login' },
      { status: 500 }
    )
  }
}

/**
 * Disable login for an employee (remove User account link)
 */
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

    // Check if user has permission
    if (session.user.tenantRole !== 'OWNER' && session.user.tenantRole !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Only tenant owners and admins can disable employee login' },
        { status: 403 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Get employee
    const employee = await tenantDb.employee.findUnique({
      where: { id: (await params).id },
    })

    if (!employee) {
      return NextResponse.json(
        { error: 'Employee not found' },
        { status: 404 }
      )
    }

    if (!employee.userId) {
      return NextResponse.json(
        { error: 'Employee does not have login access' },
        { status: 400 }
      )
    }

    // Remove TenantMember link
    await mainPrisma.tenantMember.deleteMany({
      where: {
        tenantId: tenantId,
        userId: employee.userId,
      },
    })

    // Optionally delete the User account if they're not a member of other tenants
    const otherMemberships = await mainPrisma.tenantMember.count({
      where: { userId: employee.userId },
    })

    if (otherMemberships === 0) {
      // No other tenant memberships, safe to delete user
      await mainPrisma.user.delete({
        where: { id: employee.userId },
      })
    }

    // Remove userId from employee
    const updatedEmployee = await tenantDb.employee.update({
      where: { id: (await params).id },
      data: { userId: null },
    })

    return NextResponse.json({
      success: true,
      employee: updatedEmployee,
      message: 'Employee login access has been disabled',
    })
  } catch (error) {
    console.error('Error disabling employee login:', error)
    return NextResponse.json(
      { error: 'Failed to disable employee login' },
      { status: 500 }
    )
  }
}
