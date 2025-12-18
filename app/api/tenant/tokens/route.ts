import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { mainPrisma } from '@/lib/prisma-main'
import { generateToken, TOKEN_SCOPES } from '@/lib/api-token'

// POST /api/tenant/tokens - Generate a new API token
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const tenantId = session.user.tenantId
    if (!tenantId) {
      return NextResponse.json({ error: 'No tenant associated with user' }, { status: 400 })
    }

    // Parse request body
    const body = await req.json()
    const { name, scope, expiresInDays } = body

    if (!name || typeof name !== 'string') {
      return NextResponse.json({ error: 'Token name is required' }, { status: 400 })
    }

    // Generate token
    const { token, hash } = generateToken()

    // Calculate expiration date if provided
    let expiresAt: Date | undefined
    if (expiresInDays && typeof expiresInDays === 'number' && expiresInDays > 0) {
      expiresAt = new Date()
      expiresAt.setDate(expiresAt.getDate() + expiresInDays)
    }

    // Create token in database
    const apiToken = await mainPrisma.apiToken.create({
      data: {
        name,
        token: hash,
        tenantId,
        userId: session.user.id,
        scope: scope || TOKEN_SCOPES.SYNC_READ,
        expiresAt,
      },
      include: {
        user: {
          select: {
            name: true,
            email: true,
          },
        },
      },
    })

    // Return the plaintext token (only time it's shown)
    return NextResponse.json({
      id: apiToken.id,
      name: apiToken.name,
      token, // Plaintext token - save this!
      scope: apiToken.scope,
      expiresAt: apiToken.expiresAt,
      createdAt: apiToken.createdAt,
      createdBy: apiToken.user,
    })
  } catch (error) {
    console.error('Error creating API token:', error)
    return NextResponse.json({ error: 'Failed to create API token' }, { status: 500 })
  }
}

// GET /api/tenant/tokens - List all API tokens for the tenant
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const tenantId = session.user.tenantId
    if (!tenantId) {
      return NextResponse.json({ error: 'No tenant associated with user' }, { status: 400 })
    }

    // Fetch all tokens for the tenant
    const tokens = await mainPrisma.apiToken.findMany({
      where: {
        tenantId,
      },
      include: {
        user: {
          select: {
            name: true,
            email: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    })

    // Map tokens to safe response (don't include the hash)
    const safeTokens = tokens.map((token) => ({
      id: token.id,
      name: token.name,
      scope: token.scope,
      expiresAt: token.expiresAt,
      lastUsedAt: token.lastUsedAt,
      createdAt: token.createdAt,
      createdBy: token.user,
      isExpired: token.expiresAt ? token.expiresAt < new Date() : false,
    }))

    return NextResponse.json({ tokens: safeTokens })
  } catch (error) {
    console.error('Error fetching API tokens:', error)
    return NextResponse.json({ error: 'Failed to fetch API tokens' }, { status: 500 })
  }
}
