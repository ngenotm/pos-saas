import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET /api/tenant/appointment-services - List appointment services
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
    const category = searchParams.get("category")
    const active = searchParams.get("active")

    const prisma = await getTenantClient(session.user.id, tenantId)

    // Build where clause
    const where: any = {}

    if (storeId) {
      where.storeId = storeId
    }

    if (category) {
      where.category = category
    }

    if (active === "true") {
      where.isActive = true
    }

    // Fetch services
    const services = await prisma.appointmentService.findMany({
      where,
      orderBy: {
        name: "asc",
      },
    })

    return NextResponse.json({ services })
  } catch (error) {
    console.error("Error fetching appointment services:", error)
    return NextResponse.json(
      { 
        error: "Failed to fetch appointment services",
        details: error instanceof Error ? error.message : String(error)
      },
      { status: 500 }
    )
  }
}

// POST /api/tenant/appointment-services - Create appointment service
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const tenantId = (session.user as any).tenantId
    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    const body = await request.json()
    const {
      storeId,
      name,
      description,
      category,
      duration,
      bufferTime,
      allowBooking,
      advanceBookingDays,
      price,
      deposit,
      maxCapacity,
      isActive,
    } = body

    // Validate required fields
    if (!storeId || !name || !duration || price === undefined) {
      return NextResponse.json(
        { error: "Missing required fields: storeId, name, duration, price" },
        { status: 400 }
      )
    }

    const prisma = await getTenantClient(session.user.id, tenantId)

    // Create service
    const service = await prisma.appointmentService.create({
      data: {
        storeId,
        name,
        description: description || null,
        category: category || null,
        duration: parseInt(duration),
        bufferTime: parseInt(bufferTime) || 0,
        allowBooking: allowBooking !== false,
        advanceBookingDays: advanceBookingDays ? parseInt(advanceBookingDays) : null,
        price: parseFloat(price),
        deposit: deposit ? parseFloat(deposit) : null,
        currency: "IDR",
        maxCapacity: parseInt(maxCapacity) || 1,
        isActive: isActive !== false,
      },
    })

    return NextResponse.json({ service }, { status: 201 })
  } catch (error) {
    console.error("Error creating appointment service:", error)
    return NextResponse.json(
      { error: "Failed to create appointment service" },
      { status: 500 }
    )
  }
}
