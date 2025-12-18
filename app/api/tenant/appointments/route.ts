import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET /api/tenant/appointments - List appointments with filters
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const searchParams = request.nextUrl.searchParams
    const tenantId = searchParams.get("tenantId") || (session.user as any).tenantId

    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    const storeId = searchParams.get("storeId")
    const search = searchParams.get("search")
    const status = searchParams.get("status")
    const paymentStatus = searchParams.get("paymentStatus")
    const serviceId = searchParams.get("serviceId")
    const resourceId = searchParams.get("resourceId")
    const startDate = searchParams.get("startDate")
    const endDate = searchParams.get("endDate")
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "20")
    const skip = (page - 1) * limit

    const prisma = await getTenantClient(session.user.id, tenantId)

    // Build where clause
    const where: any = {}

    if (storeId) {
      where.storeId = storeId
    }

    if (search) {
      where.OR = [
        { appointmentNumber: { contains: search } },
        { customerName: { contains: search } },
        { customerPhone: { contains: search } },
        { customerEmail: { contains: search } },
      ]
    }

    if (status) {
      where.status = status as any
    }

    if (paymentStatus) {
      where.paymentStatus = paymentStatus as any
    }
    
    if (serviceId) {
      where.serviceId = serviceId
    }
    
    // Filter by resource (now checking service items)
    if (resourceId) {
      where.serviceItems = {
        some: {
          resourceId: resourceId
        }
      }
    }

    if (startDate && endDate) {
      where.startTime = {
        gte: new Date(startDate),
        lte: new Date(endDate),
      }
    } else if (startDate) {
      where.startTime = {
        gte: new Date(startDate),
      }
    } else if (endDate) {
      where.startTime = {
        lte: new Date(endDate),
      }
    }

    // Fetch appointments with pagination
    const [appointments, total] = await Promise.all([
      prisma.appointment.findMany({
        where,
        include: {
          service: {
            select: {
              id: true,
              name: true,
              category: true,
            },
          },
          customer: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
          serviceItems: {
            include: {
              service: {
                select: {
                  id: true,
                  name: true,
                  category: true,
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
        orderBy: {
          startTime: "desc",
        },
        skip,
        take: limit,
      }),
      prisma.appointment.count({ where }),
    ])

    return NextResponse.json({
      appointments,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    })
  } catch (error) {
    console.error("Error fetching appointments:", error)
    console.error("Error details:", JSON.stringify(error, null, 2))
    return NextResponse.json(
      { 
        error: "Failed to fetch appointments",
        details: error instanceof Error ? error.message : String(error)
      },
      { status: 500 }
    )
  }
}

// POST /api/tenant/appointments - Create new appointment
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const tenantId = body.tenantId || (session.user as any).tenantId

    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    console.log('=== Creating Appointment ===')
    console.log('Body:', JSON.stringify(body, null, 2))

    const {
      storeId,
      serviceId,
      customerId,
      customerName,
      customerPhone,
      customerEmail,
      startTime,
      endTime,
      price,
      depositPaid,
      notes,
      status = "SCHEDULED",
      paymentStatus = "UNPAID",
      serviceItems, // New: array of services with resources
    } = body

    console.log('Service Items:', serviceItems)
    if (serviceItems) {
      serviceItems.forEach((item: any, index: number) => {
        console.log(`Item ${index}:`, {
          serviceId: item.serviceId,
          resourceId: item.resourceId,
          resourceIdType: typeof item.resourceId,
          resourceIdLength: item.resourceId?.length,
        })
      })
    }

    // Validate required fields
    if (!storeId || !customerId || !customerName || !customerPhone || !startTime || !endTime) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      )
    }

    // Validate service items or fallback to single service
    if (!serviceItems || !Array.isArray(serviceItems) || serviceItems.length === 0) {
      if (!serviceId || !price) {
        return NextResponse.json(
          { error: "Either serviceItems array or serviceId with price is required" },
          { status: 400 }
        )
      }
    } else {
      // Validate that all service items have resourceId
      const itemsWithoutResource = serviceItems.filter(
        (item: any) => !item.resourceId || (typeof item.resourceId === 'string' && item.resourceId.trim() === "")
      )
      if (itemsWithoutResource.length > 0) {
        console.error('Items without resource:', itemsWithoutResource)
        return NextResponse.json(
          { error: "All service items must have a resource assigned" },
          { status: 400 }
        )
      }
    }

    const prisma = await getTenantClient(session.user.id, tenantId)

    // Check resource availability for all service items
    const resourceIds = serviceItems && Array.isArray(serviceItems) 
      ? serviceItems.map((item: any) => item.resourceId).filter(Boolean)
      : []
    
    if (resourceIds.length > 0) {
      const existingAppointments = await prisma.appointmentServiceItem.findMany({
        where: {
          resourceId: {
            in: resourceIds
          },
          appointment: {
            status: {
              notIn: ["CANCELLED", "NO_SHOW"],
            },
            OR: [
              {
                AND: [
                  { startTime: { lte: new Date(startTime) } },
                  { endTime: { gt: new Date(startTime) } },
                ],
              },
              {
                AND: [
                  { startTime: { lt: new Date(endTime) } },
                  { endTime: { gte: new Date(endTime) } },
                ],
              },
              {
                AND: [
                  { startTime: { gte: new Date(startTime) } },
                  { endTime: { lte: new Date(endTime) } },
                ],
              },
            ],
          },
        },
        include: {
          resource: {
            select: {
              name: true,
            },
          },
        },
      })

      if (existingAppointments.length > 0) {
        const busyResourceNames = existingAppointments
          .map((item) => item.resource?.name)
          .filter(Boolean)
          .join(", ")
        return NextResponse.json(
          { error: `Resource(s) not available at the selected time: ${busyResourceNames}` },
          { status: 400 }
        )
      }
    }

    // Generate appointment number
    const count = await prisma.appointment.count({
      where: { storeId },
    })
    const appointmentNumber = `APT-${Date.now()}-${String(count + 1).padStart(4, "0")}`

    // Calculate total paid
    const totalPaid = depositPaid ? Number(depositPaid) : 0

    // Determine price and serviceId for the appointment
    let appointmentPrice = price ? Number(price) : 0
    let primaryServiceId = serviceId

    // If serviceItems provided, calculate totals
    if (serviceItems && Array.isArray(serviceItems) && serviceItems.length > 0) {
      appointmentPrice = serviceItems.reduce((sum: number, item: any) => sum + Number(item.totalPrice), 0)
      primaryServiceId = serviceItems[0].serviceId // Use first service as primary
    }

    // Create appointment with service items in a transaction
    const appointment = await prisma.$transaction(async (tx) => {
      // Create the appointment
      const newAppointment = await tx.appointment.create({
        data: {
          appointmentNumber,
          storeId,
          serviceId: primaryServiceId,
          customerId,
          customerName,
          customerPhone,
          customerEmail,
          startTime: new Date(startTime),
          endTime: new Date(endTime),
          status,
          paymentStatus,
          price: appointmentPrice,
          depositPaid: depositPaid ? Number(depositPaid) : null,
          totalPaid,
          notes,
        },
      })

      // Create service items if provided
      if (serviceItems && Array.isArray(serviceItems) && serviceItems.length > 0) {
        const serviceItemsData = serviceItems.map((item: any) => ({
          appointmentId: newAppointment.id,
          serviceId: item.serviceId,
          resourceId: item.resourceId, // Now required on service item
          quantity: Number(item.quantity) || 1,
          unitPrice: Number(item.unitPrice),
          totalPrice: Number(item.totalPrice),
          duration: Number(item.duration),
        }))
        
        console.log('Creating service items:', JSON.stringify(serviceItemsData, null, 2))
        
        await tx.appointmentServiceItem.createMany({
          data: serviceItemsData,
        })
      } else {
        // For backward compatibility, create a single service item
        // Need to get first available resource or require resourceId in body
        const service = await tx.appointmentService.findUnique({
          where: { id: primaryServiceId },
          select: { duration: true },
        })

        if (!body.resourceId) {
          throw new Error("resourceId is required when serviceItems are not provided")
        }

        await tx.appointmentServiceItem.create({
          data: {
            appointmentId: newAppointment.id,
            serviceId: primaryServiceId,
            resourceId: body.resourceId, // Use the backward compatibility resourceId
            quantity: 1,
            unitPrice: appointmentPrice,
            totalPrice: appointmentPrice,
            duration: service?.duration || 60,
          },
        })
      }

      // Fetch the complete appointment with relations
      return tx.appointment.findUnique({
        where: { id: newAppointment.id },
        include: {
          service: true,
          customer: true,
          serviceItems: {
            include: {
              service: {
                select: {
                  id: true,
                  name: true,
                  category: true,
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
    })

    return NextResponse.json(appointment, { status: 201 })
  } catch (error) {
    console.error("Error creating appointment:", error)
    console.error("Error details:", JSON.stringify(error, null, 2))
    return NextResponse.json(
      { 
        error: "Failed to create appointment",
        details: error instanceof Error ? error.message : String(error)
      },
      { status: 500 }
    )
  }
}
