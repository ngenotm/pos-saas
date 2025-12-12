import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET /api/tenant/appointments/[id] - Get single appointment
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const tenantId = searchParams.get("tenantId") || (session.user as any).tenantId

    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    const prisma = await getTenantClient(session.user.id, tenantId)
    const { id } = await params

    const appointment = await prisma.appointment.findUnique({
      where: {
        id,
      },
      include: {
        service: true,
        customer: true,
        store: {
          select: {
            id: true,
            name: true,
          },
        },
        serviceItems: {
          include: {
            service: {
              select: {
                id: true,
                name: true,
                category: true,
                price: true,
                duration: true,
              },
            },
            resource: {
              select: {
                id: true,
                name: true,
                type: true,
              },
            },
          },
        },
      },
    })

    if (!appointment) {
      return NextResponse.json(
        { error: "Appointment not found" },
        { status: 404 }
      )
    }

    return NextResponse.json(appointment)
  } catch (error) {
    console.error("Error fetching appointment:", error)
    return NextResponse.json(
      { error: "Failed to fetch appointment" },
      { status: 500 }
    )
  }
}

// PATCH /api/tenant/appointments/[id] - Update appointment
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const tenantId = searchParams.get("tenantId") || (session.user as any).tenantId

    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    const prisma = await getTenantClient(session.user.id, tenantId)
    const { id } = await params
    const body = await request.json()

    // Check if appointment exists
    const existingAppointment = await prisma.appointment.findUnique({
      where: { id },
      include: {
        serviceItems: true,
      },
    })

    if (!existingAppointment) {
      return NextResponse.json(
        { error: "Appointment not found" },
        { status: 404 }
      )
    }

    // Check if appointment can be edited (but allow status changes for non-terminal states)
    if (['COMPLETED', 'CANCELLED', 'NO_SHOW'].includes(existingAppointment.status) && body.serviceItems) {
      return NextResponse.json(
        { error: "Completed, cancelled, or no-show appointments cannot be edited" },
        { status: 400 }
      )
    }

    // If only status is being updated (status change operation)
    if (body.status && Object.keys(body).length === 1) {
      const appointment = await prisma.appointment.update({
        where: { id },
        data: {
          status: body.status,
        },
        include: {
          service: true,
          customer: true,
          store: {
            select: {
              id: true,
              name: true,
            },
          },
          serviceItems: {
            include: {
              service: {
                select: {
                  id: true,
                  name: true,
                  category: true,
                  price: true,
                  duration: true,
                },
              },
              resource: {
                select: {
                  id: true,
                  name: true,
                  type: true,
                },
              },
            },
          },
        },
      })
      return NextResponse.json(appointment)
    }

    // Full appointment update (for edit form)
    // Calculate total price from service items
    const totalPrice = body.serviceItems?.reduce(
      (sum: number, item: any) => sum + Number(item.totalPrice),
      0
    ) || 0

    // Use transaction to update appointment and service items
    const appointment = await prisma.$transaction(async (tx) => {
      // Delete existing service items
      await tx.appointmentServiceItem.deleteMany({
        where: {
          appointmentId: id,
        },
      })

      // Update appointment
      const updated = await tx.appointment.update({
        where: { id },
        data: {
          storeId: body.storeId,
          customerId: body.customerId,
          customerName: body.customerName,
          customerPhone: body.customerPhone,
          customerEmail: body.customerEmail,
          startTime: new Date(body.startTime),
          endTime: new Date(body.endTime),
          price: totalPrice,
          depositPaid: body.depositPaid || 0,
          notes: body.notes,
          status: body.status,
          paymentStatus: body.paymentStatus,
          // Create new service items
          serviceItems: {
            create: body.serviceItems?.map((item: any) => ({
              serviceId: item.serviceId,
              resourceId: item.resourceId, // Now on service item
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              totalPrice: item.totalPrice,
              duration: item.duration,
            })) || [],
          },
        },
        include: {
          service: true,
          customer: true,
          store: {
            select: {
              id: true,
              name: true,
            },
          },
          serviceItems: {
            include: {
              service: {
                select: {
                  id: true,
                  name: true,
                  category: true,
                  price: true,
                  duration: true,
                },
              },
              resource: {
                select: {
                  id: true,
                  name: true,
                  type: true,
                },
              },
            },
          },
        },
      })

      return updated
    })

    return NextResponse.json(appointment)
  } catch (error) {
    console.error("Error updating appointment:", error)
    console.error("Error details:", JSON.stringify(error, null, 2))
    return NextResponse.json(
      { 
        error: "Failed to update appointment",
        details: error instanceof Error ? error.message : String(error)
      },
      { status: 500 }
    )
  }
}

// DELETE /api/tenant/appointments/[id] - Cancel appointment
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const tenantId = searchParams.get("tenantId") || (session.user as any).tenantId

    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    const prisma = await getTenantClient(session.user.id, tenantId)
    const { id } = await params

    // Check if appointment exists
    const existingAppointment = await prisma.appointment.findUnique({
      where: { id },
    })

    if (!existingAppointment) {
      return NextResponse.json(
        { error: "Appointment not found" },
        { status: 404 }
      )
    }

    // Soft delete by setting status to CANCELLED
    const appointment = await prisma.appointment.update({
      where: { id },
      data: {
        status: "CANCELLED",
      },
    })

    return NextResponse.json({ message: "Appointment cancelled successfully" })
  } catch (error) {
    console.error("Error deleting appointment:", error)
    return NextResponse.json(
      { error: "Failed to delete appointment" },
      { status: 500 }
    )
  }
}
