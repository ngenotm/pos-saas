import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET /api/tenant/appointment-services/[id] - Get single service
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const tenantId = (session.user as any).tenantId
    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    const { id } = await params

    const prisma = await getTenantClient(session.user.id, tenantId)

    const service = await prisma.appointmentService.findUnique({
      where: { id },
    })

    if (!service) {
      return NextResponse.json({ error: "Service not found" }, { status: 404 })
    }

    return NextResponse.json({ service })
  } catch (error) {
    console.error("Error fetching service:", error)
    return NextResponse.json({ error: "Failed to fetch service" }, { status: 500 })
  }
}

// PATCH /api/tenant/appointment-services/[id] - Update service
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const tenantId = (session.user as any).tenantId
    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    const { id } = await params
    const body = await request.json()

    const prisma = await getTenantClient(session.user.id, tenantId)

    const service = await prisma.appointmentService.update({
      where: { id },
      data: {
        name: body.name,
        description: body.description || null,
        category: body.category || null,
        duration: parseInt(body.duration),
        bufferTime: parseInt(body.bufferTime) || 0,
        allowBooking: body.allowBooking !== false,
        advanceBookingDays: body.advanceBookingDays ? parseInt(body.advanceBookingDays) : null,
        price: parseFloat(body.price),
        deposit: body.deposit ? parseFloat(body.deposit) : null,
        maxCapacity: parseInt(body.maxCapacity) || 1,
        isActive: body.isActive !== false,
      },
    })

    return NextResponse.json({ service })
  } catch (error) {
    console.error("Error updating service:", error)
    return NextResponse.json({ error: "Failed to update service" }, { status: 500 })
  }
}

// DELETE /api/tenant/appointment-services/[id] - Delete service
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const tenantId = (session.user as any).tenantId
    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    const { id } = await params

    const prisma = await getTenantClient(session.user.id, tenantId)

    await prisma.appointmentService.delete({
      where: { id },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting service:", error)
    return NextResponse.json({ error: "Failed to delete service" }, { status: 500 })
  }
}
