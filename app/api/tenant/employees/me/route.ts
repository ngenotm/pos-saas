import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { getTenantClient } from '@/lib/tenant-context'

// GET /api/tenant/employees/me - Get current employee info
export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    
    console.log('[Employee ME API] Session:', session ? 'exists' : 'null')
    console.log('[Employee ME API] User ID:', session?.user?.id)
    console.log('[Employee ME API] Tenant ID:', session?.user?.tenantId)
    
    if (!session?.user?.id) {
      console.log('[Employee ME API] Unauthorized - no session user')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const tenantId = session.user.tenantId
    if (!tenantId) {
      console.log('[Employee ME API] No tenant selected')
      return NextResponse.json({ error: 'No tenant selected' }, { status: 400 })
    }

    const tenantPrisma = await getTenantClient(session.user.id, tenantId)

    // Get employee record for current user
    const employee = await tenantPrisma.employee.findUnique({
      where: { userId: session.user.id },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
        phone: true,
        isActive: true,
      },
    })

    console.log('[Employee ME API] Employee found:', employee ? `${employee.firstName} ${employee.lastName}` : 'null')

    if (!employee) {
      console.log('[Employee ME API] No employee record for user:', session.user.id)
      return NextResponse.json(
        { error: 'Employee record not found for current user' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      employee,
    })
  } catch (error: any) {
    console.error('[Employee ME API] Error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch employee information', details: error.message },
      { status: 500 }
    )
  }
}
