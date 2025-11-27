import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    const { id: productId } = await params
    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get("tenantId") || session.user.tenantId
    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }
    const tenantDb = await getTenantClient(session.user.id, tenantId)
    const dimensions = await tenantDb.productVariantDimension.findMany({
      where: { productId },
      include: {
        template: {
          select: {
            id: true,
            name: true,
            description: true,
            options: {
              select: { id: true, value: true, displayOrder: true, isActive: true },
              where: { isActive: true },
              orderBy: { displayOrder: 'asc' }
            }
          }
        }
      },
      orderBy: { displayOrder: 'asc' }
    })
    return NextResponse.json({ dimensions })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    const { id: productId } = await params
    const body = await req.json()
    const { tenantId, templateId, displayOrder = 0, isRequired = true } = body
    if (!tenantId || !templateId) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }
    const tenantDb = await getTenantClient(session.user.id, tenantId)
    const existing = await tenantDb.productVariantDimension.findUnique({
      where: { productId_templateId: { productId, templateId } }
    })
    if (existing) {
      return NextResponse.json({ error: "Dimension already exists" }, { status: 400 })
    }
    const dimension = await tenantDb.productVariantDimension.create({
      data: { productId, templateId, displayOrder, isRequired },
      include: {
        template: {
          select: {
            id: true,
            name: true,
            description: true,
            options: {
              select: { id: true, value: true, displayOrder: true, isActive: true },
              where: { isActive: true },
              orderBy: { displayOrder: 'asc' }
            }
          }
        }
      }
    })
    return NextResponse.json(dimension, { status: 201 })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
