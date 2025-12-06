import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { getTenantClient } from '@/lib/tenant-context'

// GET /api/tenant/accounts - List accounts
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const tenantId = session.user.tenantId
    if (!tenantId) {
      return NextResponse.json({ error: 'No tenant selected' }, { status: 400 })
    }

    const tenantPrisma = await getTenantClient(session.user.id, tenantId)

    // Get query parameters
    const searchParams = request.nextUrl.searchParams
    const type = searchParams.get('type')
    const category = searchParams.get('category')
    const isActive = searchParams.get('isActive')
    const includeChildren = searchParams.get('includeChildren') === 'true'

    // Build filter
    const where: any = {}
    if (type) where.type = type
    if (category) where.category = category
    if (isActive !== null && isActive !== undefined && isActive !== '') {
      where.isActive = isActive === 'true'
    }

    // Fetch accounts
    const accounts = await tenantPrisma.account.findMany({
      where,
      include: {
        parent: {
          select: {
            id: true,
            code: true,
            name: true,
          },
        },
        ...(includeChildren && {
          children: {
            where: { isActive: true },
            orderBy: { code: 'asc' },
          },
        }),
      },
      orderBy: {
        code: 'asc',
      },
    })

    return NextResponse.json({ accounts })
  } catch (error: any) {
    console.error('Error fetching accounts:', error)
    return NextResponse.json(
      { error: 'Failed to fetch accounts', details: error.message },
      { status: 500 }
    )
  }
}

// POST /api/tenant/accounts - Create new account
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const tenantId = session.user.tenantId
    if (!tenantId) {
      return NextResponse.json({ error: 'No tenant selected' }, { status: 400 })
    }

    const tenantPrisma = await getTenantClient(session.user.id, tenantId)

    const body = await request.json()
    const { code, name, type, category, description, parentId, isActive } = body

    // Validate required fields
    if (!code || !name || !type || !category) {
      return NextResponse.json(
        { error: 'Missing required fields: code, name, type, category' },
        { status: 400 }
      )
    }

    // Check if code already exists
    const existingAccount = await tenantPrisma.account.findUnique({
      where: { code },
    })

    if (existingAccount) {
      return NextResponse.json(
        { error: `Account with code '${code}' already exists` },
        { status: 409 }
      )
    }

    // Create account
    const account = await tenantPrisma.account.create({
      data: {
        code,
        name,
        type,
        category,
        description: description || null,
        parentId: parentId || null,
        isActive: isActive !== undefined ? isActive : true,
        balance: 0,
      },
      include: {
        parent: {
          select: {
            id: true,
            code: true,
            name: true,
          },
        },
      },
    })

    return NextResponse.json({
      success: true,
      account,
      message: 'Account created successfully',
    })
  } catch (error: any) {
    console.error('Error creating account:', error)
    return NextResponse.json(
      { error: 'Failed to create account', details: error.message },
      { status: 500 }
    )
  }
}
