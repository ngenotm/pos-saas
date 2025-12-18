import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { mainPrisma } from '@/lib/prisma-main'

// DELETE /api/tenant/tokens/[id] - Revoke/delete an API token
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const tenantId = session.user.tenantId
    if (!tenantId) {
      return NextResponse.json({ error: 'No tenant associated with user' }, { status: 400 })
    }

    const tokenId = (await params).id

    // Find the token to ensure it belongs to the tenant
    const token = await mainPrisma.apiToken.findUnique({
      where: { id: tokenId },
    })

    if (!token) {
      return NextResponse.json({ error: 'Token not found' }, { status: 404 })
    }

    if (token.tenantId !== tenantId) {
      return NextResponse.json({ error: 'Unauthorized to delete this token' }, { status: 403 })
    }

    // Delete the token
    await mainPrisma.apiToken.delete({
      where: { id: tokenId },
    })

    return NextResponse.json({ message: 'Token revoked successfully' })
  } catch (error) {
    console.error('Error deleting API token:', error)
    return NextResponse.json({ error: 'Failed to revoke API token' }, { status: 500 })
  }
}
